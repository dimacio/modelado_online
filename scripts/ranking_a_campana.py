"""ranking.csv -> campana.json

El visor de campana come un campana.json que sale de los .dlg. Los 1553 .dlg de la
campana completa no estan en el repositorio: lo que si esta es ranking.csv, la tabla
ya derivada de ellos.

Este conversor arma un campana.json a partir de esa tabla, y DECLARA que es derivado:
no hay poses, y la compuerta 1 (regenerar cada numero desde el insumo) no lo cubre.
Es la diferencia entre un numero que se puede recalcular y uno que hay que creer.

Dos cosas que corrige en vez de arrastrar:

1. La columna `carga` dice "gasteiger" para los archivos de autodock/pdbqt/, que en
   realidad llevan cargas de MULLIKEN de B3LYP en vacio (|q| max 1,657; Gasteiger rara
   vez pasa 0,5). Esta medido el 22-dic y ya costo una conclusion equivocada: se comparo
   "cm5 vs gasteiger" y lo que se comparaba era "cm5 vs Mulliken". Aca se escribe lo que
   es, con la etiqueta original al lado.

2. La condicion de cada corrida sale del NOMBRE del receptor (_null, _blind, _cys), que
   es metadato. Se marca como tal: `condicion_origen: "sufijo del receptor"`. Lo correcto
   seria derivarla de la geometria de la caja contra el sitio catalitico.
"""
import csv, io, json, os, re, sys, hashlib, datetime

def caja_de_gridbox(ruta):
    """lee un gridbox de AutoGrid y devuelve centro y tamano en angstrom"""
    if not os.path.exists(ruta):
        return None
    centro = npts = esp = None
    for l in io.open(ruta, encoding='utf-8'):
        l = l.strip()
        if l.startswith('gridcenter'):
            centro = [float(x) for x in l.split()[1:4]]
        elif l.startswith('npts'):
            npts = [int(float(x)) for x in l.split()[1:4]]
        elif l.startswith('spacing'):
            esp = float(l.split()[1])
    if not (centro and npts and esp):
        return None
    return {'centro': centro, 'tam': [round(n * esp, 3) for n in npts],
            'espaciado': esp, 'npts': npts}

def centroide(pdbqt):
    """media de las coordenadas del receptor: lo que define el reflejo de la caja nula"""
    n = 0; sx = sy = sz = 0.0
    try:
        for l in io.open(pdbqt, encoding='utf-8', errors='replace'):
            if l.startswith(('ATOM', 'HETATM')):
                sx += float(l[30:38]); sy += float(l[38:46]); sz += float(l[46:54]); n += 1
    except OSError:
        return None
    return [round(sx/n, 3), round(sy/n, 3), round(sz/n, 3)] if n else None

def caja_nula(caja_real, pdbqt):
    """La caja nula no tiene archivo de grilla: se deriva.

    make_null_control.py del repositorio de la campana la define asi:
      centro_nulo = 2 * centroide(proteina) - centro_activo
    o sea, el reflejo del sitio activo a traves del centroide, en la cara
    opuesta, con el mismo npts y spacing que la caja real. Por eso se puede
    calcular en vez de leerla, y por eso la condicion 'nula' deja de depender
    del sufijo del nombre: queda atada a la geometria.
    """
    c = centroide(pdbqt)
    if not (caja_real and c):
        return None
    cen = [round(2 * c[i] - caja_real['centro'][i], 3) for i in range(3)]
    d = dict(caja_real)
    d['centro'] = cen
    d['derivada'] = 'reflejo por el centroide (make_null_control.py)'
    d['centroide_receptor'] = c
    return d

def condicion(receptor):
    if receptor.endswith('_null'):  return 'nula'
    if receptor.endswith('_blind'): return 'ciega'
    if receptor.endswith('_cys'):   return 'cisteina'
    return 'enfocada'

# La etiqueta de carga, corregida. Ver el encabezado.
CARGA = {
    'cm5':       {'etiqueta': 'cm5', 'real': 'CM5', 'nota': ''},
    'gasteiger': {'etiqueta': 'gasteiger', 'real': 'Mulliken B3LYP',
                  'nota': 'ranking.csv la llama "gasteiger", pero esos pdbqt llevan '
                          'cargas de Mulliken de B3LYP en vacio (|q| max 1,657). '
                          'Medido el 22-dic-2026.'},
}

def convertir(ranking, dir_gridbox, salida):
    filas = list(csv.DictReader(io.open(ranking, encoding='utf-8')))
    cajas, ligandos, vistos = {}, [], set()
    for f in filas:
        rec = f['receptor']
        if rec not in cajas:
            caja = caja_de_gridbox(os.path.join(dir_gridbox, rec + '_gridbox.txt'))
            if caja is None and rec.endswith('_null'):
                # los receptores _null no tienen gridbox: la caja se deriva del real
                base = rec[:-5]
                caja = caja_nula(
                    caja_de_gridbox(os.path.join(dir_gridbox, base + '_gridbox.txt')),
                    os.path.join(dir_gridbox, base + '_receptor.pdbqt'))
            cajas[rec] = caja
        c = CARGA.get(f['carga'], {'etiqueta': f['carga'], 'real': f['carga'], 'nota': ''})

        def num(k):
            try: return float(f[k])
            except (TypeError, ValueError): return None

        dg, pct, n1 = num('dG_cluster'), num('pct_c1'), num('n_c1')
        valores = [
            {'nombre': 'dg_elegido', 'numero': dg,
             'expresion': 'menor dG entre los clusters con poblacion >= 10% (rmstol '
                          + str(f.get('rmstol', '')) + ' A)',
             'origen': 'columna dG_cluster de ranking.csv'},
            {'nombre': 'poblacion_elegido',
             'numero': (pct / 100.0) if pct is not None else None,
             'expresion': 'n_c1 / n_poses (fraccion, no porcentaje)',
             'origen': 'columna pct_c1 de ranking.csv'},
            {'nombre': 'dg_cluster_1', 'numero': dg,
             'expresion': 'dG del cluster 1',
             'origen': 'columna dG_cluster de ranking.csv'},
            {'nombre': 'dg_minimo_suelto', 'numero': num('dG_kcal_mol'),
             'expresion': 'minimo global, sin filtro de poblacion',
             'origen': 'columna dG_kcal_mol de ranking.csv'},
        ]
        ligandos.append({
            'nombre': f['ligando'],
            'archivo': '(no hay .dlg: derivado de ranking.csv)',
            'receptor': rec,
            'receptor_archivo': None,
            'condicion': condicion(rec),
            'condicion_origen': 'sufijo del nombre del receptor, no la geometria de la caja',
            'carga': c['real'],
            'carga_etiqueta_original': c['etiqueta'],
            'carga_nota': c['nota'],
            'caja': cajas[rec],
            'n_corridas_declarado': f.get('n_poses'),
            'n_poses': f.get('n_poses'),
            'clusters': [{'rank': 1, 'n': int(n1) if n1 is not None else None,
                          'mejor_dg': dg, 'runs': None}],
            'elegido': {'rank': 1, 'n': int(n1) if n1 is not None else None, 'mejor_dg': dg,
                        'criterio': f.get('criterio')},
            'pose_elegida': None,
            'rmsd_elegida': None,
            'n_pesados': None,
            'valores': valores,
        })
        vistos.add(rec)

    h = hashlib.sha256(io.open(ranking, 'rb').read()).hexdigest()
    datos = {
        'meta': {
            'exportador': 'ranking_a_campana.py',
            'fecha': datetime.datetime.now(datetime.timezone.utc).isoformat(),
            'derivado_de': os.path.basename(ranking),
            # el N de M de la compuerta 9: lo que se leyo de verdad es UN archivo,
            # la tabla. Ningun .dlg. Que se vea en pantalla y no solo aca.
            'n_leidos': 1,
            'm_esperados': 1,
            'fuente_declarada': 'ranking.csv (tabla derivada), 0 archivos .dlg',
            'sha256_fuente': h,
            'sellado': False,
            'ADVERTENCIA': (
                'Derivado de una tabla, no de los .dlg. No hay poses, no hay RMSD y no hay '
                'lista de corridas por cluster. La compuerta 1 (regenerar cada numero desde '
                'el insumo) NO cubre este archivo: los numeros se leen de ranking.csv, no se '
                'recalculan. Para cubrirla hacen falta los 1553 .dlg.'),
            'correcciones': [CARGA['gasteiger']['nota']],
            'n_receptores': len(vistos),
            'receptores': sorted(vistos),
            # el umbral del criterio de pose del proyecto: solo se consideran los
            # clusters con >= 10% de las corridas, y entre esos el de menor dG
            'umbrales': {'poblacion_min': 0.10},
            'rmstol': 1.0,
        },
        'archivos': [{'nombre': os.path.basename(ranking), 'sha256': h,
                      'filas': len(filas), 'leido': True}],
        'ligandos': ligandos,
    }
    io.open(salida, 'w', encoding='utf-8').write(json.dumps(datos, ensure_ascii=False))
    return datos

if __name__ == '__main__':
    d = convertir(sys.argv[1], sys.argv[2], sys.argv[3])
    print('%d corridas | %d receptores | %s' % (
        len(d['ligandos']), d['meta']['n_receptores'], sys.argv[3]))
