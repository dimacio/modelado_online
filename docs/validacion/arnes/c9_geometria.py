"""c9_geometria.py — la atribución de condición POR GEOMETRÍA, en un solo lugar.

Sale de `09-manifest.py` del linaje `deepseek/visor-campana`, que es donde se escribió.
No es una implementación nueva: es la misma, extraída para que `09-manifest.py` y
`scripts/ranking_a_campana.py` la compartan en vez de tener una cada uno.

El porqué: la condición de una corrida (enfocada / ciega / nula / cisteína) estaba
saliendo del **nombre** del receptor —el sufijo `_null`, `_blind`, `_cys`—, que es
metadato. La compuerta 10 dice que se valida el contenido, no el metadato. Lo que define
una caja nula no es cómo se llama el archivo: es **dónde cae la caja**. La campaña la
construyó reflejando el sitio activo a través del centroide de la proteína

    centro_nulo = 2 × centroide(proteína) − centro_activo

así que una caja cuyo centro cae en ese reflejo es la nula, aunque el archivo se llame
de otra manera; y una que se llama `_null` pero no cae ahí, no lo es, y hay que mirarla.

La tolerancia es 0,011 Å: los centros viajan redondeados a tres decimales en los
`.dlg` y en los `*_gridbox.txt`, y 0,011 cubre el redondeo sin dejar pasar una caja
distinta. Pre-declarada acá y en `docs/validacion/datos/umbrales-c9.json`.
"""
import os
import re

TOLERANCIA_A = 0.011


def norm(nombre):
    """Nombre de receptor o ligando sin ruta, sin extensión y en minúsculas."""
    return re.sub(r'\.(pdbqt|pdb)$', '', os.path.basename(nombre or ''), flags=re.I).lower()


def cerca(a, b, tol=TOLERANCIA_A):
    """¿Los dos centros son el mismo punto, dentro de la tolerancia declarada?"""
    if a is None or b is None or len(a) != len(b):
        return False
    return all(abs(x - y) <= tol for x, y in zip(a, b))


def reflejo(centroide_proteina, centro_activo):
    """El centro que tendría la caja nula: el activo reflejado por el centroide."""
    return [2 * centroide_proteina[i] - centro_activo[i] for i in range(3)]


def es_caja_nula(centro, centro_activo, centroide_proteina, tol=TOLERANCIA_A):
    """True si `centro` es el reflejo del activo a través del centroide.

    Decide la GEOMETRÍA. El nombre del receptor no entra acá a propósito: un `.dlg`
    cuyo receptor se llama `*_null` pero cuya caja no cae en el reflejo NO se atribuye
    a la nula, y uno que cae en el reflejo sí, se llame como se llame.
    """
    if centro is None or centro_activo is None or not centroide_proteina:
        return False
    return cerca(centro, reflejo(centroide_proteina, centro_activo), tol)


def centroide_de_pdbqt(ruta):
    """Media de las coordenadas del receptor: lo que define el reflejo.

    Devuelve None si el archivo no está o no tiene átomos, para que quien llama
    informe el hueco en vez de rellenarlo con un centroide inventado.
    """
    n = 0
    sx = sy = sz = 0.0
    try:
        with open(ruta, encoding='utf-8', errors='replace') as f:
            for l in f:
                if l.startswith(('ATOM', 'HETATM')):
                    sx += float(l[30:38])
                    sy += float(l[38:46])
                    sz += float(l[46:54])
                    n += 1
    except OSError:
        return None
    return [round(sx / n, 3), round(sy / n, 3), round(sz / n, 3)] if n else None
