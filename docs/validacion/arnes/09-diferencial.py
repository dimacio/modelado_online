#!/usr/bin/env python3
"""09-diferencial.py — C9.2 (parcial): compara los clusters/elegido/RMSD del
exportador Python contra el algoritmo JS de la app (c9-clusters-runner.mjs).

Flujo (dos mitades, porque acá WSL no ejecuta binarios de Windows):
  1. (WSL)  09-fixture.py + 09-exportador.py  -> estado.json
  2. (node) c9-clusters-runner.mjs <corpus>   -> js.json
  3. (WSL)  09-diferencial.py <estado.json> <js.json>   [este archivo]
No reemplaza a C9.2 real; es la verificación previa de no divergencia.
"""
import json
import sys


def main():
    estado, js_ruta = sys.argv[1], sys.argv[2]
    with open(estado, encoding='utf-8') as f:
        datos = json.load(f)
    with open(js_ruta, encoding='utf-8') as f:
        js = json.load(f)
    fallos = 0
    for lig in datos['ligandos']:
        j = js.get(lig['archivo'])
        if j is None:
            print(f'FALLA: {lig["archivo"]} falta del lado JS')
            fallos += 1
            continue
        c_py = [{'rank': c['rank'], 'n': c['n'], 'mejor': round(c['mejor_dg'], 6),
                 'media': round(c['media_dg'], 6)} for c in lig['clusters']]
        c_js = [{'rank': c['rank'], 'n': c['n'], 'mejor': round(c['mejor'], 6),
                 'media': round(c['media'], 6)} for c in j['clusters']]
        if c_py != c_js:
            print(f'FALLA: clusters divergen en {lig["archivo"]}:\n  py={c_py}\n  js={c_js}')
            fallos += 1
            continue
        if (lig['elegido'] or {}).get('rank') != (j['elegido'] or {}).get('rank'):
            print(f'FALLA: elegido diverge en {lig["archivo"]}')
            fallos += 1
        rmsd_py = [v['numero'] for v in lig['valores'] if v['nombre'] == 'rmsd_referencia_corrida']
        rmsd_js = [x for x in j['rmsd'] if x is not None]
        if sorted(round(x, 6) for x in rmsd_py) != sorted(round(x, 6) for x in rmsd_js):
            print(f'FALLA: RMSD de referencia diverge en {lig["archivo"]}: py={rmsd_py} js={rmsd_js}')
            fallos += 1
    if fallos:
        print(f'DIFERENCIAL FALLA: {fallos} divergencias')
        sys.exit(1)
    print(f'DIFERENCIAL OK: {len(datos["ligandos"])} archivos, clusters/elegido/RMSD idénticos '
          f'entre el port Python y el algoritmo JS de la app.')


if __name__ == '__main__':
    main()
