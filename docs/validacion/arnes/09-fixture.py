#!/usr/bin/env python3
"""09-fixture.py — genera un corpus .dlg mínimo y fiel al formato real (arnés, no dato publicado).

El formato copia el lector de beta/index.html y el caso de C7 (energías positivas
con signo '+'). Los números son de fixture: no se publican como resultado.
"""
import json
import os
import sys

C = 'C'


def atomo(serial, x, y, z):
    return (f'ATOM{serial:5d} {serial:>4d} {C:>3s} A   1    {x:8.3f}{y:8.3f}{z:8.3f}'
            f'{1.0:6.2f}{0.0:6.2f}          {C:>2s}')


def bloque(run, dg, x, y, z):
    lineas = [f'MODEL {run}', f'USER    Run = {run}',
              f'Estimated Free Energy of Binding = {dg} kcal/mol',
              atomo(1, x, y, z), atomo(2, x + 1.2, y, z), atomo(3, x, y + 1.2, z),
              'ENDMDL']
    return [f'DOCKED: {l}' for l in lineas]


def dlg(contenido, extra=''):
    cab = ['Receptor name: 7LBR_PLpro_cat_receptor',
           'Grid center (x, y, z): -3.437, 11.612, 33.014',
           'Grid size (x, y, z): 28.500, 28.500, 28.500',
           'Grid spacing: 0.375',
           'RMSD tolerance: 1.000',
           'Number of runs: 3']
    return '\n'.join(cab + [extra] + contenido) + '\n'


def tabla(runs):
    """RMSD TABLE: Rank | Sub | Run | dG | ClusterRMSD | ReferenceRMSD (columna 6)."""
    cab = ['RMSD TABLE', '_' * 60,
           'Rank | Sub- Rank | Run | Binding Energy | Cluster RMSD | Reference RMSD | Grep Pattern']
    filas = []
    for i, (run, dg, ref) in enumerate(runs, 1):
        filas.append(f'   {i}      {i}     {run}      {dg:+.2f}         0.00            {ref:.2f}           -')
    return '\n'.join(cab + filas)


def corpus(dir_salida):
    os.makedirs(dir_salida, exist_ok=True)
    # a.dlg: 3 corridas, pose 1 y 2 en el mismo cluster (a 1.2 A < 1.0? NO: 1.2 > 1.0)
    # para que agrupen: desplazar 0.5 A -> mismo cluster; la 3a corrida lejos -> cluster 2
    c1 = bloque(1, -8.23, 0.0, 0.0, 0.0)
    c2 = bloque(2, -8.10, 0.5, 0.0, 0.0)     # a 0.5 A de la 1 -> mismo cluster
    c3 = bloque(3, +0.42, 9.0, 0.0, 0.0)     # energia POSITIVA (caso C7) y lejos -> cluster 2
    contenido = c1 + c2 + c3
    # redocking: referencia cristalografica (XRAY) y columna Reference RMSD
    xray = ('XRAY-LIGAND-PDBQT: REMARK   Name = XT7\n'
            'XRAY-LIGAND-PDBQT: ATOM      1  C   XT7 A   1       1.000   1.000   1.000  1.00  0.00      C\n')
    with open(os.path.join(dir_salida, 'a.dlg'), 'w', encoding='utf-8') as f:
        f.write(dlg(contenido, extra=xray) + tabla([(1, -8.23, 0.85), (2, -8.10, 0.90), (3, +0.42, 7.31)]))

    # b.dlg: el mismo contenido pero con receptor CAMBIADO (para la prueba de identidad)
    b = dlg(contenido).replace('7LBR_PLpro_cat_receptor', '6W63_3CLpro_receptor')
    with open(os.path.join(dir_salida, 'b.dlg'), 'w', encoding='utf-8') as f:
        f.write(b)

    manifest = {'clave_por': 'ruta_relativa',
                'esperados': {'a.dlg': {'receptor': '7LBR_PLpro_cat_receptor',
                                        'ligando': 'XT7',
                                        'centro': [-3.437, 11.612, 33.014],
                                        'n_corridas': 3},
                              'b.dlg': {'receptor': '6W63_3CLpro_receptor',
                                        'ligando': 'X77',
                                        'centro': [-3.437, 11.612, 33.014],
                                        'n_corridas': 3}}}
    with open(os.path.join(dir_salida, 'manifest-c9.json'), 'w', encoding='utf-8') as f:
        json.dump(manifest, f, indent=1)
    print(f'corpus en {dir_salida}')


if __name__ == '__main__':
    corpus(sys.argv[1] if len(sys.argv) > 1 else '/tmp/corpus-c9')
