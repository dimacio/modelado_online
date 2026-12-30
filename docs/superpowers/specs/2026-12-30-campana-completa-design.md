# ChEtool presenta la campaña completa — diseño

**Fecha:** 2026-12-30 · **Rama de trabajo:** `claude/campana-completa` · **Destino:** `main` (GitHub Pages)

## Intención y por qué

Hoy ChEtool mira archivos sueltos y, en la rama `alfa/vistas-campana`, muestra el ΔG de
1725 corridas con el de su caja nula al lado. Falta que sirva para **presentar** la campaña:
que los paneles no queden vacíos, que la página salga publicada, y que el archivo que la
alimenta no se vuelva inmanejable cuando entren los 1553 `.dlg`.

El criterio del proyecto no cambia: cada panel contesta «¿contra qué se compara esto?» sin
salir de la pantalla, y ningún número aparece sin su expresión y su origen. Un hueco
informado vale; un hueco rellenado invalida la corrida.

## Estado real (medido, 2026-12-30)

- `alfa/vistas-campana` **no es una tercera rama**: contiene entera a `deepseek/visor-campana`.
  Los linajes son dos.
- `ranking.csv` está commiteado en `docs/validacion/datos/ranking.csv`, 223 073 bytes,
  sha256 `6286c844dca9acda2dc86b9d5b5deb6c87616a26718e37cf5ee3dae4b964cb3b`, **verificado
  byte a byte** contra el que declara `campana.json`, con su regla `-text`.
- **La regeneración desde un clon limpio no reproduce el `campana.json` commiteado:**
  569 de 1725 filas difieren, todas en `caja`. `ranking_a_campana.py` deriva la caja nula
  leyendo `<base>_receptor.pdbqt`, que no está en el repositorio; el `centroides.json`
  commiteado para eso no lo lee nadie.
- `campana.json`: 1725 corridas, 93 ligandos, 14 receptores, 2,3 MB. 2 filas (`comp02_deep`,
  `comp22_deep`) sin caja y con carga `?`.
- `ranking.csv` trae **más de lo que el conversor usa**: `n_clusters`, `n_c1`, `pct_c1` y un
  reagrupamiento completo a 2,0 Å (`n_clusters_rms2`, `n_c1_rms2`, `pct_c1_rms2`,
  `dG_cluster_rms2`, `criterio_rms2`). Medido: el ΔG elegido cambia en **185 de 1725**
  corridas al reagrupar a 2,0 Å, y el criterio cambia en **387**. A 1,0 Å hay **306**
  corridas sin convergencia.
- Átomos pesados: `quimioteca95_pdbqt_cm5.tar.gz` (29 619 bytes, 95 pdbqt, 420 KB extraído)
  cubre **91 de los 93** ligandos, o sea **1723 de 1725** corridas. Los 2 que faltan son los
  `_deep`.
- `parche_v2_quimioteca95.csv` **no sirve de cotejo**: 237 filas de otro conjunto
  (`grl0617`, `shen_*`, `souza*`), **cero** nombres en común.
- El cotejo que sí existe: los 5 `.dlg` de `docs/validacion/datos/dlg/` cuyo ligando está en
  la biblioteca. Contados por separado del pdbqt y del `.dlg`: **5 de 5 coinciden**
  (comp02 19, comp04 18, comp05 19, comp10 15, tsc35 21).
- `coi-serviceworker.js` está en las dos ramas: COOP/COEP sale en hosting estático.
  `.nojekyll` está en `main`.

## Objetivos

1. Los paneles «Clusters de la corrida» y «¿Cuánto del orden es tamaño?» dicen lo que
   corresponde con el archivo derivado: lo que la fuente trae, y qué no trae.
2. Una sola página en `main`, publicada, con un commit que declara qué se tomó de cada linaje.
3. `campana.json` partido por blanco, de modo que 1553 `.dlg` no sean un archivo solo.
4. La compuerta 1 cubre la campaña entera: desde un clon limpio, cada número publicado se
   regenera o la prueba falla.

## No objetivos

- Correr los 1553 `.dlg`. No están acá y no van a estarlo en esta tanda.
- Recuperar la pertenencia corrida-por-cluster de las 1725. No existe fuera de los `.dlg`.
- Reabrir el A/B cruzado. Queda cerrado: tuve la rama del otro modelo delante.

## Anti-objetivos (lo que haría fracasar esto aunque funcione)

- Un panel que muestre un número sin decir de dónde sale.
- Rellenar un hueco con cero, NaN o el vecino.
- Atribuir átomos pesados a una corrida cuyo ligando no se pudo verificar por contenido.
- Un `main` publicado cuyo `campana.json` no se pueda regenerar desde el repositorio.

## Restricciones globales

- `Cross-Origin-Opener-Policy: same-origin` y `Cross-Origin-Embedder-Policy` para
  `SharedArrayBuffer`: en local por `servidor.py`, en hosting estático por
  `coi-serviceworker.js`. Sin eso Webina no arranca, y el síntoma no es un 404.
- Todo valor que llega a pantalla es `{número, expresión, origen}`; sin expresión u origen
  el panel no se dibuja y la prueba falla.
- Todo archivo que alguna compuerta hashee se declara `-text` en `.gitattributes`.
- Ningún número de un documento sin su archivo crudo en el repositorio.
- El canal se llama **ChEtool alfa** y el directorio es `alfa/`, con `beta/index.html`
  redirigiendo (decisión ya tomada, con su costo anotado).
- Tres modos, tres archivos: registro se anota, estado se reescribe, bitácora se agrega con fecha.

## Las tres decisiones

### 1. Los dos paneles

**Tamaño: se completa desde una segunda fuente.** Los átomos pesados se cuentan del
contenido de los 95 pdbqt de ligando, no de una etiqueta. El `.tar.gz` pesa 29 KB y entra en
el repositorio junto al análisis, así que la compuerta 1 lo cubre: un archivo, un hash. El
empalme con las corridas es **por nombre de ligando**, que es metadato, y el panel lo dice.
Cotejo contra los 5 `.dlg` del repositorio, que son archivos independientes: si alguno no
coincide se informa el desacuerdo, no se elige uno. Cobertura a la vista: 1723 de 1725.

**Clusters: no se completa, pero deja de estar vacío.** La pertenencia corrida-por-cluster
vive sólo en los `.dlg` y `ranking.csv` trae un solo cluster. Lo que sí trae —cuántos
clusters hubo, qué población tuvo el primero, y el mismo criterio reagrupado a 2,0 Å— es
exactamente la comparación que el panel necesita: **el ΔG elegido cambia en 185 de 1725
corridas si se cambia la tolerancia**. El panel muestra eso y nombra lo que falta
(los rangos ≥ 2 y la lista de corridas), y señala el único conjunto donde el detalle existe
de verdad: los 100 `.dlg` ciegos de 7LBR, que no son ninguna de las 1725.

**Por qué no al revés.** Rellenar clusters desde la tabla significaría inventar los rangos
≥ 2; dejar tamaño vacío significaría tirar una fuente de 29 KB que está al alcance de la mano.

### 2. Cómo queda la página

Los dos linajes tocaron el mismo archivo y no se pueden mezclar línea a línea: hay que
elegir una base y portar encima.

- **Base: el `index.html` de `alfa/vistas-campana`.** Trae las cinco vistas como pestañas,
  los dos receptores con su caja, la carga de las 1725 corridas y los dos paneles ya
  escritos. Es la superficie del producto.
- **Portado de `claude/visor-campana`:** la compuerta 2 que *impide* dibujar
  (`num()` que aborta y `panel()` que escribe el motivo en lugar del panel), el sello de
  commit a la vista inyectado por el build, la línea de horizonte «N de M archivos leídos»,
  y la suite de las diez compuertas (`c9-compuertas.mjs` y sus arneses), repuntada a las
  rutas nuevas.
- **Directorio: `alfa/`**, con `beta/index.html` redirigiendo. Las dos suites de validación
  conviven: los `09-*.py/mjs` del otro linaje y los `c9-*.mjs` del mío no se pisan.
- El merge entra como **un commit de integración que declara qué se tomó de cada rama**, y
  el renombre `beta/` → `alfa/` va aparte, como ya se decidió.

### 3. El particionado

Por **blanco** (6LU7, 6W63, 7LBR, 7QCH), que es como se presenta la campaña y como caen las
cajas. Un `campana-indice.json` con el horizonte, los umbrales, los receptores y la lista de
tajadas; una tajada por blanco. La página carga el índice primero, muestra el horizonte
completo desde el principio, y baja cada tajada cuando hace falta. El horizonte suma sobre
las tajadas, de modo que «N de M» sigue siendo el de la campaña y no el de lo que se bajó.

**Por qué por blanco y no por caja:** la condición (enfocada / nula / ciega / cisteína) es
justamente lo que cada panel compara, así que partir por ahí obligaría a bajar dos tajadas
para dibujar un solo panel.

## Lo que queda a criterio de quien implemente

- Cómo se dibuja la sensibilidad a la tolerancia en el panel de clusters, mientras el número
  y su expresión estén a la vista.
- La forma exacta del índice, mientras traiga el horizonte completo y el hash de cada tajada.
- Si la derivación de la condición por geometría vive en el conversor o en un arnés aparte.

## Aprobación

Las tres decisiones quedaron acordadas con el jefe de trabajos prácticos el 2026-12-30: los
clusters se explican y no se rellenan, el tamaño sale de los 95 pdbqt, y el cotejo informa el
desacuerdo en vez de elegir uno. La revisión de este documento la hice yo, sin subagente,
porque el diseño ya estaba acordado en sustancia y lo que faltaba era escribirlo.
