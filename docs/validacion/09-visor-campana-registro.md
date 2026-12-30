# C9 — Registro de corridas

> **Archivo de modo «anotar»** (punto 4 de la P.D. 2). Cada corrida se anota al final con su
> fecha, su comando, su veredicto y el archivo crudo donde quedó la salida. **Nada se
> reescribe ni se borra**: una corrida que salió mal queda anotada igual, y la que la corrige
> se anota debajo. Una corrida sin su archivo crudo no se anota.
> El estado está en [`09-visor-campana.md`](09-visor-campana.md) y lo que salió mal en
> [`09-visor-campana-bitacora.md`](09-visor-campana-bitacora.md).
>
> Las rutas que empiezan con `G:/Mi unidad/...` son del Drive del usuario y **no** están en
> el repositorio: las corridas que las usan no se reproducen desde un clon limpio, y
> `c9-insumos.json` las declara como tales.

| # | fecha | qué se corrió | veredicto | salida cruda |
|---|-------|---------------|-----------|--------------|
| 1 | 2026-12-30 | `c9-exportar-campana.mjs` sobre los 100 `.dlg` de `ciega_7lbr_dlg` (esquema 1) | 100/100 leídos, 0 fallas | [`c9-salida-exportador.txt`](datos/c9-salida-exportador.txt) |
| 2 | 2026-12-30 | `c9-exportar-campana.mjs` sobre los 95 `.dlg.gz` de `ciega_7lbr_n1000_dlg` (esquema 1) | 95/95 leídos, 0 fallas, 19,7 s | [`c9-salida-exportador.txt`](datos/c9-salida-exportador.txt) |
| 3 | 2026-12-30 | `c9-regresion-visor.mjs` sobre los 100, esquema 1 | 100/100 sin una sola diferencia | (reemplazada por la corrida 7) |
| 4 | 2026-12-30 | `c9-reglas-visor.mjs`, esquema 1 | 16/17 → **RECHAZA**: el veredicto «otro bolsillo» miraba todo el grupo de caja | (ver bitácora, 2026-12-30) |
| 5 | 2026-12-30 | `c9-reglas-visor.mjs` después de arreglar R2 | 17/17 → ACEPTA | (reemplazada por la corrida 8) |
| 6 | 2026-12-30 | `c9-exportar-campana.mjs` sobre los 100, ya en esquema 2, con `--umbrales` y `--receptor-distinto` | 100/100 leídos, JSON 4,44 MB (354 KB comprimido) | [`c9-salida-exportador.txt`](datos/c9-salida-exportador.txt) |
| 7 | 2026-12-30 | `c9-regresion-visor.mjs` sobre los 100, esquema 2, con receptor | **100/100 sin diferencias**, 100 con huella de contactos | [`c9-salida-regresion.txt`](datos/c9-salida-regresion.txt) |
| 8 | 2026-12-30 | `c9-reglas-visor.mjs` con fixtures de esquema 2 y las pruebas de las compuertas 2, 5 y 6 | **33/33 → ACEPTA** | [`c9-reglas-visor-salida.txt`](datos/c9-reglas-visor-salida.txt) |
| 9 | 2026-12-30 | `c9-exportar-campana.mjs` **sin** `--etiquetas`, a propósito | **ABORTA** (código 4) sin escribir archivo: `A5I_7QCH_cm5.dlg` no cae en ninguna regla | [`c9-salida-sin-etiquetas.txt`](datos/c9-salida-sin-etiquetas.txt) |
| 10 | 2026-12-30 | `c9-insumos.mjs` desde el repositorio, con los 7 `.dlg` commiteados | **ACEPTA**: 8 afirmaciones (32 números) regeneradas, 7/7 sin diferencias | [`c9-salida-insumos-acepta.txt`](datos/c9-salida-insumos-acepta.txt) |
| 11 | 2026-12-30 | `c9-insumos.mjs` sacando `comp05.dlg` de su lugar, a propósito | **RECHAZA** (7 problemas): «falta el insumo …» | [`c9-salida-insumos-acepta.txt`](datos/c9-salida-insumos-acepta.txt) |
| 12 | 2026-12-30 | `c9-insumos.mjs` con un byte de más en `comp10.dlg`, a propósito | **RECHAZA** (1 problema): el hash no da, dice cuál esperaba | [`c9-salida-insumos-acepta.txt`](datos/c9-salida-insumos-acepta.txt) |
| 13 | 2026-12-30 | `c9-insumos.mjs` en un **clon nuevo** del repositorio, después de `.gitattributes` | **ACEPTA**: el SHA-256 de los insumos da igual en el clon | [`c9-salida-insumos-clon.txt`](datos/c9-salida-insumos-clon.txt) |
| 14 | 2026-12-30 | `c9-sellar.mjs` + `c9-sello.mjs` tras commitear el visor en esquema 2 | **ACEPTA**: el encabezado muestra `60facae`, verificado en el navegador | (dentro de la corrida 16) |
| 15 | 2026-12-30 | `c9-compuertas.mjs` con una frase que generaliza agregada al documento, a propósito | **RECHAZA** (2): nombra «en general», «la mayoría» y la proporción sin denominador | (corrida a mano, ver bitácora) |
| 16 | 2026-12-30 | `c9-compuertas.mjs`, las diez compuertas de una vez | **22 de 22 → ACEPTA** | [`c9-salida-compuertas.txt`](datos/c9-salida-compuertas.txt) |
| 17 | 2026-12-30 | `beta/` servido desde la raíz con `alfa/servidor.py` en el 8771, en el navegador | redirige a `/alfa/`, `crossOriginIsolated` **true**, `SharedArrayBuffer` disponible, sello `60facae` a la vista | (verificación en el navegador) |
| 18 | 2026-12-30 | `c9-insumos.mjs` **sin** `--insumos`, desde el repositorio público | **NO VERIFICABLE ACÁ**, código 2: lista los 8 hashes que haría falta verificar y dice «No se verificó ningún número. Esto NO es un ACEPTA» | [`c9-salida-insumos-sin-privados.txt`](datos/c9-salida-insumos-sin-privados.txt) |
| 19 | 2026-12-30 | `c9-insumos.mjs --insumos "<Drive>/quimioteca/md_colab"` | **ACEPTA**: 7 corridas regeneradas, las 8 afirmaciones (32 números) idénticas, no regresión sin diferencias | [`c9-salida-insumos-privados.txt`](datos/c9-salida-insumos-privados.txt) |
| 20 | 2026-12-30 | `c9-compuertas.mjs` **sin** `--insumos` | **ACEPTA LO VERIFICABLE**, código 2: G1 y G8 en «n/v», nombradas una por una | [`c9-salida-compuertas-sin-privados.txt`](datos/c9-salida-compuertas-sin-privados.txt) |
| 21 | 2026-12-30 | `c9-compuertas.mjs --insumos "<Drive>/quimioteca/md_colab"`, las diez compuertas con los insumos privados | **22 de 22 → ACEPTA**, código 0 | [`c9-salida-compuertas-privados.txt`](datos/c9-salida-compuertas-privados.txt) |
| 22 | 2026-12-30 | corrección de la fila 20: el conteo que le faltaba | sin los insumos la suite pasa **19 de 21** verificaciones (G1 y G8 en «n/v»). La fila 20 se había editado con `sed`, borrando una línea de un archivo de modo «agregar»; **G4 lo marcó** y por eso la corrección va acá abajo y no allá arriba | [`c9-salida-compuertas-sin-privados.txt`](datos/c9-salida-compuertas-sin-privados.txt) |
| 23 | 2026-12-30 | revisión del defecto que quedó anotado como pendiente: la constancia nombra commits que el rewrite hizo desaparecer | de los cuatro commits que nombra [`c9-verificacion-insumos.txt`](datos/c9-verificacion-insumos.txt), **sólo `ef1a662` quedó fuera de la rama** (`git merge-base --is-ancestor ef1a662 HEAD` → NO; los otros tres → sí). En un clon nuevo ese nombre no resuelve. Su sucesor es `e29fa3d`: mismo árbol salvo los tres archivos que tocó el arreglo de G4. **Arreglado agregando** una anotación al final del archivo, no editando la línea vieja | [`c9-verificacion-insumos.txt`](datos/c9-verificacion-insumos.txt) (últimas 6 líneas) |
| 24 | 2026-12-30 | `09-estatico.mjs`, `c9-logica.mjs` y `09-publicable.mjs` sobre la página fusionada, antes de tocar nada | `09-estatico.mjs` **FALLA** («cableado de pestaña»: la afirmación buscaba una línea que el bucle de pestañas reemplazó, y ya fallaba en `alfa/vistas-campana` **antes** de la fusión); `c9-logica.mjs` afirmaba «JSON dev cargado» porque `campAbrir()` se caía sola al fixture | (corrida a mano antes del arreglo) |
| 25 | 2026-12-30 | `c9-logica.mjs` con `media_dg`, `n_pesados` y la lista de corridas borradas del fixture a propósito, **antes** del arreglo | **5 en rojo**: los CINCO paneles salieron con «No se pudo mostrar: falló al usarlo con toFixed». Es el caso real que los dejaba vacíos | (reproducción del defecto) |
| 26 | 2026-12-30 | `c9-logica.mjs` después de `campCifra` y del horizonte del ρ | **29 de 29 → OK**. La celda dice «falta media_dg» y los otros paneles se dibujan | (dentro de la corrida 31) |
| 27 | 2026-12-30 | `09-publicable.mjs` reescrito, en los tres modos | sin argumentos **OK**; `--exige-campana` **FALLA** (criterio estricto, sin JSON sellado no se publica); apuntado al `campana-ciega7lbr-sellado.json` del lado privado **FALLA: 100 de 1553** —la caja ciega, no la campaña— | (dentro de la corrida 31) |
| 28 | 2026-12-30 | `09-publicable.mjs` con el fallback al fixture puesto de vuelta a propósito, y con un `.dlg` agregado al índice con `git add -f` | **FALLA las dos veces**, nombrando el problema: la compuerta muerde en los dos sentidos | (verificación de la compuerta) |
| 29 | 2026-12-30 | `09-test-registro.py --insumos "<Drive>/quimioteca/md_colab"`, después de extraer la geometría a `c9_geometria.py` | **7 de 7 → REGISTRO_OK** contra los `.dlg` reales: la extracción no cambió la atribución | (dentro de la corrida 31) |
| 30 | 2026-12-30 | `c9-pesados.py --insumos "<Drive>/quimioteca/md_colab"`: los pesados por dos caminos independientes (biblioteca de pdbqt vs primera pose del `.dlg`) | **95 de 95 cotejados, cero desacuerdos**. Tres `.dlg` sin pdbqt en la biblioteca, nombrados. Los conteos quedaron fuera del repositorio (sha256 `75961898286e34e6…`, 2159 bytes) | [`c9-salida-dos-suites.txt`](datos/c9-salida-dos-suites.txt) |
| 31 | 2026-12-30 | **las dos suites juntas** sobre la página fusionada, con y sin los insumos privados | con insumos: 09-* todo OK, c9-* todo OK, `c9-compuertas.mjs` **22 de 22 → ACEPTA**. Sin insumos: **19 de 21 → ACEPTA LO VERIFICABLE** (código 2), y los cuatro arneses con insumos dicen «no se verificó nada, esto NO es un ACEPTA». El único FALLA es `--exige-campana`, a propósito | [`c9-salida-dos-suites.txt`](datos/c9-salida-dos-suites.txt) |
| 32 | 2026-12-30 | `09-auditoria.mjs` citándole al documento un `arnes/no-existe-nunca.mjs` | **FALLA nombrándolo**: la compuerta de rutas sigue mordiendo después de enseñarle dónde viven los archivos de C9 | (verificación de la compuerta) |
