#!/usr/bin/env python3
"""09-test-registro.py — test del 09-manifest.py en modo --registro.

La condición sale del registro de lanzamiento apareado POR CONTENIDO (ligando +
grid center declarados adentro del .dlg) y la caja nula se deriva de la
geometría, nunca del nombre del archivo.

Uso: python3 09-test-registro.py <carpeta con .dlg reales de la caja ciega 7LBR>
     (la carpeta es un insumo privado del proyecto, no vive en este repo)
"""
import csv
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

RUTA = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(RUTA, '..', '..', '..'))

fallos = 0


def ok(nombre, cond, detalle=''):
    global fallos
    print(('OK    ' if cond else 'FALLA ') + nombre + ('' if cond else ' — ' + detalle))
    if not cond:
        fallos += 1


def leer_meta(txt):
    def campo(re_):
        m = re_.search(txt)
        return m if m else None
    lig = campo(re.compile(r'^Ligand file:\s*(\S+)', re.M))
    rec = campo(re.compile(r'^Receptor name:\s*(\S+)', re.M))
    cen = campo(re.compile(r'^Grid center \(x, y, z\):\s*(-?[\d.]+), (-?[\d.]+), (-?[\d.]+)', re.M))
    return (os.path.basename(lig.group(1)) if lig else None,
            rec.group(1) if rec else None,
            [float(cen.group(i)) for i in (1, 2, 3)] if cen else None)


def main():
    if len(sys.argv) < 2:
        print('uso: python3 09-test-registro.py <carpeta con .dlg reales de la caja ciega 7LBR>')
        print('     (la carpeta es un insumo privado del proyecto, no vive en este repo)')
        sys.exit(2)
    CARP = os.path.abspath(sys.argv[1])
    if not os.path.isdir(CARP):
        print(f'no existe la carpeta: {CARP}')
        sys.exit(2)

    tmp = tempfile.mkdtemp(prefix='c9-registro-')
    carp = os.path.join(tmp, 'corpus')
    os.makedirs(carp)
    for f in ('A5I_7QCH_cm5.dlg', 'comp02.dlg', 'tsc35.dlg'):
        shutil.copy(os.path.join(CARP, f), carp)

    registro = os.path.join(tmp, 'registro.csv')
    centro_activo = receptor_activo = None
    with open(registro, 'w', newline='') as f:
        w = csv.writer(f)
        w.writerow(['ligando', 'receptor', 'condicion', 'centro_x', 'centro_y', 'centro_z',
                    'receptor_archivo'])
        for nombre in os.listdir(carp):
            if not nombre.endswith('.dlg'):
                continue
            lig, rec, cen = leer_meta(open(os.path.join(carp, nombre), encoding='utf-8',
                                            errors='replace').read())
            w.writerow([lig, rec, 'ciega', *cen, '7LBR_PLpro_cat_receptor.pdbqt'])
            centro_activo, receptor_activo = cen, rec

    # centroide de la proteína (sintético para el test) y un .dlg NULO espejado.
    # El receptor name queda SIN tocar: la atribución "nula" sale de la geometría.
    centroide = [10.0, 20.0, 30.0]
    reflejo = [2 * centroide[i] - centro_activo[i] for i in range(3)]
    nulotxt = open(os.path.join(carp, 'comp02.dlg'), encoding='utf-8',
                   errors='replace').read()
    nulotxt, n = re.subn(r'(Grid center \(x, y, z\):\s*)-?[\d.]+,\s*-?[\d.]+,\s*-?[\d.]+',
                         r'\g<1>%.6f, %.6f, %.6f' % tuple(reflejo), nulotxt, count=1)
    ok('la fabricación del nulo cambió el centro', n == 1)
    with open(os.path.join(carp, 'comp02_nula.dlg'), 'w', encoding='utf-8') as f:
        f.write(nulotxt)
    centroides = {receptor_activo.lower().replace('.pdbqt', '').replace('.pdb', ''): centroide}
    with open(os.path.join(tmp, 'centroides.json'), 'w') as f:
        json.dump(centroides, f)

    salida = os.path.join(tmp, 'manifest.json')
    r = subprocess.run([sys.executable, os.path.join(RUTA, '09-manifest.py'),
                        '--carpeta', carp, '--registro', registro,
                        '--centroides', os.path.join(tmp, 'centroides.json'),
                        '--salida', salida, '--esperado-total', '1553'],
                       capture_output=True, text=True)
    ok('constructor corre sin abortar', r.returncode == 0, r.stderr[:300])
    if r.returncode != 0:
        sys.exit(1)
    m = json.load(open(salida, encoding='utf-8'))['esperados']
    ok('4 entradas', len(m) == 4, len(m))
    ok('condición de los reales = ciega (por contenido, no por nombre)',
       all(v['condicion'] == 'ciega' for k, v in m.items() if not k.endswith('_nula.dlg')))
    nula = m.get('comp02_nula.dlg')
    ok('el nulo se atribuyó por geometría como "nula"',
       nula is not None and nula['condicion'] == 'nula',
       json.dumps(nula)[:200] if nula else 'sin entrada')
    r2 = subprocess.run([sys.executable, os.path.join(RUTA, '09-exportador.py'),
                         '--carpeta', carp, '--manifest', salida,
                         '--estado', os.path.join(tmp, 'estado.json'),
                         '--registro', os.path.join(tmp, 'registro.jsonl'),
                         '--umbrales', os.path.join(REPO, 'docs', 'validacion', 'datos',
                                                    'umbrales-c9.json')],
                        capture_output=True, text=True)
    ok('exportador acepta el manifest del registro', r2.returncode == 0, r2.stderr[:300])
    print('REGISTRO_OK' if fallos == 0 else 'REGISTRO_FALLA')
    sys.exit(0 if fallos == 0 else 1)


if __name__ == '__main__':
    main()
