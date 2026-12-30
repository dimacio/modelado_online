#!/usr/bin/env python3
"""09-identidad.py — P.D. 8 y 10: identidad por contenido, fallar ruidoso.

Tres pruebas sobre el corpus de 09-fixture.py:
  1. contenido cambiado (receptor 7LBR -> 6W63) con manifest que espera 7LBR:
     el exportador ABORTA nombrando el archivo y el campo.
  2. archivo renombrado a un nombre engañoso: NO se atribuye por el nombre —
     queda como no_leido con motivo, y la atribución de los demás no cambia.
  3. hash que no coincide con el manifest: ABORTA nombrando el archivo.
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
    tmp = tempfile.mkdtemp(prefix='c9-identidad-')
    corpus = os.path.join(tmp, 'corpus')
    subprocess.run([sys.executable, os.path.join(RUTA, '09-fixture.py'), corpus], check=True)
    mp = os.path.join(corpus, 'manifest-c9.json')

    # 1. contenido cambiado
    ruta = os.path.join(corpus, 'x77_enfocada.dlg')
    t = open(ruta, encoding='utf-8').read().replace('7LBR_PLpro_cat_receptor',
                                                    '6W63_3CLpro_receptor', 1)
    open(ruta, 'w', encoding='utf-8').write(t)
    r = correr(corpus, mp, os.path.join(tmp, 'e1.json'), os.path.join(tmp, 'r1.jsonl'))
    if r.returncode == 0:
        print('FALLA: no abortó con receptor cambiado')
        sys.exit(1)
    if 'x77_enfocada.dlg' not in r.stderr or 'identidad rota' not in r.stderr:
        print('FALLA: el aborto no nombra archivo y motivo:\n', r.stderr)
        sys.exit(1)
    print('OK 1: receptor cambiado aborta nombrando archivo y campo.')
    subprocess.run([sys.executable, os.path.join(RUTA, '09-fixture.py'), corpus], check=True)

    # 2. renombrado engañoso: no se atribuye por el nombre
    os.rename(os.path.join(corpus, 'x77_enfocada.dlg'),
              os.path.join(corpus, 'xt7_enfocada_copia.dlg'))
    e2, r2 = os.path.join(tmp, 'e2.json'), os.path.join(tmp, 'r2.jsonl')
    r = correr(corpus, mp, e2, r2)
    if r.returncode != 0:
        print('FALLA: el renombrado no debe abortar (hueco informado):\n', r.stderr)
        sys.exit(1)
    with open(e2, encoding='utf-8') as f:
        d = json.load(f)
    ren = [a for a in d['archivos'] if a['ruta'] == 'xt7_enfocada_copia.dlg']
    if not ren or ren[0]['estado'] != 'no_leido':
        print('FALLA: el renombrado no quedó como no_leido')
        sys.exit(1)
    if any(l['archivo'] == 'xt7_enfocada_copia.dlg' for l in d['ligandos']):
        print('FALLA: el renombrado fue atribuido por su nombre (P.D. 10)')
        sys.exit(1)
    x77 = next((l for l in d['ligandos'] if l['archivo'] == 'x77_enfocada.dlg'), None)
    xt7 = next((l for l in d['ligandos'] if l['archivo'] == 'xt7_enfocada.dlg'), None)
    if xt7 is None or xt7['nombre'] != 'XT7':
        print('FALLA: la atribución del resto cambió por el renombrado')
        sys.exit(1)
    print('OK 2: renombrado engañoso -> no_leido con motivo, sin atribución por nombre.')
    os.rename(os.path.join(corpus, 'xt7_enfocada_copia.dlg'),
              os.path.join(corpus, 'x77_enfocada.dlg'))

    # 3. hash roto en el manifest
    with open(mp, encoding='utf-8') as f:
        manifest = json.load(f)
    manifest['esperados']['x77_enfocada.dlg']['sha256'] = '0' * 64
    with open(mp, 'w', encoding='utf-8') as f:
        json.dump(manifest, f, indent=1)
    r = correr(corpus, mp, os.path.join(tmp, 'e3.json'), os.path.join(tmp, 'r3.jsonl'))
    if r.returncode == 0:
        print('FALLA: no abortó con hash roto')
        sys.exit(1)
    if 'x77_enfocada.dlg' not in r.stderr:
        print('FALLA: el aborto por hash no nombra el archivo:\n', r.stderr)
        sys.exit(1)
    print('OK 3: hash roto aborta nombrando el archivo.')


if __name__ == '__main__':
    main()
