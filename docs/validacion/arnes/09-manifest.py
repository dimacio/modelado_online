#!/usr/bin/env python3
"""09-manifest.py — construye el manifest-c9-real.json para la campaña de neocortex.

La compuerta 8 exige receptor/centro/n_corridas por archivo: esos valores NO se
escriben a mano — se leen del contenido de cada .dlg (mismo parser que el
exportador). Lo único que se provee a mano es la tabla de etiquetas:
<ruta_relativa>, <ligando>, <condicion>, <receptor_archivo>  (CSV).

Uso:
  python3 09-manifest.py --carpeta <resultados> --etiquetas <etiquetas.csv> --salida manifest.json

La condición y el ligando vienen de las etiquetas (la campaña los conoce por su
estructura de corrida); receptor, centro y n_corridas salen del .dlg; el sha256
se calcula acá. Si un .dlg no declara receptor o n_corridas, este script ABORTA
nombrando el archivo (no se puede armar un manifest con huecos).
"""
import argparse
import csv
import hashlib
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))


def leer_dlg_meta(txt):
    def campo(re_):
        m = re_.search(txt)
        return m if m else None
    receptor = campo(re.compile(r'^Receptor name:\s*(\S+)', re.M))
    nrun = campo(re.compile(r'^Number of runs:\s*(\d+)', re.M))
    centro = campo(re.compile(r'^Grid center \(x, y, z\):\s*(-?[\d.]+), (-?[\d.]+), (-?[\d.]+)', re.M))
    return (receptor.group(1) if receptor else None,
            int(nrun.group(1)) if nrun else None,
            [float(centro.group(i)) for i in (1, 2, 3)] if centro else None)


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--carpeta', required=True)
    p.add_argument('--etiquetas', required=True)
    p.add_argument('--salida', required=True)
    p.add_argument('--esperado-total', type=int, default=0,
                   help='total de archivos de la campaña (1553): el horizonte del visor '
                        'mostrará "N de esperado_total", no "N de lo visto"')
    args = p.parse_args()

    etiquetas = {}
    with open(args.etiquetas, encoding='utf-8') as f:
        for fila in csv.DictReader(f):
            etiquetas[fila['ruta_relativa']] = fila

    esperados = {}
    for ruta_rel, eti in sorted(etiquetas.items()):
        ruta = os.path.join(args.carpeta, ruta_rel.replace('/', os.sep))
        if not os.path.exists(ruta):
            print(f'ABORTA: {ruta_rel} no existe en la carpeta')
            sys.exit(1)
        with open(ruta, 'rb') as f:
            sha = hashlib.sha256(f.read()).hexdigest()
        with open(ruta, encoding='utf-8', errors='replace') as f:
            txt = f.read()
        receptor, nrun, centro = leer_dlg_meta(txt)
        if receptor is None or nrun is None:
            print(f'ABORTA: {ruta_rel} no declara receptor o corridas; no se puede '
                  f'verificar su identidad (P.D. 8)')
            sys.exit(1)
        esperados[ruta_rel] = {
            'receptor': receptor, 'ligando': eti['ligando'],
            'condicion': eti['condicion'], 'receptor_archivo': eti['receptor_archivo'],
            'n_corridas': nrun, 'centro': centro, 'sha256': sha,
        }
    with open(args.salida, 'w', encoding='utf-8') as f:
        json.dump({'clave_por': 'ruta_relativa', 'esperados': esperados,
                   'esperado_total': args.esperado_total or len(esperados)}, f, indent=1)
    print(f'manifest con {len(esperados)} entradas -> {args.salida} '
          f'(receptor/centro/n_corridas leídos del contenido, no de los nombres; '
          f'esperado_total={args.esperado_total or len(esperados)})')


if __name__ == '__main__':
    main()
