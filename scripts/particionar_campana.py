"""particionar_campana.py — parte un campana.json en tajadas por BLANCO.

Para que sirve: los 1553 `.dlg` de la campania completa dan un JSON que no conviene
bajar entero para mirar un panel. El visor baja el indice --que es chico y no trae ni
un deltaG-- y despues solo la tajada del blanco que se este mirando.

**Por blanco y no por caja.** La condicion --enfocada contra nula-- es justo lo que cada
panel compara: el deltaG de la caja real contra el de su control. Partido por caja, el
ligando quedaria en una tajada y su control en otra, y dibujar un solo panel obligaria a
bajar las dos. Partido por blanco, el ligando viaja con su control.

**El horizonte no se achica al partir.** El `m_esperados` de la campania entera (1553)
va en el indice y en cada tajada. Una tajada que no baja se marca NO LEIDA y **no reduce
el denominador**: «N de 1553» sigue diciendo 1553 aunque falten tajadas. Si el
denominador se achicara con lo que se pudo bajar, un informe parcial se leeria como
completo, que es lo que la compuerta 5 existe para impedir.

**Identidad, no existencia.** Cada tajada va al indice con su sha256 y sus bytes. El
visor verifica el hash antes de usarla: una tajada que baja pero no es la que el indice
declara se marca no leida igual, diciendo que el hash no da.

**Que se puede publicar.** El indice, y solo el indice: lleva nombres de blanco, cuentas
y hashes, ningun numero de corrida. Las tajadas son resultados y no van al repositorio
publico (issue #5, 2026-12-30).

Uso:
    python3 particionar_campana.py <campana.json> <carpeta de salida> [--blancos blancos.json]

`--blancos` declara a mano el blanco de cada receptor: {"7lbr_plpro_cat_receptor": "7LBR"}.
Sin eso, el blanco se saca del prefijo del nombre del receptor, que es **metadato**, y el
indice lo declara como tal en `blanco_origen`.
"""
import hashlib
import io
import json
import os
import re
import sys

FORMATO = 'campana-particionada/1'


def norm(nombre):
    return re.sub(r'\.(pdbqt|pdb)$', '', os.path.basename(nombre or ''), flags=re.I).lower()


def blanco_de(receptor, declarados):
    """Devuelve (blanco, de donde salio).

    Lo correcto seria sacarlo del contenido del receptor --su codigo PDB esta adentro
    del archivo-- pero el campana.json no trae el receptor, solo su nombre. Asi que:
    si alguien lo declara, se usa lo declarado; si no, se saca del prefijo del nombre,
    y el indice dice que eso es metadato y no esta verificado.
    """
    d = declarados.get(norm(receptor))
    if d:
        return d, 'declarado a mano en el archivo --blancos'
    m = re.match(r'^([0-9][A-Za-z0-9]{3})(?:[_\-]|$)', os.path.basename(receptor or ''))
    if m:
        return m.group(1).upper(), ('prefijo del nombre del receptor (metadato, no '
                                    'verificado contra el contenido del pdbqt)')
    return ('SIN_BLANCO', 'el nombre del receptor no empieza con un codigo PDB: no se '
                          'inventa un blanco, la corrida queda en una tajada aparte')


def particionar(ruta_campana, carpeta, declarados=None):
    declarados = {norm(k): v for k, v in (declarados or {}).items()}
    d = json.load(io.open(ruta_campana, encoding='utf-8'))
    meta = dict(d.get('meta') or {})
    ligandos = d.get('ligandos') or []
    # El M de la campania entera. Si el archivo no lo trae, no se inventa: se dice que
    # no esta y el visor mostrara el horizonte sin denominador en vez de uno falso.
    m_esperados = meta.get('m_esperados')

    grupos, origenes = {}, {}
    for l in ligandos:
        b, origen = blanco_de(l.get('receptor'), declarados)
        grupos.setdefault(b, []).append(l)
        origenes[b] = origen

    os.makedirs(carpeta, exist_ok=True)
    entradas = []
    for b in sorted(grupos):
        corridas = grupos[b]
        archivo = 'tajada-%s.json' % b.lower()
        # Cada tajada lleva la meta entera, con el M de la campania intacto: abierta
        # sola tiene que seguir declarando su horizonte, no el de lo que trae.
        tajada = {'meta': dict(meta, blanco=b, n_en_esta_tajada=len(corridas)),
                  'archivos': [a for a in (d.get('archivos') or [])
                               if any(a.get('ruta') == l.get('archivo') for l in corridas)],
                  'ligandos': corridas}
        bruto = json.dumps(tajada, ensure_ascii=False).encode('utf-8')
        io.open(os.path.join(carpeta, archivo), 'wb').write(bruto)
        entradas.append({
            'blanco': b,
            'blanco_origen': origenes[b],
            'archivo': archivo,
            'sha256': hashlib.sha256(bruto).hexdigest(),
            'bytes': len(bruto),
            'n_corridas': len(corridas),
            'n_ligandos': len({l.get('nombre') for l in corridas}),
            'receptores': sorted({l.get('receptor') for l in corridas if l.get('receptor')}),
            'condiciones': sorted({l.get('condicion') for l in corridas if l.get('condicion')}),
        })

    indice = {
        'formato': FORMATO,
        'que_es': ('indice de una campania partida por blanco. Trae nombres, cuentas y el '
                   'sha256 de cada tajada; NO trae ningun numero de corrida. Este indice '
                   'se puede publicar; las tajadas no, son resultados.'),
        'meta': meta,
        'horizonte': {
            'm_esperados': m_esperados,
            'n_en_tajadas': sum(e['n_corridas'] for e in entradas),
            'nota': ('m_esperados es el total de la campania y NO se achica por partir el '
                     'archivo ni por que falte una tajada. Una tajada que no baja se marca '
                     'no leida y se nombra; el denominador no se toca.'),
        },
        'blancos': entradas,
    }
    io.open(os.path.join(carpeta, 'indice.json'), 'w', encoding='utf-8', newline='\n').write(
        json.dumps(indice, ensure_ascii=False, indent=1))
    return indice


def _opcion(nombre):
    i = sys.argv.index(nombre) if nombre in sys.argv else -1
    return sys.argv[i + 1] if i > -1 and i + 1 < len(sys.argv) else None


if __name__ == '__main__':
    posic = [a for a in sys.argv[1:] if not a.startswith('--')]
    saltar = {v for v in (_opcion('--blancos'),) if v}
    posic = [a for a in posic if a not in saltar]
    if len(posic) < 2:
        print(__doc__.strip().splitlines()[-4])
        sys.exit(2)
    decl = {}
    bj = _opcion('--blancos')
    if bj:
        decl = json.load(io.open(bj, encoding='utf-8'))
    ind = particionar(posic[0], posic[1], decl)
    print('%d blanco(s) | %d corridas repartidas | M de la campania: %s'
          % (len(ind['blancos']), ind['horizonte']['n_en_tajadas'],
             ind['horizonte']['m_esperados']))
    for e in ind['blancos']:
        print('  %-10s %5d corridas  %8d bytes  %s  (%s)'
              % (e['blanco'], e['n_corridas'], e['bytes'], e['sha256'][:16] + '…',
                 e['blanco_origen'][:40]))
