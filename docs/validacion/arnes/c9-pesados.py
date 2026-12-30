#!/usr/bin/env python3
"""c9-pesados.py — el conteo de átomos pesados, cotejado contra el .dlg.

Para qué: el panel «¿Cuánto del orden es tamaño?» necesita `n_pesados` por ligando, y el
`campana.json` derivado de `ranking.csv` no lo trae. El conteo se saca de la biblioteca de
pdbqt de la quimioteca (`quimioteca95_pdbqt_cm5.tar.gz`), que es contenido, no etiqueta.

Pero el empalme entre ese conteo y la corrida es **por nombre de ligando**, que es
metadato, y la compuerta 10 dice que se valida el contenido. Así que el conteo del pdbqt
se cotEJA contra el que se saca, por separado, de la pose del `.dlg` de esa misma corrida:
dos caminos independientes al mismo número. Si no coinciden, **se informan los dos y se
nombra el ligando** — no se elige uno ni se promedia (Review Focus 5 del plan).

Tres veredictos, como el resto de los arneses con insumos:
    0  ACEPTA          — se cotejó y coincide
    1  RECHAZA         — hay desacuerdo, o falta algo que debería estar
    2  NO VERIFICABLE  — no se pasó la carpeta de insumos. No se verificó nada.

Uso:
    python3 c9-pesados.py --insumos "<carpeta privada>" [--salida conteos.json]

Los insumos viven del lado privado (el Drive del proyecto, en quimioteca/md_colab):
`quimioteca95_pdbqt_cm5.tar.gz` y la carpeta `ciega_7lbr_dlg/` con los `.dlg`. No están en
este repositorio: son resultados sin publicar y el repositorio es público (issue #5).
"""
import io
import json
import os
import re
import sys
import tarfile

TARBALL = 'quimioteca95_pdbqt_cm5.tar.gz'
CARPETA_DLG = 'ciega_7lbr_dlg'
NO_PESADOS = ('H', 'HD', 'HS')

fallos = 0
problemas = []


def ok(nombre, cond, detalle=''):
    global fallos
    print(('OK    ' if cond else 'FALLA ') + nombre + ('' if cond else ' — ' + str(detalle)[:300]))
    if not cond:
        fallos += 1
        problemas.append(nombre + ': ' + str(detalle)[:300])


def tipo_de_linea(l):
    """Tipo de átomo de AutoDock: última columna de la línea ATOM/HETATM."""
    campos = l.split()
    return campos[-1].strip().upper() if campos else ''


def pesados_pdbqt(texto):
    n = 0
    for l in texto.splitlines():
        if l.startswith(('ATOM', 'HETATM')) and tipo_de_linea(l) not in NO_PESADOS:
            n += 1
    return n


def pesados_dlg(texto):
    """Cuenta los pesados de la PRIMERA pose del .dlg, de sus líneas DOCKED:.

    Camino independiente del pdbqt de la biblioteca: acá se cuenta lo que la corrida
    realmente dockeó, no lo que dice el archivo de entrada que había.
    """
    n = 0
    visto_modelo = False
    for l in texto.splitlines():
        if not l.startswith('DOCKED:'):
            continue
        cuerpo = l[len('DOCKED:'):].strip()
        if cuerpo.startswith('MODEL'):
            if visto_modelo:
                break          # sólo la primera pose
            visto_modelo = True
            continue
        if cuerpo.startswith(('ATOM', 'HETATM')) and tipo_de_linea(cuerpo) not in NO_PESADOS:
            n += 1
    return n


def ligando_del_dlg(texto):
    m = re.search(r'^Ligand file:\s*(\S+)', texto, re.M)
    if not m:
        return None
    return re.sub(r'\.(pdbqt|pdb)$', '', os.path.basename(m.group(1)), flags=re.I).lower()


def main():
    i = sys.argv.index('--insumos') if '--insumos' in sys.argv else -1
    base = sys.argv[i + 1] if i > -1 and i + 1 < len(sys.argv) else os.environ.get('C9_INSUMOS')
    if not base or not os.path.isdir(base):
        print('NO VERIFICABLE ACÁ: este cotejo necesita la biblioteca de pdbqt y los .dlg,')
        print('  que viven del lado privado (quimioteca/md_colab). Pasale --insumos <carpeta>.')
        print('  Lo que haría falta:')
        print('    · ' + TARBALL + '  (95 pdbqt de la quimioteca, cargas CM5)')
        print('    · ' + CARPETA_DLG + '/  (los .dlg de la caja ciega de 7LBR)')
        print('  No se cotejó ningún conteo. Esto NO es un ACEPTA.')
        sys.exit(2)

    tar = os.path.join(base, TARBALL)
    carp = os.path.join(base, CARPETA_DLG)
    ok('está la biblioteca de pdbqt', os.path.exists(tar), tar)
    ok('está la carpeta de .dlg', os.path.isdir(carp), carp)
    if fallos:
        print('PESADOS RECHAZA: faltan insumos que deberían estar.')
        sys.exit(1)

    # ── camino A: la biblioteca de pdbqt (contenido del archivo de entrada) ──
    de_pdbqt = {}
    with tarfile.open(tar) as t:
        for m in t.getmembers():
            if not m.name.lower().endswith('.pdbqt'):
                continue
            nombre = re.sub(r'\.pdbqt$', '', os.path.basename(m.name), flags=re.I).lower()
            de_pdbqt[nombre] = pesados_pdbqt(t.extractfile(m).read().decode('utf-8', 'replace'))
    ok('la biblioteca trae 95 pdbqt', len(de_pdbqt) == 95, len(de_pdbqt))
    ok('ningún pdbqt dio cero pesados',
       all(v > 0 for v in de_pdbqt.values()),
       [k for k, v in de_pdbqt.items() if not v])

    # ── camino B: la pose del .dlg (contenido de la corrida) ──
    de_dlg, sin_ligando = {}, []
    for f in sorted(os.listdir(carp)):
        if not f.lower().endswith('.dlg'):
            continue
        txt = io.open(os.path.join(carp, f), encoding='utf-8', errors='replace').read()
        lig = ligando_del_dlg(txt)
        if lig is None:
            sin_ligando.append(f)
            continue
        de_dlg.setdefault(lig, {})[f] = pesados_dlg(txt)
    ok('todos los .dlg declaran su ligando adentro', not sin_ligando, sin_ligando)
    ok('se leyó al menos un .dlg', bool(de_dlg), len(de_dlg))

    # ── el cotejo ──
    comunes = sorted(set(de_pdbqt) & set(de_dlg))
    solo_dlg = sorted(set(de_dlg) - set(de_pdbqt))
    print('\n── cotejo (horizonte: %d ligandos en común de %d en la biblioteca y %d en los .dlg) ──'
          % (len(comunes), len(de_pdbqt), len(de_dlg)))
    desacuerdos = []
    for lig in comunes:
        a = de_pdbqt[lig]
        for archivo, b in sorted(de_dlg[lig].items()):
            marca = 'coincide' if a == b else 'DESACUERDO'
            print('  %-22s pdbqt %3d · dlg %3d  (%s)  [%s]' % (lig, a, b, marca, archivo))
            if a != b:
                desacuerdos.append((lig, a, b, archivo))
    ok('el conteo del pdbqt y el de la pose del .dlg coinciden en todos los comunes',
       not desacuerdos,
       '; '.join('%s: pdbqt %d vs dlg %d (%s)' % d for d in desacuerdos))

    if solo_dlg:
        print('\n  Ligandos con .dlg pero sin pdbqt en la biblioteca (se nombran, no se '
              'estiman): ' + ', '.join(solo_dlg))

    salida = None
    if '--salida' in sys.argv:
        j = sys.argv.index('--salida')
        salida = sys.argv[j + 1] if j + 1 < len(sys.argv) else None
    if salida:
        # Lo que se puede publicar: los CONTEOS, que son un entero por ligando, no las
        # corridas. Con su horizonte y el cotejo que los respalda.
        json.dump({
            'que_es': 'átomos pesados por ligando de la quimioteca, contados del pdbqt',
            'expresion': 'líneas ATOM/HETATM del pdbqt cuyo tipo de AutoDock no es H/HD/HS',
            'origen': TARBALL + ' (lado privado); cotejado contra la primera pose de los '
                      '.dlg de ' + CARPETA_DLG + '/',
            'empalme_con_la_corrida': 'por NOMBRE de ligando, que es metadato; el cotejo '
                                      'contra el .dlg es lo que lo respalda',
            'horizonte': {'en_la_biblioteca': len(de_pdbqt), 'con_dlg_para_cotejar':
                          len(comunes), 'cotejados_sin_desacuerdo': len(comunes) - len(desacuerdos)},
            'desacuerdos': [{'ligando': d[0], 'pdbqt': d[1], 'dlg': d[2], 'archivo': d[3]}
                            for d in desacuerdos],
            'n_pesados': de_pdbqt,
        }, io.open(salida, 'w', encoding='utf-8'), ensure_ascii=False, indent=1, sort_keys=True)
        print('\nconteos -> ' + salida)

    print('\n' + ('PESADOS RECHAZA (%d)' % fallos if fallos
                  else 'PESADOS ACEPTA: %d de %d ligandos cotejados contra su .dlg, sin un '
                       'solo desacuerdo.' % (len(comunes), len(de_pdbqt))))
    sys.exit(1 if fallos else 0)


if __name__ == '__main__':
    main()
