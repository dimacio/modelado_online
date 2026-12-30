#!/usr/bin/env python3
"""09-fixture.py — corpus .dlg mínimo y fiel al formato real (arnés, no dato publicado).

Cuatro archivos: dos ligandos x dos condiciones (enfocada y nula), más un
receptor PDBQT de desarrollo con los residuos del surco BL2 cerca de las
poses. Los números son de fixture: no se publican como resultado.
"""
import json
import os
import sys

C = 'C'


def atomo(serial, nombre, res, num, x, y, z, tipo):
    return (f'ATOM{serial:5d} {nombre:>4s} {res:>3s} A{num:4d}    {x:8.3f}{y:8.3f}{z:8.3f}'
            f'{1.0:6.2f}{0.0:6.2f}          {tipo:>2s}')


def bloque(run, dg, x, y, z, extra=False):
    lineas = [f'MODEL {run}', f'USER    Run = {run}',
              f'Estimated Free Energy of Binding = {dg} kcal/mol',
              atomo(1, 'C1', 'LIG', 1, x, y, z, C),
              atomo(2, 'C2', 'LIG', 1, x + 1.2, y, z, C),
              atomo(3, 'C3', 'LIG', 1, x, y + 1.2, z, C),
              atomo(4, 'O4', 'LIG', 1, x + 0.8, y + 3.45, z, 'OA')]
    if extra:
        lineas.append(atomo(5, 'C5', 'LIG', 1, x + 2.4, y, z, C))   # X77 tiene un átomo más
    lineas.append('ENDMDL')
    return [f'DOCKED: {l}' for l in lineas]


def dlg(receptor, centro, contenido, extra=''):
    cab = [f'Receptor name: {receptor}',
           f'Grid center (x, y, z): {centro[0]}, {centro[1]}, {centro[2]}',
           'Grid size (x, y, z): 28.500, 28.500, 28.500',
           'Grid spacing: 0.375', 'RMSD tolerance: 1.000', 'Number of runs: 3']
    return '\n'.join(cab + [extra] + contenido) + '\n'


def tabla(runs):
    cab = ['RMSD TABLE', '_' * 60,
           'Rank | Sub- Rank | Run | Binding Energy | Cluster RMSD | Reference RMSD | Grep Pattern']
    filas = []
    for i, (run, dg, ref) in enumerate(runs, 1):
        filas.append(f'   {i}      {i}     {run}      {dg:+.2f}         0.00            {ref:.2f}           -')
    return '\n'.join(cab + filas)


def receptor_dev():
    lineas = []
    s = 1
    for nombre, x, y, z, tipo in (
            ('OD1', 2.0, 0.2, 0.0, 'OA'), ('OD2', 2.2, -0.6, 0.0, 'OA')):
        lineas.append(atomo(s, nombre, 'ASP', 164, x, y, z, tipo)); s += 1
    for nombre, x, y, z, tipo in (('N', 0.8, 2.4, 0.0, 'N'), ('H', 0.8, 2.6, 0.0, 'HD')):
        lineas.append(atomo(s, nombre, 'GLN', 269, x, y, z, tipo)); s += 1
    for nombre, x, y, z in (('CD1', 1.6, 2.0, 0.0), ('CE1', 2.2, 2.0, 0.0),
                            ('CZ', 2.2, 2.6, 0.0), ('CE2', 1.6, 2.6, 0.0), ('CG', 1.0, 2.0, 0.0)):
        lineas.append(atomo(s, nombre, 'TYR', 268, x, y, z, 'A')); s += 1
    for nombre, x, y, z in (('CG', 0.2, 3.2, 0.0), ('CD', 0.6, 3.6, 0.0)):
        lineas.append(atomo(s, nombre, 'PRO', 248, x, y, z, 'C')); s += 1
    return '\n'.join(lineas) + '\nEND\n'


def corpus(dir_salida):
    os.makedirs(dir_salida, exist_ok=True)
    for viejo in os.listdir(dir_salida):
        if viejo.endswith('.dlg') or viejo.endswith('.pdbqt') or viejo == 'manifest-c9.json':
            os.remove(os.path.join(dir_salida, viejo))
    centro_enf = (-3.437, 11.612, 33.014)
    centro_nula = (3.437, -11.612, -33.014)

    def escribir(nombre, receptor, centro, ligand_atoms, runs):
        contenido = []
        for i, (run, dg, base) in enumerate(runs):
            contenido += bloque(run, dg, *base)
        extra = ('XRAY-LIGAND-PDBQT: REMARK   Name = XT7\n'
                 'XRAY-LIGAND-PDBQT: ATOM      1  C   XT7 A   1       1.000   1.000   1.000  1.00  0.00      C\n')
        with open(os.path.join(dir_salida, nombre), 'w', encoding='utf-8') as f:
            f.write(dlg(receptor, centro, contenido, extra=extra)
                    + tabla([(r[0], r[1], 0.85 + i * 0.05) for i, r in enumerate(runs)]))

    # XT7 enfocada: cluster 1 (n=2, dG -8.23), cluster 2 (n=1, dG +0.42)
    escribir('xt7_enfocada.dlg', '7LBR_PLpro_cat_receptor', centro_enf, None,
             [(1, -8.23, (0.0, 0.0, 0.0)), (2, -8.10, (0.5, 0.0, 0.0)), (3, +0.42, (9.0, 0.0, 0.0))])
    # XT7 nula: misma molécula, caja espejada (sin contactos con el receptor dev)
    escribir('xt7_nula.dlg', '7LBR_PLpro_nula_receptor', centro_nula, None,
             [(1, -5.90, (20.0, 20.0, 20.0)), (2, -5.80, (20.5, 20.0, 20.0)), (3, -5.70, (29.0, 20.0, 20.0))])
    # X77 enfocada: tres clusters de una corrida cada uno, con un átomo más (5 pesados)
    escribir('x77_enfocada.dlg', '7LBR_PLpro_cat_receptor', centro_enf, None,
             [(1, -7.50, (0.0, 0.0, 0.0, True)), (2, -7.10, (5.0, 0.0, 0.0, True)), (3, -6.90, (9.0, 0.0, 0.0, True))])
    # X77 nula
    escribir('x77_nula.dlg', '7LBR_PLpro_nula_receptor', centro_nula, None,
             [(1, -5.20, (20.0, 20.0, 20.0, True)), (2, -5.10, (25.0, 20.0, 20.0, True)), (3, -5.00, (29.0, 20.0, 20.0, True))])

    with open(os.path.join(dir_salida, 'receptor-dev.pdbqt'), 'w', encoding='utf-8') as f:
        f.write(receptor_dev())

    manifest = {'clave_por': 'ruta_relativa', 'esperados': {
        'xt7_enfocada.dlg': {'receptor': '7LBR_PLpro_cat_receptor', 'ligando': 'XT7',
                             'centro': list(centro_enf), 'n_corridas': 3,
                             'condicion': 'enfocada', 'receptor_archivo': 'receptor-dev.pdbqt'},
        'xt7_nula.dlg': {'receptor': '7LBR_PLpro_nula_receptor', 'ligando': 'XT7',
                         'centro': list(centro_nula), 'n_corridas': 3,
                         'condicion': 'nula', 'receptor_archivo': 'receptor-dev.pdbqt'},
        'x77_enfocada.dlg': {'receptor': '7LBR_PLpro_cat_receptor', 'ligando': 'X77',
                             'centro': list(centro_enf), 'n_corridas': 3,
                             'condicion': 'enfocada', 'receptor_archivo': 'receptor-dev.pdbqt'},
        'x77_nula.dlg': {'receptor': '7LBR_PLpro_nula_receptor', 'ligando': 'X77',
                         'centro': list(centro_nula), 'n_corridas': 3,
                         'condicion': 'nula', 'receptor_archivo': 'receptor-dev.pdbqt'},
    }}
    import hashlib
    for nombre in manifest['esperados']:
        ruta = os.path.join(dir_salida, nombre)
        manifest['esperados'][nombre]['sha256'] = \
            hashlib.sha256(open(ruta, 'rb').read()).hexdigest()
    with open(os.path.join(dir_salida, 'manifest-c9.json'), 'w', encoding='utf-8') as f:
        json.dump(manifest, f, indent=1)
    print(f'corpus en {dir_salida}')


if __name__ == '__main__':
    corpus(sys.argv[1] if len(sys.argv) > 1 else '/tmp/corpus-c9')
