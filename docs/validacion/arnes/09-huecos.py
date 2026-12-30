#!/usr/bin/env python3
"""09-huecos.py — P.D. 6: huecos contados y nombrados, nunca rellenados; P.D. 8 ruidoso.

Dos exportaciones sobre el corpus + archivos problemáticos:

  A. un .dlg SIN entrada en el manifest -> queda "no_leido" con su nombre y
     motivo, y ningún valor derivado sale de él (el exportador NO aborta).
  B. un .dlg que declara receptor y corridas pero no trae poses -> el
     exportador ABORTA nombrando el archivo (inconsistencia, P.D. 8/C9.1):
     un hueco de parseo no se saltea en silencio.
"""
import json
import os
import subprocess
import sys
import tempfile

RUTA = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(RUTA, '..', '..', '..'))
UMBRALES = os.path.join(REPO, 'docs', 'validacion', 'datos', 'umbrales-c9.json')


def correr(corpus, manifest, estado, registro):
    return subprocess.run([sys.executable, os.path.join(RUTA, '09-exportador.py'),
                           '--carpeta', corpus, '--manifest', manifest,
                           '--estado', estado, '--registro', registro,
                           '--umbrales', UMBRALES],
                          capture_output=True, text=True)


def main():
    tmp = tempfile.mkdtemp(prefix='c9-huecos-')
    corpus = os.path.join(tmp, 'corpus')
    subprocess.run([sys.executable, os.path.join(RUTA, '09-fixture.py'), corpus], check=True)
    mp = os.path.join(corpus, 'manifest-c9.json')

    # A. archivo sin entrada en el manifest: hueco informado, exportación sigue
    with open(os.path.join(corpus, 'huerfano.dlg'), 'w', encoding='utf-8') as f:
        f.write('Receptor name: 7LBR_PLpro_cat_receptor\n')
    r = correr(corpus, mp, os.path.join(tmp, 'eA.json'), os.path.join(tmp, 'rA.jsonl'))
    if r.returncode != 0:
        print('FALLA: el hueco por manifest no debe abortar:\n', r.stderr)
        sys.exit(1)
    with open(os.path.join(tmp, 'eA.json'), encoding='utf-8') as f:
        d = json.load(f)
    huecos = [a for a in d['archivos'] if a['ruta'] == 'huerfano.dlg']
    if not huecos or huecos[0]['estado'] != 'no_leido' or not huecos[0]['motivo']:
        print('FALLA: huerfano.dlg no quedó como no_leido con motivo')
        sys.exit(1)
    for lig in d['ligandos']:
        for v in lig['valores']:
            if v['origen']['archivo'] == 'huerfano.dlg':
                print('FALLA: un valor derivado sale del hueco (relleno prohibido)')
                sys.exit(1)
    print('OK A: huerfano.dlg contado, nombrado, sin valores derivados.')

    # B. declara corridas pero no trae poses: aborta ruidoso nombrando el archivo
    with open(mp, encoding='utf-8') as f:
        manifest = json.load(f)
    manifest['esperados']['vacio.dlg'] = {'receptor': '7LBR_PLpro_cat_receptor',
                                          'ligando': 'VACIO', 'n_corridas': 3}
    with open(mp, 'w', encoding='utf-8') as f:
        json.dump(manifest, f, indent=1)
    with open(os.path.join(corpus, 'vacio.dlg'), 'w', encoding='utf-8') as f:
        f.write('Receptor name: 7LBR_PLpro_cat_receptor\n'
                'Grid center (x, y, z): -3.437, 11.612, 33.014\n'
                'Number of runs: 3\n')   # sin DOCKED: no trae poses
    r = correr(corpus, mp, os.path.join(tmp, 'eB.json'), os.path.join(tmp, 'rB.jsonl'))
    if r.returncode == 0:
        print('FALLA: el vacío no abortó')
        sys.exit(1)
    if 'vacio.dlg' not in r.stderr or 'corridas' not in r.stderr:
        print('FALLA: el aborto no nombra el archivo ni el motivo:\n', r.stderr)
        sys.exit(1)
    print('OK B: vacio.dlg aborta ruidoso, sin salteo silencioso ni relleno.')


if __name__ == '__main__':
    main()
