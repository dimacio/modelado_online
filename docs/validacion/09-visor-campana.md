# C9 — Visor de campaña en la pestaña Complejo

> **Pre-registro, escrito antes de correr nada**, el 30 de diciembre de 2026. Los criterios
> de la sección 5 quedan fijados de antemano, como manda
> [`00-protocolo.md`](00-protocolo.md). Si se ajustan después de acordarlos con el usuario,
> el ajuste queda anotado acá **con su fecha y antes de la corrida**, no después. Los
> resultados van en la sección 7, que hoy está vacía a propósito.

Esto vive en **ChEtool beta** (`beta/`), el canal de pruebas, no en ChEtool (`app/`).

## 1. Qué se valida

Que la pestaña Complejo puede mostrar **una campaña entera** —muchos ligandos, varias cajas,
varios blancos— y no sólo archivos sueltos, y que cada panel contesta en la misma pantalla
la pregunta «¿contra qué se compara esto?».

La unidad de validación no es la función, es **la afirmación que la pantalla habilita**. No
alcanza con que el visor dibuje un ranking: tiene que ser imposible leer ese ranking sin ver
al lado lo que lo relativiza. Concretamente, el visor tiene que poner a la vista:

- **Elección de pose.** El criterio es el ΔG más bajo **entre los clusters con población ≥ 10 %
  de las corridas**, no el ΔG más bajo a secas. La población va al lado de la energía, siempre,
  y un cluster por debajo del umbral se ve marcado como tal. El caso que lo justifica ya está
  documentado en [`07-dlg-clusters.md`](07-dlg-clusters.md): `A5I/7QCH`, donde el mínimo de
  energía es un cluster de 1 corrida de 50 a 4,27 Å del cristal y la pose correcta —1,00 Å— es
  el cluster 2, con 49 de 50.
- **Control de caja.** Ningún ΔG, ranking ni AUC se muestra sin su control al lado (caja nula o
  señuelo, y redocking donde exista). En la campaña de `quimioteca-gaussian` la caja llamada
  «nula» resultó ser **otro bolsillo** y no «ningún sitio»: el visor no puede dejar que se lea
  como ausencia de sitio, así que el control se nombra por lo que es y no por su etiqueta.
- **Huella de contactos.** La matriz ligando × residuo validada en
  [`08-mapa-contactos.md`](08-mapa-contactos.md) es vista de primera clase, no un anexo. Es el
  único observable del conjunto que es geometría y no sigue al tamaño de la molécula.
- **Tamaño.** El score de AutoDock correlaciona con el número de átomos pesados. Junto a
  cualquier ranking por ΔG el visor tiene que poder mostrar la **correlación ΔG × átomos
  pesados del mismo conjunto que está rankeando**, para que se vea cuánto del orden es tamaño.
- **Redocking.** Cuando la corrida trae RMSD contra el cristal (`--xraylfile`), ese número va a
  la vista como **control positivo de la caja**.

## 2. Qué no se valida

- La calidad biológica de las poses ni el acierto del scoring. El visor muestra lo que las
  corridas dieron; no las reinterpreta.
- Que el JSON de campaña sea un formato de intercambio estable. Es un derivado interno de este
  repositorio, con número de esquema, no un estándar.
- Que la campaña completa de 1553 `.dlg` se pueda correr desde esta máquina. No se puede: los
  archivos están en **neocortex** y desde acá no hay acceso (sección 3). Lo que se corre acá es
  el subconjunto accesible, y el criterio lo dice explícitamente.

## 3. Materiales

**Bajo prueba:** ChEtool beta (`beta/`), pestaña Complejo, en la rama `claude/visor-campana`,
con el commit anotado en cada corrida de la sección 7.

**Accesible desde esta máquina** (Drive del usuario,
`Investigacion/QM-investigación/quimioteca/md_colab/`):

| Carpeta | Qué hay | Corridas por archivo |
|---|---|---|
| `ciega_7lbr_dlg/` | **100 `.dlg`** de AutoDock-GPU 1.6, todos contra el receptor `7LBR_PLpro_cat_blind_receptor`, caja ciega (64,5 × 91,5 × 51,0 Å, espaciado 0,75 Å) | 98 archivos con 100, 2 con 1000 |
| `ciega_7lbr_n1000_dlg/` | 95 `.dlg.gz`, la misma caja ciega con más corridas | a confirmar al descomprimir |
| `7LBR_PLpro_cat_receptor.pdbqt` | el único receptor de 7LBR que hay en el Drive | — |

**Dos limitaciones del material accesible, declaradas antes de correr:**

1. **Ninguno de los 100 `.dlg` locales trae `--xraylfile`**, así que **no hay RMSD contra el
   cristal** en este subconjunto. El control positivo de redocking de C9.4 **no se puede correr
   acá**: queda marcado como no respaldado hasta que se corra contra los controles de la
   campaña (`gpu/salida_adt/controls/`), que están en neocortex.
2. **No hay ningún `.dlg` de la caja nula** en lo accesible. Lo que sí hay es un **control de
   señuelo del lado del ligando**: en la misma caja ciega de 7LBR están dockeados `XT7`, que es
   el ligando nativo de 7LBR, y `A5I`, que es el ligando nativo de **7QCH** y acá funciona como
   señuelo cruzado. El control de caja nula de C9.4 queda, igual que el redocking, como no
   respaldado desde esta máquina.
3. El receptor que nombran los `.dlg` es `7LBR_PLpro_cat_blind_receptor` y el único receptor
   disponible es `7LBR_PLpro_cat_receptor.pdbqt`. **Que sean las mismas coordenadas con otra
   caja es una suposición**, no un dato: el visor tiene que avisar cuando el nombre del receptor
   cargado no es el que declara el `.dlg`, y la huella de contactos de la sección 7 se publica
   con esa salvedad escrita al lado.

**De referencia, nunca para producir lo que se valida:** los once ligandos del TP y sus
resultados de C4–C8 (`datos/`), que son la prueba de no regresión.

## 4. La decisión de arquitectura, y qué le cuesta a la validación

Acordado con el usuario el 30 de diciembre de 2026: **camino mixto**.

- El **visor de campaña** lee un **JSON compacto** exportado una vez por campaña. Es lo único
  que escala a 1553 archivos y lo único que se puede publicar como página.
- El **lector de `.dlg` crudo que ya existe** no se toca y queda para abrir un archivo suelto.

Esa segunda mitad no es comodidad: es el mecanismo de la trazabilidad. El JSON es un
**resultado derivado**, y el protocolo 00 exige que todo número publicado tenga su archivo
crudo. Por eso cada fila del JSON guarda **la ruta y el SHA-256 del `.dlg` del que salió**, y
cualquier número de la pantalla se puede reabrir en el lector crudo y recalcular ahí.

Para que «el mismo número» sea verificable y no una promesa, el exportador **no reimplementa el
lector**: extrae `leerDLG`/`leerConjunto`/`agrupar`/`clusterElegido` del propio `beta/index.html`
y los corre en Node, que es el mismo truco del arnés `c7-barrido-dlg.mjs`. Si alguien toca el
lector, el exportador cambia con él o el arnés de C9.2 falla.

**El JSON no lleva coordenadas.** Las 1553 × 100 poses no entran en una página; lo que viaja son
los números por cluster, la caja, la huella de contactos y el puntero al `.dlg`. Para ver la pose
en 3D se abre ese archivo en el lector crudo. Esto es una limitación del camino elegido y queda
escrita acá, no descubierta después.

## 5. Criterios de aceptación

**C9.1 — Lectura completa (bloqueante).** El exportador procesa **todos** los `.dlg` del
conjunto que se le da, sin una sola falla, y para cada archivo el total de poses exportadas es
**exactamente igual** al `Number of runs:` que declara ese `.dlg`. Acepta con **100 % de los
archivos y 0 discrepancias**; una sola discrepancia rechaza. Se corre sobre lo accesible (los
100 `.dlg` de `ciega_7lbr_dlg/`, más los 95 comprimidos si descomprimen bien) y se informa el
denominador real. **La corrida sobre los 1553 queda pendiente y se informa como no respaldada
desde esta máquina**, no como aprobada por C7.1.

**C9.2 — No regresión (bloqueante).** Para los archivos que ya pasaron por C7 y C8, el visor de
campaña da **exactamente** lo mismo que la pestaña Complejo actual:

- mismo número de clusters, misma población y mismos `runs` por cluster;
- mismo ΔG del mejor miembro y mismo ΔG medio, a 1·10⁻² kcal/mol (la precisión con que el
  `.dlg` escribe las energías);
- mismo cluster elegido por el criterio de población;
- misma huella de contactos: la fracción por residuo coincide a 1·10⁻³, y el conjunto de
  residuos es idéntico;
- mismo RMSD al cristal donde el `.dlg` lo traiga.

Acepta con **igualdad en todos los archivos comparados**. Cualquier diferencia rechaza, aunque
«se vea mejor»: el camino viejo es la referencia.

**C9.3 — Trazabilidad.** Todo número que la pantalla muestre se puede rastrear hasta el `.dlg`
del que salió, **y la interfaz dice de cuál**. Acepta si se cumplen las cuatro:

1. cada fila del JSON trae la ruta relativa y el SHA-256 de su `.dlg`;
2. el visor muestra ese nombre de archivo junto a cada número, sin tener que abrir nada;
3. el JSON declara el esquema, la fecha, el commit y el SHA-256 del `beta/index.html` del que
   salió el lector;
4. tomando **tres filas al azar** del JSON y reabriendo sus `.dlg` en el lector crudo, los
   números coinciden. Tres de tres o rechaza.

**C9.4 — Controles presentes.** Ningún panel de ranking o de energía se puede mostrar sin su
control. Acepta si:

1. el visor **se niega a dibujar** un ranking de ΔG mientras el conjunto no tenga declarado su
   control —caja nula, señuelo, o la declaración explícita de que no hay—, y en ese último caso
   el panel queda rotulado **«sin control»** en vez de mostrarse limpio;
2. el control se nombra por lo que es: una caja rotulada «nula» que en realidad cae en otro
   bolsillo se muestra como **«otro bolsillo»**, con el centro de su caja a la vista, y el
   visor nunca la llama «ningún sitio»;
3. junto a cualquier ranking por ΔG el visor muestra la **correlación de Spearman entre ΔG y
   átomos pesados del mismo conjunto rankeado**, con su n;
4. donde el `.dlg` trae RMSD al cristal, el visor lo muestra como control positivo de la caja.

Los puntos 1 a 3 se verifican con el material accesible. El punto 4 **no se puede verificar
desde esta máquina** (sección 3) y se informa como no respaldado.

**C9.5 — Rendimiento.** Se mide y se deja escrito, como en
[`verificacion-navegador.md`](../verificacion-navegador.md): tamaño del JSON (crudo y
comprimido), tiempo de carga del visor desde que se elige el archivo hasta que la tabla está
dibujada, y heap de JavaScript después. **No tiene umbral de aprobación** —el número depende de
la máquina— salvo uno, bloqueante: la página **no se tiene que colgar ni quedarse sin memoria**
con la campaña más grande que se le dé. Se informa la máquina y el navegador.

## 6. Reglas de registro

1. Cada corrida anota la fecha, el commit de ChEtool beta y los parámetros exactos
   (`RMSTOL`, `FRAC_MIN`, tope de poses del mapa).
2. Las salidas sin procesar van a `datos/`, con el nombre del paso: el JSON exportado, los CSV
   de comparación de C9.2 y la salida cruda del arnés.
3. Lo que no cumple un criterio se escribe igual, con el criterio al lado.
4. Lo que no se pudo correr **se escribe como no respaldado**, con el motivo, y no se cuenta
   como aprobado por ningún criterio anterior.

## 7. Resultados

| Paso | Criterio | Resultado |
|---|---|---|
| C9.1 | 100 % de los `.dlg` leídos, poses = `Number of runs` | *pendiente* |
| C9.2 | igualdad con la pestaña Complejo en clusters, contactos y RMSD | *pendiente* |
| C9.3 | ruta + SHA-256 por fila, visibles en pantalla, 3/3 al azar | *pendiente* |
| C9.4 | controles presentes y nombrados por lo que son | *pendiente* |
| C9.5 | tamaño, tiempo de carga y heap, sin colgarse | *pendiente* |

## 8. Cómo reproducirlo

*Pendiente: se completa con los comandos exactos cuando el exportador y el arnés estén
escritos.*
