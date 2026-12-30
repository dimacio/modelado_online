#!/usr/bin/env python3
"""09-schema.py — compuertas del esquema sobre un campaña.json (P.D. 2, 3, 5, 6, 9).

Uso: python3 09-schema.py <campaña.json> <umbrales-c9.json>
Sale con 1 y mensaje si cualquier compuerta falla.
"""
import json
import math
import sys


def fallar(msg):
    print(f'SCHEMA FALLA: {msg}')
    sys.exit(1)


def main():
    if len(sys.argv) < 3:
        print('uso: python3 09-schema.py <campaña.json> <umbrales-c9.json>')
        sys.exit(2)
    estado, umbrales_ruta = sys.argv[1], sys.argv[2]
    with open(estado, encoding='utf-8') as f:
        d = json.load(f)
    with open(umbrales_ruta, encoding='utf-8') as f:
        umbrales = json.load(f)

    meta = d.get('meta') or {}
    # P.D. 3: sin sellar no se publica
    for campo in ('commit_exportador', 'visor_commit'):
        if not isinstance(meta.get(campo), str) or not meta[campo]:
            fallar(f'meta.{campo} vacío o null: el JSON no está sellado '
                   '(solo scripts/sellar.sh escribe esos campos)')
    # P.D. 9: umbrales de única fuente
    copia = meta.get('umbrales') or {}
    for k in ('poblacion_min', 'cluster_rmsd'):
        if copia.get(k) != umbrales.get(k):
            fallar(f'meta.umbrales.{k} = {copia.get(k)} no coincide con '
                   f'umbrales-c9.json ({umbrales.get(k)})')
    # P.D. 5: horizonte presente y consistente (m_esperados = total de la CAMPAÑA,
    # no lo visto: si el JSON trae 100 archivos y la campaña tiene 1553, dice 100 de 1553)
    n_leidos = meta.get('n_leidos')
    m_esp = meta.get('m_esperados')
    archivos = d.get('archivos') or []
    no_leidos = [a for a in archivos if a.get('estado') == 'no_leido']
    if n_leidos is None or m_esp is None or n_leidos + len(no_leidos) != len(archivos):
        fallar(f'horizonte inconsistente: n_leidos={n_leidos}, no_leidos={len(no_leidos)}, '
               f'archivos={len(archivos)}')
    if m_esp < len(archivos):
        fallar(f'm_esperados={m_esp} menor que los {len(archivos)} archivos del JSON: '
               f'el total esperado no puede ser menor que lo visto')
    leidos = {a['ruta'] for a in archivos if a.get('estado') == 'leido'}
    # P.D. 2 y 6: todo número con expresión y origen; nada de NaN; nada desde no-leídos
    for lig in d.get('ligandos') or []:
        for v in lig.get('valores') or []:
            if not v.get('nombre'):
                fallar(f'{lig.get("archivo")}: valor sin nombre')
            if not (v.get('expresion') or '').strip():
                fallar(f'{lig.get("archivo")}: "{v.get("nombre")}" sin expresión (P.D. 2)')
            origen = v.get('origen') or {}
            if not (origen.get('archivo') or '').strip():
                fallar(f'{lig.get("archivo")}: "{v.get("nombre")}" sin origen (P.D. 2)')
            if origen['archivo'] not in leidos:
                fallar(f'{lig.get("archivo")}: "{v.get("nombre")}" sale de '
                       f'{origen["archivo"]}, que no está leído (P.D. 6)')
            num = v.get('numero')
            if num is None or (isinstance(num, float) and (math.isnan(num) or math.isinf(num))):
                fallar(f'{lig.get("archivo")}: "{v.get("nombre")}" con numero {num} '
                       '(el relleno está prohibido, P.D. 6)')
    print(f'SCHEMA OK: {m_esp} archivos ({n_leidos} leídos, {len(no_leidos)} no leídos), '
          f'{len(d.get("ligandos") or [])} ligandos, sellado con {meta["commit_exportador"][:7]}')


if __name__ == '__main__':
    main()
