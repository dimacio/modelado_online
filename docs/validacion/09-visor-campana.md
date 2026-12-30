# C9 — Visor de campaña en ChEtool alfa

> **Escrito sobre el commit `2cb9d9d`.** Este documento describe el código de `alfa/` en
> ese commit; si `alfa/` cambia, [`c9-sello.mjs`](arnes/c9-sello.mjs) falla hasta que se vuelva a medir o se
> actualice esta línea.
>
> **Archivo de modo «estado»** (punto 4 de la P.D. 2): se **reescribe** para que diga lo que
> es verdad hoy. Lo que pasó queda en los otros dos, que sólo crecen:
> [`09-visor-campana-registro.md`](09-visor-campana-registro.md) (cada corrida, con su
> comando y su archivo crudo) y
> [`09-visor-campana-bitacora.md`](09-visor-campana-bitacora.md) (lo que salió mal, fechado).
>
> **Pre-registro, escrito antes de correr nada**, el 30 de diciembre de 2026. Los criterios
> de la sección 5 quedaron fijados de antemano, como manda
> [`00-protocolo.md`](00-protocolo.md), y **no se tocaron** después; los resultados se
> agregaron en la sección 7 el mismo día, después de correr. Los umbrales están
> pre-declarados con su fecha en [`datos/c9-umbrales.json`](datos/c9-umbrales.json).

Esto vive en **ChEtool alfa** (`alfa/`), el canal de pruebas, no en ChEtool (`app/`).

## 0. Qué NO está en este repositorio, y por qué

Este repositorio es **público**. Los `.dlg` de la campaña son corridas reales con sus ΔG,
resultados todavía **sin publicar**. Hasta el 2026-12-30 este documento se apoyaba en siete
`.dlg` commiteados en `docs/validacion/datos/dlg/` y en un JSON de campaña de 4,44 MB
con las 100 corridas de la caja ciega enteras (`campana-ciega7lbr.json`, que vive hoy
en el Drive del proyecto). **Los dos salieron, y salieron del
historial**, no sólo del último commit (issue #5, acordado el 2026-12-30).

**Qué quiere decir «salieron del historial», exactamente.** Ninguna rama, etiqueta ni
ref de pull request alcanza ya esos objetos: se verificó recorriendo las seis ramas
remotas y los `refs/pull/*/head`. El repositorio tiene cero forks. Pero reescribir la
historia **no borra nada en GitHub**: los objetos quedan sueltos y la API los sigue
devolviendo si se los pide por su SHA de cuarenta caracteres. Se verificó el
2026-12-30: respondían dos commits huérfanos y once blobs —los siete `.dlg`, el
receptor, el JSON de 4,44 MB y las dos versiones del `ranking.csv`—.

El jefe de trabajos prácticos **decidió no pedirle a GitHub la recolección**
(2026-12-30): los resultados de esa campaña dieron negativos y no justifican el
trámite. Queda escrito acá porque es una decisión, no un olvido, y porque cambia qué
hay que suponer: esos datos **se tratan como expuestos**. Lo que sigue siendo verdad es
que no se llega a ellos navegando —no están en ninguna rama, ni en la vista de
archivos, ni en la búsqueda— y que hace falta conocer el SHA para pedirlos.

Nada de esto afloja la regla para lo que venga: **la próxima campaña puede no dar
negativa**. Los patrones están en `.gitignore` y la compuerta de publicación
([`arnes/09-publicable.mjs`](arnes/09-publicable.mjs)) falla si `git ls-files` llega a
listar uno.

Lo que queda acá es el **método**: los conversores, los arneses, el visor, los umbrales
pre-declarados y el **sha256 de cada insumo**. Los insumos y los resultados viven del lado
privado, en el Drive del proyecto.

Eso cambia **cómo se cumple la compuerta 1**. Se cumple contra el repositorio privado: un
número publicado tiene que ser regenerable por quien tiene acceso a los insumos, no por
cualquiera. Y cambia el veredicto de los arneses que los necesitan, que ahora tienen **tres**
y no dos:

| código | veredicto | qué significa |
|---|---|---|
| 0 | ACEPTA | se regeneró cada número contra los insumos privados |
| 1 | RECHAZA | falta un insumo, cambió, o el número no es el publicado |
| 2 | **NO VERIFICABLE ACÁ** | no se pasó la carpeta de insumos; **no se verificó nada** |

El tercero existe porque un arnés que dijera ACEPTA sin haber encontrado los insumos no sería
una compuerta: sería un recordatorio. Desde un clon sin acceso, `c9-compuertas.mjs` termina
con código 2 y dice **«ACEPTA LO VERIFICABLE»**, nombrando cuáles no pudo verificar.

Cómo se corre con los insumos:

```bash
node docs/validacion/arnes/c9-insumos.mjs    --insumos "<carpeta privada>"
node docs/validacion/arnes/c9-compuertas.mjs --insumos "<carpeta privada>"
```

Cada corrida en verde deja una línea fechada en
[`datos/c9-verificacion-insumos.txt`](datos/c9-verificacion-insumos.txt), con el commit y la
carpeta contra la que se verificó. Sin esa constancia, lo único que se sabe es que la
compuerta existe, no que se haya corrido.

Un sha256 sirve para saber que dos partes hablan del mismo archivo sin exponerlo. **No sirve
para proteger un valor de pocas posibilidades**: el hash de un único ΔG se rompe probando los
valores plausibles. Por eso el hash acompaña a la decisión de no publicar; no la reemplaza.

## 0 bis. La página es la fusión de los dos linajes

Hasta el 2026-12-30 hubo dos páginas distintas con pestaña Campaña, escritas en paralelo.
La que se publica es **una sola**, y conviene saber de dónde viene cada parte porque los
arneses también son dos familias.

**La base es la página de `alfa/vistas-campana`**, que contiene entera a
`deepseek/visor-campana`. De ahí vienen las cinco pestañas nuevas (Quimioteca, Cajas, Sitio,
Poses, Candidatos), los filtros por blanco y condición, el CSV por ligando, el montaje
perezoso de las vistas y la forma de valor `{nombre, numero, expresion, origen}`, que es la
que gobierna: la otra (`{v, expr, de}`) quedó sólo donde ya vivía.

**De `claude/visor-campana` se portó encima**: el sello del encabezado, el veredicto de la
caja nula calculado sobre los contactos, y la suite de las diez compuertas.

Qué arnés verifica cada compuerta después de la fusión:

| Compuerta | Arnés que la verifica hoy | De qué linaje |
|---|---|---|
| 1 insumos | [`arnes/c9-insumos.mjs`](arnes/c9-insumos.mjs) `--insumos` (tres veredictos) | claude |
| 1 (publicación) | [`arnes/09-publicable.mjs`](arnes/09-publicable.mjs) | deepseek, reescrito |
| 2 expresión | [`arnes/c9-logica.mjs`](arnes/c9-logica.mjs) pruebas «P2» | deepseek, ampliado |
| 3 sello | [`arnes/c9-sellar.mjs`](arnes/c9-sellar.mjs) + [`arnes/c9-sello.mjs`](arnes/c9-sello.mjs) | claude |
| 3 (sello del JSON) | [`scripts/sellar.sh`](../../scripts/sellar.sh) | deepseek |
| 4 tres modos | [`arnes/c9-compuertas.mjs`](arnes/c9-compuertas.mjs) G4 | claude |
| 5 horizonte | [`arnes/c9-logica.mjs`](arnes/c9-logica.mjs) prueba «P5», también con N = M | deepseek, ampliado |
| 6 huecos | [`arnes/c9-logica.mjs`](arnes/c9-logica.mjs) (sin `media_dg`, sin `n_pesados`, sin lista de corridas) + [`arnes/09-huecos.py`](arnes/09-huecos.py) | los dos |
| 7 no generalizar | [`arnes/c9-compuertas.mjs`](arnes/c9-compuertas.mjs) G7, lint sobre este documento | claude |
| 8 identidad | [`arnes/09-identidad.py`](arnes/09-identidad.py) + G8 de la suite | deepseek |
| 9 umbrales | G9 de la suite + [`arnes/09-schema.py`](arnes/09-schema.py) | los dos |
| 10 contenido | G10 de la suite + [`arnes/09-manifest.py`](arnes/09-manifest.py) `--registro --centroides` + [`arnes/09-test-registro.py`](arnes/09-test-registro.py) | deepseek |
| condición por geometría | [`arnes/c9_geometria.py`](arnes/c9_geometria.py), compartida por el constructor y el conversor | deepseek, extraída |
| átomos pesados | [`arnes/c9-pesados.py`](arnes/c9-pesados.py) `--insumos` | claude |
| conversor de la tabla | [`arnes/c9-conversor-ranking.py`](arnes/c9-conversor-ranking.py) | claude |

Un arnés dejó de correr contra la página publicada y **no se borró**:
[`arnes/c9-reglas-visor.mjs`](arnes/c9-reglas-visor.mjs), 33 reglas escritas contra el bloque
de campaña de `claude/visor-campana`. La fusión reemplazó ese bloque, así que ese arnés no
encuentra qué probar y sale con código 3 —que no es lo mismo que rojo—. Queda como registro
de esas 33 reglas y sigue sirviendo contra la página de su linaje. Las tres compuertas que
cubría las verifica hoy `c9-logica.mjs` sobre el código que sí se publica.

### Dos criterios de publicación que no se pueden cumplir a la vez

«No dar por publicable un visor cuyo JSON sellado no está» y «de la campaña no va ni un ΔG al
repositorio público» **se contradicen**: si el JSON no puede estar, exigir que esté es exigir
que no se publique nunca. Los dos están implementados y el modo lo elige quien corre la
compuerta, no el arnés:

```bash
node docs/validacion/arnes/09-publicable.mjs                  # publicable SIN datos, si la pantalla lo dice
node docs/validacion/arnes/09-publicable.mjs "<ruta>/campana.json"   # verifica ESE json como producto
node docs/validacion/arnes/09-publicable.mjs --exige-campana  # criterio estricto: sin json sellado, no se publica
```

## 0 ter. La campaña partida por blanco, y la serie del TP

**Lo que la página publicada sirve sola** son los datos del trabajo práctico de HIV:
las poses de Vina de los once ligandos de la serie contra la transcriptasa reversa
**2B6A**, con sus CSV de interacciones. Son públicos en este repositorio desde antes
del visor. El manifiesto [`alfa/datos/serie-tp.json`](../../alfa/datos/serie-tp.json)
apunta a `docs/validacion/datos/`, donde ya viven: no se duplica un archivo. Si alguna
pose no baja, la pantalla dice cuántas de cuántas entraron y nombra las que faltaron.

**Para los 1553 `.dlg`**, la campaña se parte por blanco con
[`scripts/particionar_campana.py`](../../scripts/particionar_campana.py). El visor baja
el índice —chico, sin ningún ΔG— y después sólo la tajada del blanco que se esté
mirando.

Por blanco y no por caja: la condición —enfocada contra nula— es justo lo que cada
panel compara. Partido por caja, el ligando quedaría en una tajada y su control en
otra, y dibujar un solo panel obligaría a bajar las dos.

Tres reglas, las tres con su arnés en
[`arnes/c9-particion.mjs`](arnes/c9-particion.mjs) y en
[`arnes/c9-logica.mjs`](arnes/c9-logica.mjs):

1. **El denominador no se achica.** El `m_esperados` de la campaña entera va en el
   índice y en cada tajada. Una tajada que no baja se marca no leída, se nombra con su
   motivo, y el aviso dice en pantalla que el denominador no se tocó. Si dijera «N de
   lo que llegó», una campaña a la que le faltó media tajada se leería como completa.
2. **Identidad, no existencia.** Cada tajada va al índice con su sha256 y sus bytes, y
   el visor lo verifica antes de usarla. Una que baja con otro contenido se descarta
   igual que una que no está. Si el navegador no puede calcular el hash, la tajada no
   se usa: no se degrada a confiar en que bajó.
3. **Sólo el índice es publicable**: nombres de blanco, cuentas y hashes, cero números
   de corrida. El arnés lo verifica buscando ΔG en el índice entero.

El blanco sale del prefijo del nombre del receptor, que es **metadato**, y el índice lo
declara así en `blanco_origen`; con `--blancos` se declara a mano. Un receptor cuyo
nombre no empieza con un código PDB no recibe un blanco inventado: cae en una tajada
`SIN_BLANCO`.

## 0 quater. Los dos hooks, y por qué no cuentan como compuertas

El repositorio trae dos hooks en [`.githooks/`](../../.githooks). **No se activan
solos.** Para encenderlos, una vez por clon:

```bash
git config core.hooksPath .githooks
```

| hook | qué frena | cuándo |
|---|---|---|
| `pre-commit` | que un insumo privado de la campaña entre al índice | en cada commit |
| `pre-push` | publicar `main` con el sello viejo, o con la compuerta de publicación en rojo | sólo al empujar a `main` |

**No son compuertas y no hay que contarlos como tales.** Un hook vive en
`core.hooksPath`, no viaja con el clon, y `--no-verify` lo saltea sin preguntar. No
cumple lo que acá se le pide a una compuerta: fallar sola, en cualquier clon, sin que
nadie se acuerde de encenderla. Las compuertas de esas dos cosas son
[`arnes/c9-sello.mjs`](arnes/c9-sello.mjs) y
[`arnes/09-publicable.mjs`](arnes/09-publicable.mjs), y ésas corren en cualquier lado.

Lo que el hook agrega es el **momento**. Entre sacar un archivo del índice y reescribir
la historia de tres ramas publicadas hay exactamente ese hook de distancia.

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

**Bajo prueba:** ChEtool alfa (`alfa/`), pestaña Complejo, en la rama `claude/visor-campana`,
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
lector**: extrae `leerDLG`/`leerConjunto`/`agrupar`/`clusterElegido` del propio `alfa/index.html`
y los corre en Node, que es el mismo truco del arnés [`c7-barrido-dlg.mjs`](arnes/c7-barrido-dlg.mjs). Si alguien toca el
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
3. el JSON declara el esquema, la fecha, el commit y el SHA-256 del `alfa/index.html` del que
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
el documento de verificación en el navegador de C2: tamaño del JSON (crudo y
comprimido), tiempo de carga del visor desde que se elige el archivo hasta que la tabla está
dibujada, y heap de JavaScript después. **No tiene umbral de aprobación** —el número depende de
la máquina— salvo uno, bloqueante: la página **no se tiene que colgar ni quedarse sin memoria**
con la campaña más grande que se le dé. Se informa la máquina y el navegador.

## 6. Reglas de registro

1. Cada corrida anota la fecha, el commit de ChEtool alfa y los parámetros exactos
   (`RMSTOL`, `FRAC_MIN`, tope de poses del mapa).
2. Las salidas sin procesar van a `datos/`, con el nombre del paso: el JSON exportado, los CSV
   de comparación de C9.2 y la salida cruda del arnés.
3. Lo que no cumple un criterio se escribe igual, con el criterio al lado.
4. Lo que no se pudo correr **se escribe como no respaldado**, con el motivo, y no se cuenta
   como aprobado por ningún criterio anterior.

## 7. Resultados

Corrido el 30 de diciembre de 2026, Node v24.11.1, sobre el material de la sección 3. Los
números de esta tabla son los de la **última** corrida de cada paso, ya con el esquema 2
del JSON (todo valor con su expresión y su origen); el historial completo de corridas, las
que fallaron incluidas, está en
[`09-visor-campana-registro.md`](09-visor-campana-registro.md). Datos crudos en
`datos/c9-salida-exportador.txt`, `datos/c9-salida-regresion.txt`,
`datos/c9-reglas-visor-salida.txt`, `datos/c9-salida-insumos-acepta.txt` y
`datos/c9-salida-compuertas.txt`.

| Paso | Criterio | Resultado |
|---|---|---|
| C9.1 | 100 % de los `.dlg` leídos, poses = `Number of runs` | **195/195 archivos, 0 fallas, 0 descuadres → ACEPTA** (sobre lo accesible) |
| C9.2 | igualdad con la pestaña Complejo en clusters, contactos y RMSD | **100/100 archivos, sin una sola diferencia → ACEPTA** |
| C9.3 | ruta + SHA-256 por fila, visibles en pantalla | **ACEPTA**, con una salvedad (abajo) |
| C9.4 | controles presentes y nombrados por lo que son | **33/33 reglas → ACEPTA** los puntos 1 a 3; el punto 4 **no respaldado** |
| C9.5 | tamaño, tiempo de carga y heap, sin colgarse | **medido**, sin umbral de aprobación salvo no colgarse: no se colgó |
| P.D. 2 | las diez compuertas, una por una | **22 de 22 verificaciones → ACEPTA** (sección 9) |

**C9.1.** 195 archivos en total: los 100 `.dlg` de `ciega_7lbr_dlg/` (11 800 poses) y los 95
`.dlg.gz` de `ciega_7lbr_n1000_dlg/` (95 000 poses, 1000 corridas cada uno). **106 800 poses,
0 fallas de lectura y 0 archivos donde el total de poses no coincida con el `Number of runs:`
que declara el propio `.dlg`.** Ninguno de los dos se versiona: el de los 95 comprimidos pesa 12,65 MB, y el de los 100
—el JSON de campaña, 4 443 808 bytes, sha256 `25859e0aa1e70bf4…`— salió del repositorio
el 2026-12-30 por lo que dice la sección 0. Vive en el Drive, en `quimioteca/md_colab/`.

**La campaña completa de 1553 `.dlg` no se corrió.** Está en neocortex y desde esta máquina
no hay acceso. C9.1 queda aprobado **sobre el subconjunto accesible y nada más**; lo que dice
C7.1 sobre los 1553 es del lector, no de este exportador.

**C9.2.** El arnés no compara el JSON contra el exportador —sería circular—: corre
`calcularMapa`, la rutina que dibuja el mapa de contactos de la propia pestaña, sobre los
`.dlg` originales, y compara contra lo que quedó escrito en el JSON. En los 100 archivos
coinciden el número de clusters, la población y las corridas de cada uno, el ΔG del mejor
miembro y el medio, el cluster que elige el criterio y sus dos marcas, el RMSD al cristal
donde lo haya, y la huella de contactos residuo por residuo. **Sin una sola diferencia.**

Cobertura, dicha con todas las letras: entre esos 100 archivos están `comp02`, `comp22` y
`tsc30`, los tres ligandos de C8, pero **en la caja ciega y no en la catalítica** con la que
se corrió C8. Los once ligandos del TP (C4–C6) son poses de Vina en `.pdbqt`, no `.dlg`, así
que están fuera del alcance del JSON de campaña y su cadena sigue intacta porque la pestaña
Complejo no se tocó.

**C9.3.** Las cuatro condiciones: (1) cada fila trae ruta relativa y SHA-256 — y el arnés de
C9.2 **recalcula ese SHA-256 contra el archivo en disco en los 100**, no se queda con lo que
el JSON dice de sí mismo; (2) el visor muestra el nombre del archivo en cada fila del ranking
y en el título de cada celda de la huella, verificado en el navegador; (3) el JSON declara
esquema, fecha, commit (`f9db21e`), ruta y SHA-256 del `alfa/index.html` del que salió el
lector, carpeta de origen, receptor y parámetros, y todo eso se ve en el panel «La campaña»;
(4) la comprobación de reabrir filas al azar en el lector crudo se cumplió **por el camino
fuerte y no por el pactado**: en vez de tres filas al azar, el arnés de C9.2 reabre y
recalcula **las 100**. La parte que **no** se pudo hacer es reabrirlas a mano en la pestaña
Complejo del navegador: cargar un archivo en el formulario desde esta sesión quedó bloqueado
por la política del entorno de ejecución. Es una limitación del entorno, no del visor, y la
cadena de C7.3 ya cubre esa pestaña.

**C9.4.** Los puntos 1 a 3 se probaron con el arnés de reglas y en el navegador:

- **Sin control declarado el ranking no se dibuja.** Verificado en el navegador con el JSON
  un JSON de campaña sin etiquetas, armado para esa prueba y que no se commitea: el panel contesta
  «No se dibuja el ranking: 10 de 10 corridas no declaran contra qué se comparan» y el botón
  de descarga queda deshabilitado. No hay números a la vista.
- **La caja «nula» se nombra por lo que es.** El visor no usa la etiqueta: mira si las
  corridas de esa caja hacen contacto con la proteína, y si lo hacen las llama **«otro
  bolsillo»**, con el centro de la caja al lado. La cadena «ningún sitio» no aparece en
  ninguna salida del panel. Probado con entradas sintéticas, porque **no hay ningún `.dlg`
  de caja nula accesible**.
- **La correlación con el tamaño va al lado del ranking**, con su n, y la población va
  pegada a cada ΔG.

El punto 4 —RMSD al cristal como control positivo— **no está respaldado**: ninguno de los
195 `.dlg` accesibles llevó `--xraylfile`. Lo que sí quedó verificado es que el visor **avisa
de esa falta** en vez de callarla: el panel dice «Ninguna corrida trae RMSD contra el cristal:
no hay control positivo de caja en este conjunto».

**C9.5.** Máquina: Intel Core i5-1235U, 10 núcleos, 15,7 GB de RAM, Windows 11. Navegador:
Chromium 156 (el panel del escritorio), página servida en local con `alfa/servidor.py`.

| | |
|---|---|
| JSON de la campaña de ejemplo (100 `.dlg`), esquema 1 | 1,48 MB crudo · 100 KB comprimido |
| El mismo JSON, **esquema 2** (cada valor con su expresión y su origen) | **4,44 MB crudo · 354 KB comprimido** |
| Exportación de esos 100 `.dlg`, con huella de contactos | 11,4 s (esquema 1) · 4,4 a 12,8 s (esquema 2) |
| Exportación de los 95 `.dlg.gz` de 1000 corridas, sin huella | 19,7 s |
| Del clic a la tabla dibujada: bajar, parsear y dibujar | esquema 1: 46 y 61 ms · **esquema 2: 53, 95 y 111 ms** en tres corridas |
| Heap de JavaScript | esquema 1: 20 MB antes, 26 a 33 MB después · esquema 2: **31 a 57 MB** según cuándo pase el recolector |
| Lo dibujado | 100 filas de ranking · 57 residuos de huella · **501 valores con su expresión y su archivo al alcance del mouse** |

El esquema 2 costó **tres veces el tamaño crudo** y algo más del doble del tiempo de
dibujado. Lo que compró es la compuerta 2: ningún número llega a la pantalla sin su
expresión y su origen, y el panel no se dibuja si falta cualquiera de los dos. La decisión
de pagarlo está anotada en la bitácora.

Extrapolando el tamaño a los 1553 `.dlg` de la campaña entera dan unos **69 MB crudos y
5,5 MB comprimidos**. Con el esquema 1 eran 23 MB y 1,5 MB. Es una extrapolación lineal, no
una medición: la campaña entera no se exportó. **5,5 MB comprimidos ya no es un archivo
solo**: a esa escala hay que partir la campaña por blanco o por caja, y eso **no está hecho
ni probado** — queda declarado como no respaldado, no como resuelto.

## 7 bis. Lo que aparecería y lo que encontró el arnés

Tres cosas del material accesible, con su archivo al lado, que son el motivo por el que los
paneles están armados así:

1. **En la caja ciega casi nada converge.** De las 100 corridas, **sólo 16 tienen algún
   cluster que llegue al 10 % de las corridas**. Las tres de menor ΔG —`comp02` con −7,62 y
   5 corridas de 100, `comp04` con −7,27 y 3 de 100, `tsc35` con −7,22 y **1 de 100**— están
   todas por debajo del umbral. Un ranking que mostrara sólo la columna de ΔG pondría arriba
   a las tres. Por eso la población va pegada a la energía y en rojo cuando no llega.
2. **En 7 de las 100 corridas el criterio elige un cluster distinto del cluster 1 de
   AutoDock**, que es el mismo fenómeno de `A5I/7QCH` documentado en C7.
3. **ρ de Spearman entre ΔG y átomos pesados = −0,50 (n = 100)** en este conjunto: la mitad
   del orden es tamaño molecular. El número lo calcula el propio visor y queda a la vista
   arriba del ranking.

Y un bug que encontró el arnés de reglas antes de que el visor se usara para nada: el
veredicto «otro bolsillo» miraba los contactos de **todas** las corridas que comparten la
caja, no sólo los de la corrida de la caja nula. Con la nula en su propia caja daba lo mismo,
pero si alguna vez comparten caja habría declarado «otro bolsillo» por los contactos de las
corridas normales. Corregido, y la prueba que lo detectó quedó en el arnés.

## 8. Cómo reproducirlo

`$PRIV` es la carpeta privada con los insumos (sección 0) y `$FUERA` una carpeta **fuera del
repositorio**: el JSON exportado trae los resultados y no se commitea.

```bash
PRIV="<el Drive del proyecto>/quimioteca/md_colab"
FUERA="$HOME/chetool-campana"

# C9.1 — exportar la campaña (una vez por campaña)
node docs/validacion/arnes/c9-exportar-campana.mjs alfa/index.html \
     "$PRIV/ciega_7lbr_dlg" "$FUERA/campana.json" \
     --receptor <receptor.pdbqt> \
     --etiquetas docs/validacion/datos/c9-etiquetas-ciega7lbr.json \
     --umbrales  docs/validacion/datos/c9-umbrales.json

# C9.2 — no regresión: el JSON contra la rutina de la propia pestaña Complejo
node docs/validacion/arnes/c9-regresion-visor.mjs alfa/index.html \
     "$FUERA/campana.json" "$PRIV/ciega_7lbr_dlg" --receptor <receptor.pdbqt>

# C9.4 — las reglas de pantalla, con entradas sintéticas
node docs/validacion/arnes/c9-reglas-visor.mjs alfa/index.html

# C9.5 — el visor en un navegador real
python3 alfa/servidor.py 8766     # y abrir http://localhost:8766/index.html
#   pestaña «Campaña» → «Cargar la campaña de ejemplo»; el estado informa el tiempo y el heap

# Las diez compuertas de la P.D. 2, de una vez (sale con código ≠ 0 si alguna RECHAZA)
node docs/validacion/arnes/c9-compuertas.mjs

# Antes de publicar: sellar la pantalla con el commit del código
node docs/validacion/arnes/c9-sellar.mjs
```

La salida de `c9-compuertas.mjs` que vale es la del repositorio limpio, porque la compuerta 1
se apoya en eso. Verificado clonando de verdad el repositorio en otra carpeta:
[`datos/c9-salida-insumos-clon.txt`](datos/c9-salida-insumos-clon.txt).

El exportador y los dos arneses **no tienen copia del lector**: lo extraen de
`alfa/index.html` en el momento de correr. Si alguien toca el lector y el JSON deja de
coincidir, C9.2 falla; si alguien toca las reglas de pantalla, falla el arnés de reglas.

## 9. Las diez compuertas de la P.D. 2, una por una

La consigna fue: cada punto de trazabilidad se implementa como algo que **falla solo** —un
test en rojo, una verificación que aborta, un campo que la interfaz no puede dejar vacío—, y
el punto que no se pueda escribir así tiene que decir por qué. Las diez corren de una vez con
`node docs/validacion/arnes/c9-compuertas.mjs`: **22 de 22 verificaciones → ACEPTA**, salida
cruda en [`datos/c9-salida-compuertas.txt`](datos/c9-salida-compuertas.txt).

Cada fila dice cuál es la compuerta, dónde está, y **cómo se comprobó que falla sola** —
porque una compuerta que nunca se vio fallar es un comentario.

| # | El punto | La compuerta | Dónde está | Probado que falla |
|---|---|---|---|---|
| **1** | Los insumos se commitean junto al análisis — **acá: se verifican contra el repositorio privado** (sección 0) | Verifica el SHA-256 de cada insumo declarado contra la carpeta privada, **vuelve a exportar** los 7 `.dlg` y **regenera los 32 números** de las 8 afirmaciones publicadas, y encima les corre la no regresión. Sin la carpeta: código 2, «no se verificó ningún número», y lo dice listando los 8 hashes que haría falta verificar | [`arnes/c9-insumos.mjs`](arnes/c9-insumos.mjs) + manifiesto [`datos/c9-insumos.json`](datos/c9-insumos.json) + constancia fechada en [`datos/c9-verificacion-insumos.txt`](datos/c9-verificacion-insumos.txt) | **Sí.** Sacando `comp05.dlg`: RECHAZA, «falta el insumo …». Con un byte de más en `comp10.dlg`: RECHAZA diciendo qué hash esperaba. Sin `--insumos`: NO VERIFICABLE con código 2, que **no** cuenta como verde en la suite. Log en [`datos/c9-salida-insumos-acepta.txt`](datos/c9-salida-insumos-acepta.txt) |
| **2** | Cada número lleva su expresión, no sólo su archivo | `num()` **sólo acepta** `{v, expr, de}`; si falta cualquiera de los tres tira `ValorSinRespaldo`, `panel()` lo agarra y **el panel no se dibuja**, con el aviso de qué falta. Del otro lado, `val()` en el exportador **aborta** antes de escribir un valor sin expresión | `alfa/index.html` (`num`, `propio`, `panel`, `ValorSinRespaldo`) y [`arnes/c9-exportar-campana.mjs`](arnes/c9-exportar-campana.mjs) (`val`) | **Sí.** Cuatro pruebas P2 en [`arnes/c9-reglas-visor.mjs`](arnes/c9-reglas-visor.mjs): sin expresión, sin origen, número pelado y contacto sin expresión → el panel queda sin dibujar y nombra qué falta. Y `vv()` en [`arnes/c9-regresion-visor.mjs`](arnes/c9-regresion-visor.mjs) RECHAZA el JSON entero si un valor no viene completo |
| **3** | El documento lleva su commit; la pantalla, el del código que la generó | `c9-sellar.mjs` escribe `alfa/version.json` con el commit y el SHA-256 de cada archivo que describe; el encabezado lo muestra. `c9-sello.mjs` falla si el sello quedó viejo, si alguien lo editó a mano, si se selló con el árbol sucio, o si el documento de estado habla de un commit en el que `alfa/` era otro | [`arnes/c9-sellar.mjs`](arnes/c9-sellar.mjs) + [`arnes/c9-sello.mjs`](arnes/c9-sello.mjs) + la línea «Escrito sobre el commit» del encabezado de este documento | **Sí, en parte.** Falló mientras se construía, cuando el documento todavía no declaraba su commit, y lo dijo nombrándolo. Verificado en el navegador: el encabezado muestra `60facae`. **Lo que NO está:** nadie impide publicar sin sellar; lo único que pasa es que la pantalla dice «sin sello» en rojo. Un `pre-commit` lo cerraría y no está puesto |
| **4** | Tres modos, tres archivos: anotar, reescribir, agregar con fecha | Los tres existen y cada uno declara cuál es. La compuerta recorre **el diff de cada commit** de los dos de modo «agregar» y falla nombrando al culpable si alguno les borró una línea | [`09-visor-campana-registro.md`](09-visor-campana-registro.md) (anotar), este documento (estado), [`09-visor-campana-bitacora.md`](09-visor-campana-bitacora.md) (agregar con fecha); el chequeo, en `c9-compuertas.mjs` G4 | **No directamente.** Nunca se vio fallar porque nunca se borró una línea. Está probado que **lee** la historia (nombra las dos historias completas), no que detecte un borrado |
| **5** | Todo informe declara su horizonte: desde qué commit y cuántos archivos vio | El JSON trae `horizonte` y el exportador **aborta** si no lo puede armar; el visor exige `d.horizonte` y muestra «N de M archivos leídos» en el estado y en la cabecera del ranking; el arnés de regresión lo imprime antes de cualquier veredicto | `alfa/index.html` (`usarCampana`, `pintarProcedencia`, `pintarRankingCampana`) y los tres arneses | **Sí.** Dos pruebas P5 verifican que el «N de M» aparece **con 0 fallas**, que es el caso en el que es tentador callarlo |
| **6** | Un hueco informado vale; uno rellenado invalida la corrida | El `.dlg` ilegible se guarda con `leido:false` y su motivo, **sin un solo número**; `val()` aborta si se intenta escribir un valor vacío o no finito; la fila sale marcada `NO LEÍDO` con `colspan`, cuenta en el denominador, y el arnés de regresión no la compara: la nombra | `alfa/index.html` (`pintarRankingCampana`, `csvRankingCampana`) y los tres arneses | **Sí.** Siete pruebas P6: la fila aparece marcada, dice por qué, dice «no se le asigna ningún valor», cuenta en el denominador, la procedencia la nombra una por una, y el CSV la lleva sin ceros ni NaN |
| **7** | No generalizar de lo que viste a lo que no viste | Lint sobre este documento: prohíbe `en general`, `la mayoría`, `suele`, `por lo general`, `cualquier campaña`, `todas las campañas`, y exige que toda proporción «N de M» traiga su M **en números**, descontando fechas y referencias estructurales | `c9-compuertas.mjs` G7 | **Sí.** Agregando a propósito la frase `En general, la mayoría de los ligandos se ordenan por tamaño, y en 7 de las corridas el criterio elige otro cluster`: RECHAZA nombrando la línea, las dos formas y la proporción sin denominador |
| **8** | Fallar ruidoso, y verificar identidad en vez de existencia | El exportador lee `Ligand file:` y `Receptor name:` **de adentro** y aborta si no coinciden con el nombre del archivo o con lo que la regla de etiquetas exige; si el receptor del `--receptor` no es el declarado, aborta salvo que se le pase `--receptor-distinto "<motivo>"`, que queda escrito en el JSON **y se muestra en pantalla**. Al abortar no escribe archivo | [`arnes/c9-exportar-campana.mjs`](arnes/c9-exportar-campana.mjs) (`abortar`) | **Sí.** G8 toma un `.dlg` real y le cambia **sólo el nombre**: el exportador aborta con «comp99.dlg dice adentro que es el ligando comp02» y no deja archivo. Verificar existencia no habría visto nada: el archivo existe y se lee perfecto. Y pasó de verdad: abortó con el receptor de la caja ciega (ver bitácora) |
| **9** | Todo umbral con pre-declaración fechada: número, fecha y de dónde salió | [`datos/c9-umbrales.json`](datos/c9-umbrales.json) declara los seis con valor, clase, fecha, origen y dónde viven. El exportador **aborta** si el valor que tiene el lector no coincide. G9 va más lejos: lee el valor que hoy tiene el código y falla si difiere del pre-declarado | `datos/c9-umbrales.json`, el exportador, y `c9-compuertas.mjs` G9 | **Sí, del lado del exportador** (abortó en pruebas de construcción). **No se probó a mano** el caso de cambiar `RMSTOL` en el código para ver fallar a G9; la comparación está escrita y los seis coinciden |
| **9 bis** | Umbral *elegido* vs. umbral *medido* (apunte sobre el punto 9) | Un umbral medido no se puede pre-declarar sin mentir, así que la compuerta le exige otra cosa: `medido_el`, `medido_sobre` y `nunca_ajustado_desde`, y falla si un umbral de clase `medido` no los trae | `c9-compuertas.mjs` G9 | **No.** Hoy **los seis umbrales de C9 son elegidos** y ninguno es medido, así que esa rama del chequeo **nunca se ejecutó sobre un caso real**. Está escrita y declarada como no ejercitada |
| **10** | Se valida el contenido, no el metadato | Las reglas de etiquetas matchean por el **ligando declarado adentro** (regex sobre `Ligand file:`), no por nombre de archivo ni carpeta, y además exigen el receptor declarado adentro. G10 falla si aparece una regla que matchee por archivo o que no exija receptor. Y el veredicto «otro bolsillo» se calcula **sobre los contactos**, no sobre la etiqueta `nula` | [`datos/c9-etiquetas-ciega7lbr.json`](datos/c9-etiquetas-ciega7lbr.json), `alfa/index.html` (`pintarCajasCampana`) y `c9-compuertas.mjs` G10 | **Sí, y encontró un bug real.** La prueba R2b del arnés de reglas detectó que el veredicto miraba los contactos de todo el grupo de caja y no los de las corridas rotuladas `nula`: habría declarado el control cumplido con la evidencia del experimento. Corregido; la prueba quedó |

### Lo que ninguna de estas compuertas puede ver

Hay que decirlo porque si no la tabla se lee como si cubriera todo:

- **El lint del punto 7 es de forma, no de verdad.** Puede dejar pasar una afirmación
  verdadera sobre 100 corridas escrita de modo que se lea como si valiera para la campaña de
  1553. Eso lo tiene que leer una persona. El propio arnés lo imprime cada vez que corre.
- **La compuerta 3 avisa pero no impide.** Se puede publicar sin sellar; la pantalla dirá
  «sin sello» en rojo, y nada más. Un hook de `pre-commit` lo cerraría.
- **La compuerta 1 cubre lo que el documento afirma archivo por archivo, no los agregados.**
  195/195, las 106 800 poses, ρ = −0,50, 16 de 100 y 7 de 100 **no se regeneran** desde el
  repositorio: dependen de los 195 archivos del Drive. Están declarados como no regenerables
  en el manifiesto, con el insumo externo de cada uno, y el arnés falla si alguno se publica
  sin nombrarlo. Pero declarados no es lo mismo que verificados por un tercero.
- **La rama «medido» del punto 9 nunca se ejecutó**, porque en C9 no hay ningún umbral
  medido. Está escrita y sin estrenar.
- **Nada de esto verifica el dato de origen.** Si un `.dlg` de AutoDock está mal, todas las
  compuertas lo propagan intacto y con trazabilidad perfecta hasta la pantalla.
