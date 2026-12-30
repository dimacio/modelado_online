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

# La atribucion por geometria NO se vuelve a escribir aca: es la misma funcion que usa
# 09-manifest.py, el constructor de deepseek/visor-campana. Una sola implementacion.
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                '..', 'docs', 'validacion', 'arnes'))
from c9_geometria import es_caja_nula, centroide_de_pdbqt, norm, TOLERANCIA_A  # noqa: E402


def pesados_de_pdbqt(ruta):
    """Cuenta atomos pesados leyendo el CONTENIDO del pdbqt del ligando.

    El tipo de atomo de AutoDock es la ultima columna de la linea ATOM/HETATM: H y HD
    son hidrogeno y no cuentan. Devuelve None si el archivo no esta o no tiene atomos,
    para que quien llama informe el hueco en vez de poner un cero.
    """
    n = 0
    try:
        for l in io.open(ruta, encoding='utf-8', errors='replace'):
            if l.startswith(('ATOM', 'HETATM')):
                campos = l.split()
                tipo = campos[-1].strip().upper() if campos else ''
                if tipo not in ('H', 'HD', 'HS'):
                    n += 1
    except OSError:
        return None
    return n or None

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

def caja_nula(caja_real, pdbqt, cent_declarado=None):
    """La caja nula no tiene archivo de grilla: se deriva.

    make_null_control.py del repositorio de la campana la define asi:
      centro_nulo = 2 * centroide(proteina) - centro_activo
    o sea, el reflejo del sitio activo a traves del centroide, en la cara
    opuesta, con el mismo npts y spacing que la caja real. Por eso se puede
    calcular en vez de leerla, y por eso la condicion 'nula' deja de depender
    del sufijo del nombre: queda atada a la geometria.
    """
    # El centroide declarado gana. Antes esta funcion solo miraba
    # `<base>_receptor.pdbqt`, que NO esta en el repositorio: por eso 569 de 1725 filas
    # salian sin caja mientras el `centroides.json` commiteado para esto no lo leia
    # nadie. Medido el 2026-12-30.
    c = cent_declarado if cent_declarado else centroide_de_pdbqt(pdbqt)
    if not (caja_real and c):
        return None
    cen = [round(2 * c[i] - caja_real['centro'][i], 3) for i in range(3)]
    d = dict(caja_real)
    d['centro'] = cen
    d['derivada'] = 'reflejo por el centroide (make_null_control.py)'
    d['centroide_origen'] = ('centroides.json' if cent_declarado else
                             'media de coordenadas de ' + os.path.basename(pdbqt))
    d['centroide_receptor'] = c
    return d

def condicion_por_nombre(receptor):
    """Lo que dice el NOMBRE. Se usa solo para contrastar, nunca como veredicto solo."""
    if receptor.endswith('_null'):  return 'nula'
    if receptor.endswith('_blind'): return 'ciega'
    if receptor.endswith('_cys'):   return 'cisteina'
    return 'enfocada'


def condicion(receptor, caja, caja_activa, cent_declarado):
    """La condicion de la corrida, decidida por la GEOMETRIA de la caja.

    Devuelve (condicion, origen, desacuerdo).

    Lo que define una caja nula no es como se llama el archivo: es donde cae la caja.
    La campania la construyo reflejando el sitio activo por el centroide de la proteina
    (centro_nulo = 2*centroide - centro_activo), asi que se decide con
    `c9_geometria.es_caja_nula`, la misma funcion que usa 09-manifest.py.

    Cuando el nombre y la geometria no coinciden, las dos cosas se informan: no se
    elige una ni se promedian (compuerta: un desacuerdo se informa, no se resuelve a
    escondidas). Y cuando no hay con que decidir --falta el centroide o falta la
    caja-- se dice que NO SE PUDO decidir, en vez de caer al sufijo.
    """
    nombre = condicion_por_nombre(receptor)
    if not (caja and caja.get('centro') and caja_activa and caja_activa.get('centro')
            and cent_declarado):
        return (nombre, 'NO SE PUDO decidir por geometria (falta el centroide declarado '
                        'o la caja): queda lo que dice el sufijo del nombre, que es '
                        'metadato y no esta verificado', None)
    nula = es_caja_nula(caja['centro'], caja_activa['centro'], cent_declarado)
    geo = 'nula' if nula else ('enfocada' if nombre in ('nula', 'enfocada') else nombre)
    origen = ('geometria de la caja: el centro %s el reflejo del sitio activo por el '
              'centroide (tolerancia %.3f A)' % ('cae en' if nula else 'NO cae en',
                                                 TOLERANCIA_A))
    desacuerdo = None
    if geo != nombre:
        desacuerdo = ('el nombre del receptor dice "%s" (sufijo) y la geometria dice "%s": '
                      'el centro de la caja es %s y el reflejo seria %s. Gana la geometria; '
                      'el desacuerdo se informa, no se tapa.'
                      % (nombre, geo, caja['centro'],
                         [round(2 * cent_declarado[i] - caja_activa['centro'][i], 3)
                          for i in range(3)]))
    return (geo, origen, desacuerdo)

# La etiqueta de carga, corregida. Ver el encabezado.
CARGA = {
    'cm5':       {'etiqueta': 'cm5', 'real': 'CM5', 'nota': ''},
    'gasteiger': {'etiqueta': 'gasteiger', 'real': 'Mulliken B3LYP',
                  'nota': 'ranking.csv la llama "gasteiger", pero esos pdbqt llevan '
                          'cargas de Mulliken de B3LYP en vacio (|q| max 1,657). '
                          'Medido el 22-dic-2026.'},
}

def convertir(ranking, dir_gridbox, salida, centroides=None, dir_pdbqt=None):
    filas = list(csv.DictReader(io.open(ranking, encoding='utf-8')))
    centroides = centroides or {}
    cajas, ligandos, vistos = {}, [], set()
    pesados_cache, sin_pdbqt, n_faltan = {}, set(), 0
    for f in filas:
        rec = f['receptor']
        base = rec[:-5] if rec.endswith('_null') else rec
        cent = centroides.get(norm(rec)) or centroides.get(norm(base))
        if rec not in cajas:
            caja = caja_de_gridbox(os.path.join(dir_gridbox, rec + '_gridbox.txt'))
            if caja is None and rec.endswith('_null'):
                # los receptores _null no tienen gridbox: la caja se deriva del real
                caja = caja_nula(
                    caja_de_gridbox(os.path.join(dir_gridbox, base + '_gridbox.txt')),
                    os.path.join(dir_gridbox, base + '_receptor.pdbqt'),
                    cent)
            cajas[rec] = caja
        caja_activa = cajas.get(base) or caja_de_gridbox(
            os.path.join(dir_gridbox, base + '_gridbox.txt'))
        cond, cond_origen, cond_desacuerdo = condicion(rec, cajas[rec], caja_activa, cent)

        # n_pesados: del CONTENIDO del pdbqt del ligando. El empalme es por nombre, que
        # es metadato, y se declara como tal.
        lig_nombre = f['ligando']
        if lig_nombre not in pesados_cache:
            np_ = None
            if dir_pdbqt:
                for ext in ('.pdbqt', '.pdb'):
                    cand = os.path.join(dir_pdbqt, lig_nombre + ext)
                    if os.path.exists(cand):
                        np_ = pesados_de_pdbqt(cand)
                        break
            pesados_cache[lig_nombre] = np_
        n_pesados = pesados_cache[lig_nombre]
        if n_pesados is None:
            sin_pdbqt.add(lig_nombre)
            n_faltan += 1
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
            'condicion': cond,
            'condicion_origen': cond_origen,
            'condicion_por_nombre': condicion_por_nombre(rec),
            'condicion_desacuerdo': cond_desacuerdo,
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
            'n_pesados': n_pesados,
            'n_pesados_origen': (
                'conteo de atomos no-H del pdbqt del ligando (contenido); el empalme con '
                'la corrida es por NOMBRE de ligando, que es metadato'
                if n_pesados is not None else
                'no hay pdbqt para este ligando: queda en null, contado y nombrado en '
                'meta.n_pesados_sin_pdbqt. No se pone cero ni se estima'),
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
            # El horizonte del conteo de pesados: cuantas corridas quedaron sin el y
            # cuales ligandos. Sin esto, un rho sobre un puniado de ligandos se lee
            # como si fuera el de la campania (compuertas 5 y 7).
            'n_pesados_faltan': n_faltan,
            'n_pesados_sin_pdbqt': sorted(sin_pdbqt),
            'n_pesados_fuente': (os.path.basename(os.path.normpath(dir_pdbqt))
                                 if dir_pdbqt else None),
            'centroides_declarados': sorted(centroides) if centroides else [],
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

def _opcion(nombre):
    i = sys.argv.index(nombre) if nombre in sys.argv else -1
    return sys.argv[i + 1] if i > -1 and i + 1 < len(sys.argv) else None


if __name__ == '__main__':
    # Uso: ranking_a_campana.py <ranking.csv> <dir_gridbox> <salida.json>
    #        [--centroides centroides.json] [--pdbqt <carpeta de pdbqt de ligandos>]
    posic = [a for a in sys.argv[1:] if not a.startswith('--')]
    saltar = set()
    for op in ('--centroides', '--pdbqt'):
        v = _opcion(op)
        if v:
            saltar.add(v)
    posic = [a for a in posic if a not in saltar]
    ranking_csv, dir_grid, salida_json = posic[0], posic[1], posic[2]
    cent = {}
    cj = _opcion('--centroides')
    if cj:
        cent = {norm(k): [float(x) for x in v]
                for k, v in json.load(io.open(cj, encoding='utf-8')).items()}
    d = convertir(ranking_csv, dir_grid, salida_json, cent, _opcion('--pdbqt'))
    m = d['meta']
    print('%d corridas | %d receptores | %s' % (
        len(d['ligandos']), m['n_receptores'], salida_json))
    print('  condicion por geometria: %d de %d corridas la pudieron decidir'
          % (sum(1 for l in d['ligandos'] if 'geometria' in l['condicion_origen']),
             len(d['ligandos'])))
    desac = [l for l in d['ligandos'] if l.get('condicion_desacuerdo')]
    if desac:
        print('  DESACUERDO nombre vs geometria en %d corridas: %s'
              % (len(desac), ', '.join(sorted({l['receptor'] for l in desac}))))
    print('  n_pesados: faltan %d de %d corridas%s'
          % (m['n_pesados_faltan'], len(d['ligandos']),
             (' (sin pdbqt: ' + ', '.join(m['n_pesados_sin_pdbqt'][:6])
              + (', ...' if len(m['n_pesados_sin_pdbqt']) > 6 else '') + ')')
             if m['n_pesados_sin_pdbqt'] else ''))
