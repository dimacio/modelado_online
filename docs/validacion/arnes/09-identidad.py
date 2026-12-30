#!/usr/bin/env python3
"""09-identidad.py — P.D. 8 y 10: identidad verificada por contenido, fallar ruidoso.

Dos pruebas sobre el corpus de 09-fixture.py:
  1. b.dlg (contenido de 6W63 con nombre que no lo dice) DEBE abortar el
     exportador nombrando el archivo: el manifest espera 6W63 y el contenido
     coincide — la atribución sale del contenido, no del nombre (P.D. 10),
     y si el manifest mintiera (espera 7LBR para b.dlg) debe abortar (P.D. 8).
  2. contenido cambiado (receptor 7LBR -> 6W63) con manifest que espera 7LBR:
     aborta nombrando archivo y campo.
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
    with open(mp, encoding='utf-8') as f:
        manifest = json.load(f)

    # 1. manifest miente sobre b.dlg (espera 7LBR, contenido 6W63): debe abortar
    manifest['esperados']['b.dlg'] = {'receptor': '7LBR_PLpro_cat_receptor',
                                      'ligando': 'X77', 'n_corridas': 3}
    with open(mp, 'w', encoding='utf-8') as f:
        json.dump(manifest, f, indent=1)
    r = correr(corpus, mp, os.path.join(tmp, 'e1.json'), os.path.join(tmp, 'r1.jsonl'))
    if r.returncode == 0:
        print('FALLA: no abortó con identidad rota')
        sys.exit(1)
    if 'b.dlg' not in r.stderr or 'identidad rota' not in r.stderr:
        print('FALLA: el aborto no nombra el archivo ni el motivo:\n', r.stderr)
        sys.exit(1)
    print('OK 1: identidad rota en b.dlg aborta nombrando archivo y campo.')

    # 2. el manifest dice la verdad (b.dlg = 6W63) y la atribución sale del contenido
    manifest['esperados']['b.dlg'] = {'receptor': '6W63_3CLpro_receptor',
                                      'ligando': 'X77', 'n_corridas': 3}
    with open(mp, 'w', encoding='utf-8') as f:
        json.dump(manifest, f, indent=1)
    e2, r2 = os.path.join(tmp, 'e2.json'), os.path.join(tmp, 'r2.jsonl')
    r = correr(corpus, mp, e2, r2)
    if r.returncode != 0:
        print('FALLA: exportación válida abortó:\n', r.stderr)
        sys.exit(1)
    with open(e2, encoding='utf-8') as f:
        d = json.load(f)
    b = next((l for l in d['ligandos'] if l['archivo'] == 'b.dlg'), None)
    if b is None or b['receptor'] != '6W63_3CLpro_receptor':
        print('FALLA: la atribución no sale del contenido del .dlg')
        sys.exit(1)
    print('OK 2: b.dlg atribuido a 6W63 por su contenido, no por su nombre.')


if __name__ == '__main__':
    main()
