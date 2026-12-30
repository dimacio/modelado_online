#!/usr/bin/env python3
"""09-manifest.py — construye el manifest-c9.json para la campaña.

Dos modos:

  --etiquetas etiquetas.csv    tabla manual: ruta_relativa, ligando, condicion,
                               receptor_archivo. El resto (receptor, centro,
                               n_corridas, sha256) se lee del CONTENIDO del .dlg.

  --registro registro.csv      REGISTRO DE LANZAMIENTO: la condición de cada corrida
                               sale del registro, no del nombre del archivo. Columnas:
                               ligando, receptor, condicion, centro_x, centro_y,
                               centro_z, receptor_archivo. El apareo es por CONTENIDO:
                               el ligando declarado adentro y el grid center declarado
                               adentro (tolerancia 0,011 Å). La caja nula se deriva de la
                               GEOMETRÍA: --centroides {receptor: [cx,cy,cz]} define el
                               centroide de cada proteína, y un .dlg cuyo centro es
                               2×centroide − centro_activo del registro se atribuye a la
                               condición "nula" aunque el nombre diga otra cosa. Un .dlg
                               que no matchea ningún lanzamiento ABORTA nombrándolo.

En ambos modos: receptor, centro y n_corridas salen del .dlg; el sha256 se calcula;
--esperado-total fija el total de la campaña para el horizonte (1553).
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
    ligando = campo(re.compile(r'^Ligand file:\s*(\S+)', re.M))
    nrun = campo(re.compile(r'^Number of runs:\s*(\d+)', re.M))
    centro = campo(re.compile(r'^Grid center \(x, y, z\):\s*(-?[\d.]+), (-?[\d.]+), (-?[\d.]+)', re.M))
    return (receptor.group(1) if receptor else None,
            os.path.basename(ligando.group(1)) if ligando else None,
            int(nrun.group(1)) if nrun else None,
            [float(centro.group(i)) for i in (1, 2, 3)] if centro else None)


def norm(nombre):
    return re.sub(r'\.(pdbqt|pdb)$', '', os.path.basename(nombre or ''), flags=re.I).lower()


def leer_registro(ruta):
    filas = []
    with open(ruta, encoding='utf-8') as f:
        for fila in csv.DictReader(f):
            filas.append({
                'ligando': fila['ligando'].strip(),
                'receptor': fila['receptor'].strip(),
                'condicion': fila['condicion'].strip(),
                'centro': [float(fila[f'centro_{e}']) for e in 'xyz'],
                'receptor_archivo': fila['receptor_archivo'].strip(),
            })
    return filas


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--carpeta', required=True)
    p.add_argument('--etiquetas')
    p.add_argument('--registro')
    p.add_argument('--centroides', help='json {receptor: [cx,cy,cz]} para derivar la caja nula')
    p.add_argument('--salida', required=True)
    p.add_argument('--esperado-total', type=int, default=0)
    args = p.parse_args()
    if not args.etiquetas and not args.registro:
        print('ABORTA: se necesita --etiquetas o --registro')
        sys.exit(1)

    registro = leer_registro(args.registro) if args.registro else None
    centroides = {}
    if args.centroides:
        with open(args.centroides, encoding='utf-8') as f:
            centroides = {k: [float(x) for x in v] for k, v in json.load(f).items()}

    esperados = {}
    dlg = sorted(f for f in os.listdir(args.carpeta) if f.endswith('.dlg'))
    for nombre in dlg:
        ruta = os.path.join(args.carpeta, nombre)
        with open(ruta, 'rb') as f:
            sha = hashlib.sha256(f.read()).hexdigest()
        with open(ruta, encoding='utf-8', errors='replace') as f:
            txt = f.read()
        receptor, ligando, nrun, centro = leer_dlg_meta(txt)
        if receptor is None or nrun is None:
            print(f'ABORTA: {nombre} no declara receptor o corridas; identidad no verificable (P.D. 8)')
            sys.exit(1)
        if registro:
            # apareo por CONTENIDO: ligando declarado + centro declarado; la nula, por geometría
            candidato = None
            for r in registro:
                if norm(r['ligando']) == norm(ligando) and norm(r['receptor']) == norm(receptor) \
                        and all(abs(a - b) <= 0.011 for a, b in zip(centro or [], r['centro'])):
                    candidato = r
                    break
            if candidato is None and centro is not None:
                # caja nula por GEOMETRÍA: el centro espejado 2×centroide − centro_activo.
                # El nombre del receptor del .dlg nulo (suele ser *_null) NO participa:
                # decide la geometría, no el metadato.
                for r in registro:
                    if norm(r['ligando']) != norm(ligando):
                        continue
                    cid = centroides.get(norm(r['receptor']))
                    if not cid:
                        continue
                    reflejo = [2 * cid[i] - r['centro'][i] for i in range(3)]
                    if all(abs(a - b) <= 0.011 for a, b in zip(centro, reflejo)):
                        candidato = dict(r)
                        candidato['condicion'] = 'nula'
                        break
            if candidato is None:
                print(f'ABORTA: {nombre} (ligando "{ligando}", centro {centro}) no matchea ningún '
                      f'lanzamiento del registro ni la nula derivada — no se inventa la condición')
                sys.exit(1)
            esperados[nombre] = {
                'receptor': receptor, 'ligando': candidato['ligando'],
                'condicion': candidato['condicion'],
                'receptor_archivo': candidato['receptor_archivo'],
                'n_corridas': nrun, 'centro': centro, 'sha256': sha,
            }
        else:
            with open(args.etiquetas, encoding='utf-8') as f:
                etiquetas = {fila['ruta_relativa']: fila for fila in csv.DictReader(f)}
            eti = etiquetas.get(nombre)
            if eti is None:
                print(f'ABORTA: {nombre} no está en las etiquetas')
                sys.exit(1)
            esperados[nombre] = {
                'receptor': receptor, 'ligando': eti['ligando'],
                'condicion': eti['condicion'], 'receptor_archivo': eti['receptor_archivo'],
                'n_corridas': nrun, 'centro': centro, 'sha256': sha,
            }
    with open(args.salida, 'w', encoding='utf-8') as f:
        json.dump({'clave_por': 'ruta_relativa', 'esperados': esperados,
                   'esperado_total': args.esperado_total or len(esperados)}, f, indent=1)
    print(f'manifest con {len(esperados)} entradas -> {args.salida} '
          f'(apareo por contenido{" y nula derivada por geometría" if registro else ""}; '
          f'esperado_total={args.esperado_total or len(esperados)})')


if __name__ == '__main__':
    main()

