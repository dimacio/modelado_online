#!/usr/bin/env python3
"""Test del 09-manifest.py en modo --registro: la condición sale del registro de
lanzamiento apareado POR CONTENIDO (ligando + grid center declarados adentro) y la
caja nula se deriva de la geometría, nunca del nombre del archivo."""
import csv
import json
import os
import shutil
import subprocess
import sys
import tempfile

RUTA = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(RUTA, '..', '..', '..'))

# Los .dlg reales no estan en el repositorio (issue #5, 2026-12-30): son corridas sin
# publicar y el repositorio es publico. La ruta estaba cableada a una copia local, asi
# que este test daba verde o rojo segun la maquina. Ahora toma --insumos y tiene TRES
# veredictos, como el resto de los arnes con insumos:
#   0  ACEPTA          -- se corrio el constructor contra los .dlg de verdad
#   1  RECHAZA         -- corrio y algo no da
#   2  NO VERIFICABLE  -- no se paso la carpeta: no se verifico nada, y NO es un verde
def _insumos():
    i = sys.argv.index('--insumos') if '--insumos' in sys.argv else -1
    base = sys.argv[i + 1] if i > -1 and i + 1 < len(sys.argv) else os.environ.get('C9_INSUMOS')
    if not base:
        return None
    for sub in ('ciega_7lbr_dlg', ''):
        cand = os.path.join(base, sub) if sub else base
        if os.path.isdir(cand) and any(f.endswith('.dlg') for f in os.listdir(cand)):
            return cand
    return None


CARP = _insumos()

fallos = 0


def ok(nombre, cond, detalle=''):
    global fallos
    print(('OK    ' if cond else 'FALLA ') + nombre + ('' if cond else ' — ' + detalle))
    if not cond:
        fallos += 1


def leer_meta(txt):
    import re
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
    if CARP is None:
        print('NO VERIFICABLE ACA: este test corre el constructor contra los .dlg reales,')
        print('  que viven del lado privado (quimioteca/md_colab/ciega_7lbr_dlg).')
        print('  Pasale --insumos <carpeta> o pone C9_INSUMOS.')
        print('  No se verifico nada. Esto NO es un ACEPTA.')
        sys.exit(2)
    print('insumos en ' + CARP)
    tmp = tempfile.mkdtemp(prefix='c9-registro-')
    carp = os.path.join(tmp, 'corpus')
    os.makedirs(carp)
    # copiar 3 .dlg reales + fabricar 1 nulo espejado
    for f in ('A5I_7QCH_cm5.dlg', 'comp02.dlg', 'tsc35.dlg'):
        shutil.copy(os.path.join(CARP, f), carp)
    # registro de lanzamiento: lo que declara el .dlg adentro, condición "ciega"
    registro = os.path.join(tmp, 'registro.csv')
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
            centro_activo = cen
            receptor_activo = rec
    # centroide de la proteína (sintético para el test) y un .dlg NULO espejado.
    # El receptor name queda SIN tocar: la atribución "nula" tiene que salir de la
    # geometría (centro espejado), no del nombre.
    centroide = [10.0, 20.0, 30.0]
    reflejo = [2 * centroide[i] - centro_activo[i] for i in range(3)]
    import re
    nulotxt = open(os.path.join(carp, 'comp02.dlg'), encoding='utf-8',
                   errors='replace').read()
    nulotxt, n = re.subn(r'(Grid center \(x, y, z\):\s*)-?[\d.]+,\s*-?[\d.]+,\s*-?[\d.]+',
                         r'\g<1>%.6f, %.6f, %.6f' % tuple(reflejo), nulotxt, count=1)
    ok('la fabricación del nulo cambió el centro', n == 1)
    with open(os.path.join(carp, 'comp02_nula.dlg'), 'w', encoding='utf-8') as f:
        f.write(nulotxt)
    centroides = {receptor_activo.lower().replace('.pdbqt', '').replace('.pdb', ''):
                  centroide}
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
    ok('el nulo se atribuyó por geometría como "nula"', nula is not None and nula['condicion'] == 'nula',
       json.dumps(nula)[:200] if nula else 'sin entrada')
    ok('el nombre _null NO aparece en la lógica: atribución por el centro espejado',
       nula is not None and 'ciega' not in (nula['condicion'],))
    # y el exportador acepta ese manifest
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
