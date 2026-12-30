#!/usr/bin/env python3
"""c9-conversor-ranking.py — test de scripts/ranking_a_campana.py.

Tres cosas que el conversor hacía mal y que se verifican acá, con un corpus sintético
(no hace falta ningún insumo privado: lo que se prueba es la lógica del conversor):

  1. **La condición salía del nombre del receptor** (`_null`, `_blind`, `_cys`), que es
     metadato. La compuerta 10 dice que se valida el contenido. Acá se verifica que la
     condición «nula» se atribuye por GEOMETRÍA —la caja cae en el reflejo del sitio
     activo a través del centroide— usando `c9_geometria.es_caja_nula`, la misma función
     que usa `09-manifest.py`. Y en los dos sentidos: un receptor que se llama `_null`
     pero cuya caja NO cae en el reflejo no se atribuye a la nula.

  2. **La caja nula se derivaba leyendo `<base>_receptor.pdbqt`**, que no está en el
     repositorio, así que 569 de 1725 filas salían sin caja mientras el `centroides.json`
     commiteado para eso no lo leía nadie. Acá se verifica que `--centroides` se usa.

  3. **`n_pesados` quedaba en None**, y por eso el panel «¿Cuánto del orden es tamaño?»
     no tenía con qué calcular el ρ. Acá se verifica que sale del CONTENIDO del pdbqt
     del ligando, que el empalme por nombre se declara como lo que es (metadato), y que
     un ligando sin pdbqt queda en None, contado y nombrado — nunca en cero.
"""
import csv
import io
import json
import os
import subprocess
import sys
import tempfile

RUTA = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(RUTA, '..', '..', '..'))
CONVERSOR = os.path.join(REPO, 'scripts', 'ranking_a_campana.py')

fallos = 0


def ok(nombre, cond, detalle=''):
    global fallos
    print(('OK    ' if cond else 'FALLA ') + nombre + ('' if cond else ' — ' + str(detalle)[:300]))
    if not cond:
        fallos += 1


def gridbox(ruta, centro, npts=(40, 40, 40), esp=0.375):
    with io.open(ruta, 'w', encoding='utf-8', newline='\n') as f:
        f.write('npts %d %d %d\n' % npts)
        f.write('spacing %.3f\n' % esp)
        f.write('gridcenter %.3f %.3f %.3f\n' % tuple(centro))


def pdbqt_ligando(ruta, pesados, hidrogenos):
    """Un pdbqt de ligando con `pesados` átomos pesados y `hidrogenos` hidrógenos.

    La columna del tipo de átomo de AutoDock es la última: HD y H son hidrógeno.
    """
    with io.open(ruta, 'w', encoding='utf-8', newline='\n') as f:
        f.write('ROOT\n')
        n = 0
        for i in range(pesados):
            n += 1
            f.write('ATOM  %5d  C   LIG A   1    %8.3f%8.3f%8.3f  1.00  0.00    '
                    '+0.000 C \n' % (n, i * 1.5, 0.0, 0.0))
        for i in range(hidrogenos):
            n += 1
            f.write('ATOM  %5d  H   LIG A   1    %8.3f%8.3f%8.3f  1.00  0.00    '
                    '+0.000 HD\n' % (n, i * 1.1, 1.0, 0.0))
        f.write('ENDROOT\nTORSDOF 0\n')


def main():
    tmp = tempfile.mkdtemp(prefix='c9-conversor-')
    dir_grid = os.path.join(tmp, 'gridbox')
    dir_lig = os.path.join(tmp, 'pdbqt')
    os.makedirs(dir_grid)
    os.makedirs(dir_lig)

    # Geometría del corpus: centroide de la proteína y sitio activo. La caja nula de
    # verdad cae en el reflejo; la caja "mentirosa" se llama _null pero está en otro lado.
    centroide = [10.0, 20.0, 30.0]
    activo = [4.0, 18.0, 33.0]
    refl = [2 * centroide[i] - activo[i] for i in range(3)]
    gridbox(os.path.join(dir_grid, 'prot_receptor_gridbox.txt'), activo)
    gridbox(os.path.join(dir_grid, 'prot_receptor_null_gridbox.txt'), refl)
    # Un segundo receptor cuyo `_null` NO cae en el reflejo: se llama nula y no lo es.
    gridbox(os.path.join(dir_grid, 'prot2_receptor_gridbox.txt'), activo)
    gridbox(os.path.join(dir_grid, 'prot2_receptor_null_gridbox.txt'),
            [activo[0] + 7.0, activo[1], activo[2]])

    cent_json = os.path.join(tmp, 'centroides.json')
    io.open(cent_json, 'w', encoding='utf-8').write(json.dumps({
        'prot_receptor': centroide,
        'prot_receptor_null': centroide,
        'prot2_receptor': centroide,
        'prot2_receptor_null': centroide,
    }))

    # Dos ligandos con pdbqt (tamaños distintos, para que el rho tenga varianza) y uno sin.
    pdbqt_ligando(os.path.join(dir_lig, 'lig_chico.pdbqt'), 12, 9)
    pdbqt_ligando(os.path.join(dir_lig, 'lig_grande.pdbqt'), 27, 18)

    ranking = os.path.join(tmp, 'ranking.csv')
    with io.open(ranking, 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f)
        w.writerow(['ligando', 'receptor', 'carga', 'dG_kcal_mol', 'dG_cluster', 'pct_c1',
                    'n_c1', 'n_poses', 'rmstol', 'criterio'])
        for lig, pesados in (('lig_chico', 12), ('lig_grande', 27), ('lig_sin_pdbqt', None)):
            for rec in ('prot_receptor', 'prot_receptor_null', 'prot2_receptor',
                        'prot2_receptor_null'):
                w.writerow([lig, rec, 'cm5', -8.5, -8.1, 42.0, 21, 50, 1.0, 'poblacion>=10%'])

    salida = os.path.join(tmp, 'campana.json')
    r = subprocess.run([sys.executable, CONVERSOR, ranking, dir_grid, salida,
                        '--centroides', cent_json, '--pdbqt', dir_lig],
                       capture_output=True, text=True, encoding='utf-8', errors='replace')
    ok('el conversor corre con --centroides y --pdbqt', r.returncode == 0,
       (r.stderr or r.stdout))
    if r.returncode != 0:
        print('CONVERSOR FALLA')
        sys.exit(1)
    d = json.load(io.open(salida, encoding='utf-8'))
    por = {}
    for l in d['ligandos']:
        por[(l['nombre'], l['receptor'])] = l

    # ── 1. la condición sale de la geometría, no del sufijo ──
    nula = por[('lig_chico', 'prot_receptor_null')]
    ok('la caja que cae en el reflejo se atribuye a la nula',
       nula['condicion'] == 'nula', nula['condicion'])
    ok('y lo dice: condicion_origen es la geometría, no el nombre',
       'geometr' in nula['condicion_origen'].lower()
       and 'sufijo' not in nula['condicion_origen'].lower(), nula['condicion_origen'])

    mentiroso = por[('lig_chico', 'prot2_receptor_null')]
    ok('un receptor que se llama _null pero NO cae en el reflejo no es la nula',
       mentiroso['condicion'] != 'nula', mentiroso['condicion'])
    ok('y el desacuerdo entre el nombre y la geometría se informa, no se tapa',
       'null' in json.dumps(mentiroso, ensure_ascii=False).lower()
       and mentiroso.get('condicion_desacuerdo'), mentiroso.get('condicion_desacuerdo'))

    enfocada = por[('lig_chico', 'prot_receptor')]
    ok('la caja del sitio activo queda como enfocada', enfocada['condicion'] == 'enfocada',
       enfocada['condicion'])

    # ── 2. la caja nula se deriva del centroide del json, no de un pdbqt ausente ──
    ok('la caja nula tiene centro (se derivó del centroide declarado)',
       nula['caja'] and nula['caja'].get('centro'), nula['caja'])
    ok('y el centro es el reflejo, no el del sitio activo',
       nula['caja'] and all(abs(a - b) <= 0.011 for a, b in zip(nula['caja']['centro'], refl)),
       nula['caja'] and nula['caja']['centro'])

    # ── 3. n_pesados sale del contenido del pdbqt ──
    ok('n_pesados del ligando chico = 12 (sin contar los 9 hidrógenos)',
       por[('lig_chico', 'prot_receptor')]['n_pesados'] == 12,
       por[('lig_chico', 'prot_receptor')]['n_pesados'])
    ok('n_pesados del ligando grande = 27 (sin contar los 18 hidrógenos)',
       por[('lig_grande', 'prot_receptor')]['n_pesados'] == 27,
       por[('lig_grande', 'prot_receptor')]['n_pesados'])
    sin = por[('lig_sin_pdbqt', 'prot_receptor')]
    ok('el ligando sin pdbqt queda en None, NUNCA en cero',
       sin['n_pesados'] is None, sin['n_pesados'])
    ok('el empalme se declara como lo que es: por nombre, que es metadato',
       'nombre' in (sin.get('n_pesados_origen') or '').lower()
       or 'nombre' in (por[('lig_chico', 'prot_receptor')].get('n_pesados_origen') or '').lower(),
       por[('lig_chico', 'prot_receptor')].get('n_pesados_origen'))

    # ── el horizonte del conteo, declarado en meta ──
    m = d['meta']
    ok('meta declara cuántas corridas quedaron sin n_pesados',
       m.get('n_pesados_faltan') == 4, m.get('n_pesados_faltan'))
    ok('y las nombra', 'lig_sin_pdbqt' in json.dumps(m.get('n_pesados_sin_pdbqt') or [],
                                                     ensure_ascii=False),
       m.get('n_pesados_sin_pdbqt'))

    # ── sin --centroides: no se inventa la caja nula, se informa el hueco ──
    salida2 = os.path.join(tmp, 'campana-sin-centroides.json')
    r2 = subprocess.run([sys.executable, CONVERSOR, ranking, dir_grid, salida2],
                        capture_output=True, text=True, encoding='utf-8', errors='replace')
    ok('sin --centroides el conversor igual corre', r2.returncode == 0, (r2.stderr or r2.stdout))
    if r2.returncode == 0:
        d2 = json.load(io.open(salida2, encoding='utf-8'))
        n2 = next(l for l in d2['ligandos']
                  if l['receptor'] == 'prot_receptor_null' and l['nombre'] == 'lig_chico')
        ok('sin centroide la condición NO se atribuye por el nombre',
           n2['condicion'] != 'nula' or 'geometr' in n2['condicion_origen'].lower(),
           (n2['condicion'], n2['condicion_origen']))
        ok('sin centroide se dice que no se pudo decidir',
           n2.get('condicion_origen') and 'no se pudo' in n2['condicion_origen'].lower(),
           n2.get('condicion_origen'))

    print('CONVERSOR_OK' if fallos == 0 else 'CONVERSOR_FALLA (%d)' % fallos)
    sys.exit(0 if fallos == 0 else 1)


if __name__ == '__main__':
    main()
