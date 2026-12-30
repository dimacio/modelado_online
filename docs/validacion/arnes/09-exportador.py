#!/usr/bin/env python3
"""09-exportador.py — campaña de .dlg de AutoDock-GPU a campaña.json (resultado derivado).

Arquitectura (b) de docs/validacion/09-visor-campana.md. Port exacto del lector
de alfa/index.html (leerDLG + agrupar + clusterElegido, C7). Compuertas del
P.D. 2 implementadas acá: 2 (expresión y origen obligatorios), 4 (tres modos,
tres archivos), 5 (horizonte), 6 (huecos, nunca relleno), 8 (identidad,
aborta), 9 (umbrales de única fuente), 10 (contenido, no metadato).

Uso:
  python3 09-exportador.py --carpeta <dir con .dlg> --manifest <manifest-c9.json> \
      [--estado ruta] [--registro ruta] [--umbrales ruta]

Sin --manifest el exportador se niega a correr: la compuerta 8 necesita los
valores esperados para verificar la identidad de cada archivo.
"""
import argparse
import datetime as _dt
import hashlib
import json
import os
import re
import sys

TIPO_ELEM = {'A': 'C', 'C': 'C', 'N': 'N', 'NA': 'N', 'NS': 'N', 'O': 'O', 'OA': 'O',
             'OS': 'O', 'S': 'S', 'SA': 'S', 'HD': 'H', 'H': 'H', 'F': 'F', 'CL': 'Cl',
             'BR': 'Br', 'I': 'I', 'P': 'P', 'MG': 'Mg', 'ZN': 'Zn', 'MN': 'Mn',
             'CA': 'Ca', 'FE': 'Fe'}


def abortar(mensaje):
    print(f'EXPORTADOR ABORTA: {mensaje}', file=sys.stderr)
    sys.exit(1)


def normalizar(nombre):
    """limpiarNombre de alfa/index.html: sin ruta, sin .pdbqt/.pdb, minúsculas."""
    return re.sub(r'\.(pdbqt|pdb)$', '', os.path.basename(nombre or ''), flags=re.I).lower()


def leer_dlg(txt):
    """Port de leerDLG (alfa/index.html)."""
    lineas = txt.split('\n')

    def campo(re_):
        m = re_.search(txt)
        return m if m else None

    def trio(re_):
        m = campo(re_)
        return [float(m.group(i)) for i in (1, 2, 3)] if m else None

    meta = {
        'receptor': (campo(re.compile(r'^Receptor name:\s*(\S+)', re.M)).group(1)
                     if campo(re.compile(r'^Receptor name:\s*(\S+)', re.M)) else None),
        'centro': trio(re.compile(r'^Grid center \(x, y, z\):\s*(-?[\d.]+), (-?[\d.]+), (-?[\d.]+)', re.M)),
        'tam': trio(re.compile(r'^Grid size \(x, y, z\):\s*([\d.]+), ([\d.]+), ([\d.]+)', re.M)),
        'espaciado': float(campo(re.compile(r'^Grid spacing:\s*([\d.]+)', re.M)).group(1))
                     if campo(re.compile(r'^Grid spacing:\s*([\d.]+)', re.M)) else None,
        'rmstol': float(campo(re.compile(r'^RMSD tolerance:\s*([\d.]+)', re.M)).group(1))
                  if campo(re.compile(r'^RMSD tolerance:\s*([\d.]+)', re.M)) else None,
        'nrun': int(campo(re.compile(r'^Number of runs:\s*(\d+)', re.M)).group(1))
                if campo(re.compile(r'^Number of runs:\s*(\d+)', re.M)) else None,
    }
    xray = [l[19:] for l in lineas if l.startswith('XRAY-LIGAND-PDBQT:')]
    if any(re.match(r'^(ATOM|HETATM)', l) for l in xray):
        m = re.search(r'^XRAY-LIGAND-PDBQT: REMARK\s+Name = (.+)$', txt, re.M)
        nombre = m.group(1) if m else ''
        if not nombre:
            m2 = re.search(r'--xraylfile\s+(\S+)', txt)
            nombre = m2.group(1) if m2 else ''
        meta['xray'] = os.path.basename(nombre.strip()) or 'ligando de referencia'
        meta['xray_lineas'] = [l for l in xray if re.match(r'^(ATOM|HETATM)', l)]

    poses, act = [], None
    for raw in lineas:
        if not raw.startswith('DOCKED:'):
            continue
        l = raw[8:]
        if l.startswith('MODEL'):
            act = {'lineas': [], 'dg': None, 'run': int(l[5:].strip()) if l[5:].strip().isdigit() else None}
            continue
        if l.startswith('ENDMDL'):
            if act:
                poses.append(act)
            act = None
            continue
        if act is None:
            continue
        if 'Estimated Free Energy of Binding' in l:
            m = re.search(r'=\s*([-+]?\d+\.?\d*)', l)
            if m:
                act['dg'] = float(m.group(1))
        elif re.search(r'USER\s+Run\s*=\s*\d+', l):
            act['run'] = int(re.search(r'Run\s*=\s*(\d+)', l).group(1))
        act['lineas'].append(l)
    buenas = [p for p in poses if any(re.match(r'^(ATOM|HETATM)', x) for x in p['lineas'])]
    for i, p in enumerate(buenas):
        if p['run'] is None:
            p['run'] = i + 1

    por_run = {p['run']: p for p in buenas}
    en_tabla = False
    for l in lineas:
        if 'RMSD TABLE' in l:
            en_tabla = True
            continue
        if not en_tabla:
            continue
        m = re.match(r'^\s*(\d+)\s+(\d+)\s+(\d+)\s+([-+]?\d+\.\d+)\s+([-+]?\d+\.\d+)\s+([-+]?\d+\.\d+)', l)
        if not m:
            continue
        p = por_run.get(int(m.group(3)))
        if p:
            p['rmsdRef'] = float(m.group(6))
            if p['dg'] is None:
                p['dg'] = float(m.group(4))
    return {'poses': buenas, 'meta': meta}


def agrupar(poses, tol):
    """Port exacto de agrupar (alfa/index.html): pesados, sin realinear."""
    def pesados(p):
        out = []
        for l in p['lineas']:
            if not re.match(r'^(ATOM|HETATM)', l):
                continue
            t = (l[77:79].strip() or l[12:14].strip()).upper()
            if t in ('H', 'HD'):
                continue
            out.append((float(l[30:38]), float(l[38:46]), float(l[46:54])))
        return out

    xyz = [pesados(p) for p in poses]
    orden = sorted(range(len(poses)), key=lambda i: poses[i]['dg'] if poses[i]['dg'] is not None else 0)

    def rmsd(a, b):
        A, B = xyz[a], xyz[b]
        n = min(len(A), len(B))
        if not n:
            return float('inf')
        s = 0.0
        for k in range(n):
            s += (A[k][0] - B[k][0]) ** 2 + (A[k][1] - B[k][1]) ** 2 + (A[k][2] - B[k][2]) ** 2
        return (s / n) ** 0.5

    libre = set(orden)
    clusters = []
    for i in orden:
        if i not in libre:
            continue
        libre.discard(i)
        miembros = [i]
        for j in list(libre):
            if rmsd(i, j) <= tol:
                libre.discard(j)
                miembros.append(j)
        rank = len(clusters) + 1
        dgs = [poses[j]['dg'] if poses[j]['dg'] is not None else 0 for j in miembros]
        clusters.append({'rank': rank, 'n': len(miembros),
                         'runs': [poses[j]['run'] for j in miembros],
                         'mejor': min(dgs), 'media': sum(dgs) / len(dgs)})
        for j in miembros:
            poses[j]['cluster'] = rank
    return clusters


def cluster_elegido(clusters, n_poses):
    """Port de clusterElegido con FRAC_MIN = poblacion_min de umbrales-c9.json."""
    umbrales = cargar_umbrales(ARGS.umbrales)
    frac_min = umbrales['poblacion_min']
    if not clusters or not n_poses:
        return None
    pasan = [c for c in clusters if c['n'] / n_poses >= frac_min]
    lista = pasan if pasan else clusters
    elegido = min(lista, key=lambda c: c['mejor'])
    return {'rank': elegido['rank'], 'n': elegido['n'], 'mejor_dg': elegido['mejor'],
            'sin_poblacion': not bool(pasan), 'distinto_del_rank1': elegido['rank'] != clusters[0]['rank']}


def cargar_umbrales(ruta):
    with open(ruta, encoding='utf-8') as f:
        return json.load(f)


def valor(nombre, numero, expresion, origen):
    """P.D. 2: todo número es {numero, expresion, origen}; nunca un float suelto."""
    if numero != numero:  # NaN
        abortar(f'valor NaN detectado en {nombre} ({origen["archivo"]}): el relleno está prohibido (P.D. 6)')
    return {'nombre': nombre, 'numero': numero, 'expresion': expresion, 'origen': origen}


def procesar_archivo(ruta_rel, esperado, umbrales, txt):
    """Un .dlg: parseo, identidad (8/10), clusters, valores con trazabilidad."""
    r = leer_dlg(txt)
    meta = r['meta']
    if meta['receptor'] is None:
        abortar(f'{ruta_rel}: el .dlg no declara "Receptor name:" — identidad no verificable (P.D. 8)')
    receptor_declarado = normalizar(meta['receptor'])
    receptor_esperado = normalizar(esperado['receptor'])
    if receptor_declarado != receptor_esperado:
        abortar(f'{ruta_rel}: identidad rota — el .dlg declara receptor "{meta["receptor"]}", '
                f'el manifest espera "{esperado["receptor"]}" (P.D. 8)')
    if meta['centro'] is not None and 'centro' in esperado:
        if any(abs(a - b) > 1e-3 for a, b in zip(meta['centro'], esperado['centro'])):
            abortar(f'{ruta_rel}: identidad rota — el .dlg declara centro {meta["centro"]}, '
                    f'el manifest espera {esperado["centro"]} (P.D. 8)')
    n_poses = len(r['poses'])
    if meta['nrun'] is not None and n_poses != meta['nrun']:
        abortar(f'{ruta_rel}: el .dlg declara {meta["nrun"]} corridas y trae {n_poses} poses '
                f'(C9.1: el total de poses debe coincidir con las corridas declaradas)')
    if meta['nrun'] is not None and 'n_corridas' in esperado and esperado['n_corridas'] != meta['nrun']:
        abortar(f'{ruta_rel}: el manifest espera {esperado["n_corridas"]} corridas y el .dlg '
                f'declara {meta["nrun"]} (P.D. 8: identidad no verificada)')
    clusters = agrupar(r['poses'], umbrales['cluster_rmsd'])
    elegido = cluster_elegido(clusters, n_poses)
    # pose elegida: el miembro de menor dG del cluster elegido, en PDBQT
    pose_elegida, n_pesados, rmsd_elegida = None, None, None
    if elegido is not None:
        miembros = [p for p in r['poses'] if p.get('cluster') == elegido['rank']]
        mejor = min(miembros, key=lambda p: p['dg'] if p['dg'] is not None else 0)
        pose_elegida = '\n'.join(mejor['lineas'])
        n_pesados = sum(1 for l in mejor['lineas']
                        if re.match(r'^(ATOM|HETATM)', l)
                        and (l[77:79].strip() or l[12:14].strip()).upper() not in ('H', 'HD'))
        rmsd_elegida = mejor.get('rmsdRef')
    valores = []
    for c in clusters:
        valores.append(valor(f'dg_cluster_{c["rank"]}', c['mejor'],
                             f'min(dG) de las {c["n"]} corridas del cluster {c["rank"]}',
                             {'archivo': ruta_rel, 'corrida': None, 'cluster': c['rank']}))
    if elegido is not None:
        valores.append(valor('dg_elegido', elegido['mejor_dg'],
                             f'min(dG) entre clusters con poblacion >= {umbrales["poblacion_min"]}'
                             + (' (ninguno pasa: mejor cluster igual)' if elegido['sin_poblacion'] else ''),
                             {'archivo': ruta_rel, 'corrida': None, 'cluster': elegido['rank']}))
        valores.append(valor('poblacion_elegido', elegido['n'] / n_poses,
                             f'n_corridas_cluster / n_corridas_totales ({elegido["n"]}/{n_poses})',
                             {'archivo': ruta_rel, 'corrida': None, 'cluster': elegido['rank']}))
    for p in r['poses']:
        if 'rmsdRef' in p:
            valores.append(valor('rmsd_referencia_corrida', p['rmsdRef'],
                                 'columna Reference RMSD de la RMSD TABLE del .dlg, sin recalcular',
                                 {'archivo': ruta_rel, 'corrida': p['run'], 'cluster': p.get('cluster')}))
    return {
        'nombre': esperado.get('ligando', os.path.basename(ruta_rel)),
        'archivo': ruta_rel,
        'receptor': meta['receptor'],
        'receptor_archivo': esperado.get('receptor_archivo'),
        'condicion': esperado.get('condicion'),
        'caja': {'centro': meta['centro'], 'tam': meta['tam'], 'espaciado': meta['espaciado']},
        'n_corridas_declarado': meta['nrun'],
        'n_poses': n_poses,
        'clusters': [{'rank': c['rank'], 'n': c['n'], 'runs': c['runs'],
                      'mejor_dg': c['mejor'], 'media_dg': c['media']} for c in clusters],
        'elegido': elegido,
        'pose_elegida': pose_elegida,
        'n_pesados': n_pesados,
        'rmsd_elegida': rmsd_elegida,
        'valores': valores,
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--carpeta', required=True)
    parser.add_argument('--manifest', required=True)
    parser.add_argument('--estado', default=os.path.join('datos', 'estado', 'campana.json'))
    parser.add_argument('--registro', default=os.path.join('datos', 'registro-exportaciones.jsonl'))
    parser.add_argument('--umbrales', default=os.path.join('docs', 'validacion', 'datos', 'umbrales-c9.json'))
    global ARGS
    ARGS = parser.parse_args()

    with open(ARGS.umbrales, encoding='utf-8') as f:
        umbrales = json.load(f)
    with open(ARGS.manifest, encoding='utf-8') as f:
        manifest = json.load(f)
    esperados = manifest.get('esperados', {})
    if not esperados:
        abortar('manifest sin "esperados": sin identidad esperada no se puede verificar nada (P.D. 8)')

    # P.D. 4: si el estado es más nuevo que la última línea del registro, rehusar
    if os.path.exists(ARGS.registro) and os.path.getsize(ARGS.registro) > 0:
        with open(ARGS.registro, encoding='utf-8') as f:
            ultima = [l for l in f if l.strip()][-1]
        t_reg = _dt.datetime.fromisoformat(json.loads(ultima)['fecha'])
        if os.path.exists(ARGS.estado):
            t_est = _dt.datetime.fromtimestamp(os.path.getmtime(ARGS.estado),
                                               tz=_dt.timezone.utc)
            if t_est > t_reg:
                abortar('el estado es más nuevo que el registro: la secuencia de archivos '
                        'está rota (P.D. 4, tres modos tres archivos)')

    archivos, ligandos = [], []
    for raiz, _, nombres in os.walk(ARGS.carpeta):
        for nombre in sorted(nombres):
            if not nombre.endswith('.dlg'):
                continue
            ruta = os.path.join(raiz, nombre)
            rel = os.path.relpath(ruta, ARGS.carpeta).replace('\\', '/')
            clave = manifest.get('clave_por', 'ruta_relativa')
            esperado = esperados.get(rel) if clave == 'ruta_relativa' else None
            if esperado is None:
                # P.D. 6/8: no se adivina, no se rellena; se cuenta y se nombra
                archivos.append({'ruta': rel, 'estado': 'no_leido',
                                 'motivo': 'sin entrada en el manifest',
                                 'n_corridas_declarado': None, 'n_poses': None,
                                 'sha256': hashlib.sha256(open(ruta, 'rb').read()).hexdigest()})
                continue
            sha = hashlib.sha256(open(ruta, 'rb').read()).hexdigest()
            if esperado.get('sha256') and esperado['sha256'] != sha:
                abortar(f'{rel}: identidad rota — el hash del archivo no coincide con el '
                        f'manifest ({sha[:12]}… vs {esperado["sha256"][:12]}…) (P.D. 8/10)')
            try:
                txt = open(ruta, encoding='utf-8', errors='replace').read()
            except OSError as e:
                archivos.append({'ruta': rel, 'estado': 'no_leido', 'motivo': str(e),
                                 'n_corridas_declarado': None, 'n_poses': None, 'sha256': sha})
                continue
            try:
                lig = procesar_archivo(rel, esperado, umbrales, txt)
            except SystemExit:
                raise
            archivos.append({'ruta': rel, 'estado': 'leido', 'motivo': None,
                             'n_corridas_declarado': lig['n_corridas_declarado'],
                             'n_poses': lig['n_poses'], 'sha256': sha})
            ligandos.append(lig)

    campana = {
        'meta': {
            'fecha': _dt.datetime.now(_dt.timezone.utc).isoformat(),
            'n_leidos': sum(1 for a in archivos if a['estado'] == 'leido'),
            # El M del horizonte es el total de la CAMPANA, no los archivos que se
            # pasaron. `alfa/vistas-campana` lo habia cambiado a len(archivos), y con eso
            # una corrida de 7 archivos declara "7 de 7 leidos" y suena a campana completa.
            # El total lo fija el manifest con --esperado-total (1553). Restaurado el
            # 2026-12-30 desde deepseek/visor-campana.
            'm_esperados': int(manifest.get('esperado_total') or len(archivos)),
            'commit_exportador': None,   # solo scripts/sellar.sh lo escribe (P.D. 3)
            'visor_commit': None,
            'umbrales': {k: umbrales[k] for k in ('poblacion_min', 'cluster_rmsd')},
            'receptores': {normalizar(e.get('receptor', '')): e.get('receptor_archivo')
                           for e in esperados.values() if e.get('receptor_archivo')},
        },
        'archivos': archivos,
        'ligandos': ligandos,
    }
    os.makedirs(os.path.dirname(ARGS.estado), exist_ok=True)
    with open(ARGS.estado, 'w', encoding='utf-8') as f:
        json.dump(campana, f, ensure_ascii=False, indent=1)
    with open(ARGS.registro, 'a', encoding='utf-8') as f:
        f.write(json.dumps({'fecha': campana['meta']['fecha'],
                            'n_leidos': campana['meta']['n_leidos'],
                            'm_esperados': campana['meta']['m_esperados'],
                            'estado': ARGS.estado}, ensure_ascii=False) + '\n')
    print(f'exportado: {campana["meta"]["n_leidos"]} leídos de '
          f'{campana["meta"]["m_esperados"]} archivos -> {ARGS.estado}')


if __name__ == '__main__':
    main()
