# ChEtool presenta la campaña completa — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que ChEtool muestre la campaña entera —1725 corridas, dos blancos, cinco vistas, los dos paneles diciendo lo que corresponde— publicada en GitHub Pages y regenerable desde un clon limpio.

**Architecture:** Una rama de integración toma como base la página de `alfa/vistas-campana` (las cinco vistas, la carga de las 1725) y le porta de `claude/visor-campana` el sello, el horizonte y la suite de las diez compuertas; el directorio queda `alfa/` con `beta/index.html` redirigiendo. Encima se arregla la regeneración, se completan los dos paneles y se parte el JSON por blanco.

**Tech Stack:** HTML/JS sin compilación (3Dmol.js, Webina 1.0.5, OpenBabel wasm), Python 3 para los conversores, Node 20 para los arneses, `coi-serviceworker.js` para COOP/COEP en hosting estático.

**Spec:** `docs/superpowers/specs/2026-12-30-campana-completa-design.md`

## Enmienda del 2026-12-30 — los datos salieron del repositorio

Posterior al issue #5. Este repositorio es público y los resultados de la campaña no se
publican todavía: salieron del historial los 7 `.dlg`, el `campana-ciega7lbr.json`, y de la
otra rama el `ranking.csv`. **Al repositorio va el código y el hash; el contenido, no.**

Qué cambia, tarea por tarea:

- **Todo arnés que necesite insumos toma `--insumos <carpeta privada>`** y tiene tres
  veredictos: 0 ACEPTA, 1 RECHAZA, 2 NO VERIFICABLE ACÁ. El 2 **no cuenta como verde**. Ya
  está hecho para `c9-insumos.mjs` y `c9-compuertas.mjs` (19 de 21 sin insumos, código 2;
  22 de 22 con insumos, código 0).
- **Tarea 2:** `ranking.csv` y los `_gridbox.txt`/`centroides.json` no están en el
  repositorio. La prueba de regeneración corre contra la carpeta privada, no contra un
  `git archive`. **El bug no cambia:** el conversor deriva la caja nula leyendo
  `<base>_receptor.pdbqt` en vez del `centroides.json`, y 569 de 1725 filas salen sin caja.
- **Tarea 4:** el `quimioteca95_pdbqt_cm5.tar.gz` **no se commitea**. Va su sha256 al
  manifiesto y el conteo se verifica contra la copia privada. El cotejo contra los `.dlg`
  también pasa a ser con `--insumos`.
- **Tarea 6:** el código que parte y el **formato** del índice se commitean; las tajadas, no:
  son resultados. El índice de ejemplo que sí puede viajar es uno con el horizonte y los
  hashes, sin corridas adentro.
- **Tareas 1 y 8 — lo que el plan no contemplaba.** `alfa/datos-campana/campana.json` son
  **1725 ΔG**: con el criterio nuevo tampoco va al repositorio público. O sea que la página
  publicada en Pages queda **sin datos**, como herramienta a la que cada uno le carga su
  archivo. Eso cumple «que la página ande servida desde un hosting estático», pero no
  «presentar la campaña» a quien abra la URL. **Pregunta abierta al jefe de trabajos
  prácticos, planteada en el issue #5**: o se libera un subconjunto chico y explícito, o la
  página se publica sin datos. Las dos sirven para el particionado; cambia qué se commitea.
  Hasta que haya respuesta, las tareas 1 a 7 se hacen igual y la 8 publica sin datos.
  **Respondida el 2026-12-30: ver la enmienda 2.**

## Enmienda 2 del 2026-12-30 — qué carga Pages, y de dónde sale la condición

La pregunta abierta de la enmienda 1 la contestó el jefe de trabajos prácticos. **No se libera
ningún subconjunto de la campaña.** Textual: «De la campaña no va ni un ΔG».

- **Qué carga Pages:** los datos del **TP de HIV**, que ya eran públicos antes del visor —el
  receptor `2B6A` y los once ligandos de la serie con sus poses y sus CSV, que ya están en
  `alfa/datos/` y `docs/validacion/datos/`—. Nada de la campaña.
- **Las cinco pestañas de campaña abren vacías**, cada una con una línea que dice **qué archivo
  espera** y un botón para cargarlo. **Nada de marcos en blanco**: una pestaña que no puede
  dibujar dice por qué, no muestra un recuadro vacío. Quien tiene la campaña arrastra su
  `campana.json` desde su máquina.
- **Los insumos no vuelven ni por accidente:** `7LBR_PLpro_cat_receptor.pdbqt`, los `.dlg` y
  el `campana.json` quedan en `.gitignore` (hecho el 2026-12-30) o fuera de la carpeta del
  repositorio. Volver a meterlos deshace el rewrite.
- **Tarea 6 — la condición de cada corrida sale del constructor de `deepseek/visor-campana`:**
  aparea **por contenido** con tolerancia **0,011 Å** y deriva la caja nula **por geometría**.
  **No se escribe una tercera implementación.** Eso reemplaza lo que la tarea 2 llamaba «el
  bug del conversor»: el arreglo es usar el constructor que ya existe, no parchar el que
  deriva la caja leyendo `<base>_receptor.pdbqt`.
- **Tarea 8** deja de estar bloqueada: publica con los datos del TP y las pestañas de campaña
  vacías y explicadas.

---

## Global Constraints

- Todo valor en pantalla es `{número, expresión, origen}`; sin expresión u origen el panel no se dibuja y la prueba falla.
- Ningún hueco se rellena: un dato ausente se cuenta, se nombra y se muestra como ausente. Nunca cero, NaN ni el vecino.
- Todo archivo que alguna compuerta hashee se declara `-text` en `.gitattributes`.
- Ningún número en un documento sin su archivo crudo **declarado por sha256 en el manifiesto**; el archivo vive del lado privado (issue #5, 2026-12-30).
- Ningún archivo que traiga números de corridas entra al repositorio público: ni `.dlg`, ni JSON derivado, ni CSV de ranking.
- El canal es **ChEtool alfa**; el directorio servido es `alfa/`; `beta/index.html` redirige.
- COOP/COEP: `alfa/servidor.py` en local, `alfa/coi-serviceworker.js` en estático. Sin `SharedArrayBuffer` Webina no arranca y el síntoma no es un 404.
- Umbrales: población mínima `0.10`, `RMSTOL 1.0 Å`, pre-declarados en `docs/validacion/datos/c9-umbrales.json`. Un umbral nuevo se pre-declara con fecha y origen antes de ver los datos.
- Tres modos, tres archivos: `09-visor-campana.md` se reescribe, `09-visor-campana-registro.md` se anota, `09-visor-campana-bitacora.md` se agrega con fecha.
- Los números de este plan salen de mediciones del 2026-12-30 sobre `ranking.csv` sha256 `6286c844dca9acda2dc86b9d5b5deb6c87616a26718e37cf5ee3dae4b964cb3b`. Ninguno se reescribe sin volver a medir.

## Review Focus

Entradas que la spec implica y que ninguna tarea ejercitaría por su cuenta. Cada una tiene su prueba asignada abajo.

1. **Un ligando sin pdbqt en la biblioteca** (los 2 `_deep`): la corrida tiene que aparecer en la tabla con el conteo marcado ausente, no desaparecer del panel ni contarse en el ρ. → Tarea 5, paso 1.
2. **Una tajada que no baja** (404 o JSON roto): el horizonte tiene que seguir diciendo el M de la campaña y marcar esa tajada como no leída, no reducir el denominador. → Tarea 6, paso 6.
3. **Un `campana.json` sin `media_dg`** (el archivo viejo, que la cátedra puede tener guardado): el panel tiene que decir qué falta y los otros cuatro tienen que dibujarse igual. → Tarea 3, paso 1.
4. **Un receptor `_null` sin entrada en `centroides.json`**: la caja no se deriva y la corrida se marca sin caja; no se copia la caja real ni se inventa un centroide. → Tarea 2, paso 5.
5. **Un desacuerdo entre el conteo del pdbqt y el del `.dlg`**: se informan los dos números y se nombra el ligando; no se elige uno ni se promedia. → Tarea 4, paso 5.

---

### Task 1: La página fusionada

**Files:**
- Create: rama `claude/campana-completa` desde `claude/visor-campana`
- Modify: `alfa/index.html` (pasa a ser la página de `alfa/vistas-campana`, con lo portado)
- Create: `alfa/vistas/{cajas,nombres,poses,sitio,candidatos}.html`, `alfa/vistas/visor3d.js`, `alfa/vistas/datos.json`
- Create: `alfa/datos/{PLpro_7LBR,3CLpro_6W63}.pdbqt`, `alfa/datos-campana/**`
- Modify: `.gitattributes`, `README.md`, `index.html`, `app/index.html`
- Test: `docs/validacion/arnes/c9-arbol-fusionado.mjs`

**Interfaces:**
- Consumes: nada.
- Produces: el árbol que todas las tareas siguientes modifican. `alfa/index.html` expone `window.camp = {datos, receptores, abierto, actual}` y las funciones `campPintar()`, `campPintarCrudo()`, `campNum(v)`, `campValor(lig, nombre)`, `campRho()`.

- [ ] **Step 1: Escribir el arnés que verifica el árbol**

`docs/validacion/arnes/c9-arbol-fusionado.mjs`: falla nombrando cada incumplimiento.

```js
// existe y es la página de las cinco vistas
assert(/data-p="campana"/.test(alfa) && ['cajas','sitio','poses','candidatos'].every(p => alfa.includes(`data-p="${p}"`)));
// las cinco vistas están servidas desde alfa/, no desde beta/
for (const v of ['cajas','nombres','poses','sitio','candidatos']) assert(existe(`alfa/vistas/${v}.html`));
// beta/ no sirve nada más que el redirect
assert(archivosDe('beta').join() === 'beta/index.html');
assert(/location\.replace\('\.\.\/alfa\/'/.test(beta));
// lo portado está
assert(/id="sello"/.test(alfa) && /version\.json/.test(alfa));
// las dos suites conviven
assert(existe('docs/validacion/arnes/09-exportador.py') && existe('docs/validacion/arnes/c9-compuertas.mjs'));
```

- [ ] **Step 2: Correrlo y verlo fallar**

Run: `node docs/validacion/arnes/c9-arbol-fusionado.mjs`
Expected: RECHAZA, nombrando `alfa/vistas/` ausente.

- [ ] **Step 3: Crear la rama y traer el otro linaje**

```bash
git checkout -b claude/campana-completa claude/visor-campana
git merge --no-commit --no-ff origin/alfa/vistas-campana
```

- [ ] **Step 4: Resolver, moviendo a `alfa/` todo lo que el otro linaje puso en `beta/`**

`beta/index.html` del otro linaje pasa a ser `alfa/index.html`; `beta/{vistas,datos,datos-campana}/` pasan a `alfa/`; `beta/index.html` vuelve a ser el redirect de esta rama. Las rutas relativas de la página (`datos-campana/`, `vistas/`, `datos/`) no cambian porque el directorio se renombra entero. `README.md`, `index.html` y `app/index.html` se resuelven conservando «ChEtool» y el nombre del canal «ChEtool alfa».

- [ ] **Step 5: Portar las tres compuertas de pantalla**

En `alfa/index.html`: el `<span id="sello">` y el bloque que lee `version.json` (de `claude/visor-campana`), y la línea de horizonte «N de M archivos leídos» junto a `campEstado`. El `try/catch` de `campPintar()` del otro linaje ya cumple la compuerta 2 en pantalla: se conserva tal cual y se anota en el documento que esa es la implementación elegida.

- [ ] **Step 6: Declarar la forma del valor que usa la página**

En la página fusionada el valor es el del otro linaje, `{nombre, numero, expresion, origen}`, porque es el que `campNum()` ya consume en las 1725 corridas. El esquema 2 de `claude/visor-campana`, `{v, expr, de}`, se conserva **sólo** en `alfa/datos/campana-ciega7lbr.json` y en los arneses que lo validan. Las dos formas llevan número, expresión y origen; unificarlas tocaría 1725 filas o 33 pruebas sin ganar nada. Queda anotado en el documento de estado que conviven, y por qué. **Todo lo que las tareas 4 a 6 agreguen a `campana.json` usa la primera forma.**

- [ ] **Step 7: Repuntar la suite de las diez compuertas**

En `docs/validacion/arnes/c9-*.mjs` y `docs/validacion/datos/c9-insumos.json`, `alfa/index.html` sigue siendo la ruta; verificar que ningún arnés apunte a `beta/`.

Run: `grep -rn "beta/" docs/validacion/arnes/ docs/validacion/datos/*.json`
Expected: sólo menciones en prosa histórica, ninguna ruta viva.

- [ ] **Step 8: Correr el arnés y la suite**

Run: `node docs/validacion/arnes/c9-arbol-fusionado.mjs && node docs/validacion/arnes/c9-reglas-visor.mjs`
Expected: los dos ACEPTAN.

- [ ] **Step 9: Commit de integración, declarando qué se tomó de cada rama**

Escribir el mensaje en un temporal del scratchpad y commitear con `-F`. El mensaje nombra, rama por rama: de `alfa/vistas-campana` la página con las cinco vistas, los dos receptores y la carga de las 1725; de `claude/visor-campana` el directorio `alfa/`, el redirect, el sello, el horizonte y la suite de las diez compuertas; y qué se descartó de cada una, con el motivo.

---

### Task 2: La regeneración contra los insumos privados

El `campana.json` commiteado no se reproduce: 569 de 1725 filas difieren en `caja`, porque el conversor deriva la caja nula leyendo `<base>_receptor.pdbqt`, que no está en el repositorio, y nadie lee el `centroides.json` que se commiteó para eso.

**Files:**
- Modify: `scripts/ranking_a_campana.py`
- Modify: `alfa/datos-campana/campana.json`
- Test: `docs/validacion/arnes/c9-regenera-campana.py`

**Interfaces:**
- Consumes: el árbol de la Tarea 1.
- Produces: `centroide_de_json(centroides: dict, receptor: str) -> list[float] | None` y un `campana.json` regenerable. Las tareas 3 a 6 parten de él.

- [ ] **Step 1: Escribir la prueba de regeneración**

`docs/validacion/arnes/c9-regenera-campana.py --insumos <carpeta privada>`: corre el conversor sobre los insumos privados y compara contra el `campana.json` de referencia, cuyo sha256 declara el manifiesto. Sin `--insumos`, imprime NO VERIFICABLE ACÁ y termina con 2. Falla imprimiendo cuántas filas difieren y en qué claves.

```python
def test_regenera_identico():
    arbol = git_archive_a_temporal('HEAD')
    salida = convertir(arbol/'docs/validacion/datos/ranking.csv',
                       arbol/'docs/validacion/datos/receptores', arbol/'regen.json')
    commiteado = json.load(open(arbol/'alfa/datos-campana/campana.json'))
    distintas = [i for i,(a,b) in enumerate(zip(salida['ligandos'], commiteado['ligandos'])) if a != b]
    assert distintas == [], f'{len(distintas)} filas difieren; claves: {claves_que_difieren(...)}'
```

- [ ] **Step 2: Correrla y verla fallar**

Run: `python docs/validacion/arnes/c9-regenera-campana.py`
Expected: RECHAZA con `569 filas difieren; claves: {'caja'}`.

- [ ] **Step 3: Que el conversor lea `centroides.json`**

En `scripts/ranking_a_campana.py`, `caja_nula(caja_real, centroide)` pasa a recibir el centroide ya resuelto; `convertir` lo busca en `docs/validacion/datos/receptores/centroides.json` por nombre de receptor base. Si el receptor no está en el JSON, la caja queda `None` y la corrida se marca sin caja: no se copia la caja real.

- [ ] **Step 4: Correr la prueba y verla pasar**

Run: `python docs/validacion/arnes/c9-regenera-campana.py`
Expected: ACEPTA, 1725 de 1725 idénticas, 2 sin caja (`comp02_deep`, `comp22_deep`).

- [ ] **Step 5: Probar el receptor que falta en `centroides.json`** (Review Focus 4)

Prueba que borra una entrada de `centroides.json` en el temporal y exige que esas corridas salgan con `caja: None` y aparezcan contadas como sin caja, no con la caja del receptor real.

Run: `python docs/validacion/arnes/c9-regenera-campana.py --sin-centroide 7LBR_PLpro_cat`
Expected: ACEPTA; informa 182 corridas sin caja y ninguna con caja copiada.

- [ ] **Step 6: Derivar la condición de la geometría, no del sufijo** (compuerta 10)

`condicion(receptor, caja, caja_real)` devuelve `nula` cuando el centro de la caja está del lado opuesto del centroide respecto del sitio activo, y guarda `condicion_origen: 'geometría de la caja contra el centroide del receptor'`. Donde no haya caja, la condición queda `None` con el motivo, nunca el sufijo.

- [ ] **Step 7: Regenerar y commitear**

```bash
python scripts/ranking_a_campana.py docs/validacion/datos/ranking.csv docs/validacion/datos/receptores alfa/datos-campana/campana.json
python docs/validacion/arnes/c9-regenera-campana.py
git add -- scripts/ranking_a_campana.py alfa/datos-campana/campana.json docs/validacion/arnes/c9-regenera-campana.py
git commit -m "La caja nula sale del centroides.json commiteado: la regeneracion ya no depende del otro repo" -- scripts/ranking_a_campana.py alfa/datos-campana/campana.json docs/validacion/arnes/c9-regenera-campana.py
```

---

### Task 3: Los clusters que la tabla sí trae

**Files:**
- Modify: `scripts/ranking_a_campana.py`, `alfa/index.html`
- Test: `docs/validacion/arnes/c9-reglas-visor.mjs` (reglas nuevas)

**Interfaces:**
- Consumes: el `campana.json` de la Tarea 2.
- Produces: en cada corrida, `clusters[].media_dg` (o su ausencia declarada) y `reagrupamiento: {tolerancia, n_clusters, n_c1, pct_c1, dg_cluster, criterio}` para 1,0 y 2,0 Å.

- [ ] **Step 1: Escribir las reglas** (Review Focus 3)

En `c9-reglas-visor.mjs`, cuatro reglas nuevas:

```js
// R7: un archivo sin media_dg no deja en blanco a los otros paneles
prueba('R7', () => { pintar(sinMediaDg()); 
  assert(/no trae un dato/.test(html('campClusters')));
  assert(/ΔG elegido/.test(html('campElegida'))); });
// R8: el panel nombra cuántos clusters hubo y que los rangos >= 2 no están
prueba('R8', () => { pintar(fixture1725()); 
  assert(/6 clusters/.test(html('campClusters')));
  assert(/no están en este archivo/.test(html('campClusters'))); });
// R9: el control de tolerancia está a la vista, con su número y expresión
prueba('R9', () => assert(/2,0 Å/.test(html('campClusters')) && /ΔG elegido cambia/.test(html('campClusters'))));
// R10: ningún número del panel sin title con expresión y origen
prueba('R10', () => assert(numerosSinTitulo(html('campClusters')).length === 0));
```

- [ ] **Step 2: Correrlas y verlas fallar**

Run: `node docs/validacion/arnes/c9-reglas-visor.mjs`
Expected: RECHAZA, 4 reglas nuevas en rojo.

- [ ] **Step 3: Que el conversor escriba lo que la tabla trae**

En `ranking_a_campana.py`: `clusters[0]` lleva `media_dg: None` con su motivo (la tabla no trae la media), y cada corrida lleva `reagrupamiento` con las dos tolerancias, leídas de `n_clusters`, `n_c1`, `pct_c1`, `dG_cluster`, `criterio` y sus gemelas `_rms2`. `n_clusters` existe en las 1725 filas.

- [ ] **Step 4: Que el panel lo dibuje**

En `alfa/index.html`, `campPintarCrudo`: la columna «ΔG medio» se dibuja sólo si `media_dg != null`, y si no, la celda dice que la tabla no lo trae. Debajo de la tabla, el control de tolerancia: cuántos clusters hubo a 1,0 y a 2,0 Å, y si el ΔG elegido de **esta** corrida cambia entre las dos. Y la línea que nombra lo ausente: los rangos ≥ 2 y la lista de corridas no están en un archivo derivado de la tabla, y sí están en los 100 `.dlg` ciegos de 7LBR, que no son ninguna de estas 1725.

- [ ] **Step 5: Correr las reglas y verlas pasar**

Run: `node docs/validacion/arnes/c9-reglas-visor.mjs`
Expected: ACEPTA, 37 de 37.

- [ ] **Step 6: Commit**

```bash
git add -- scripts/ranking_a_campana.py alfa/index.html alfa/datos-campana/campana.json docs/validacion/arnes/c9-reglas-visor.mjs
git commit -m "Clusters: lo que la tabla trae, y el reagrupamiento a 2,0 A como control de la eleccion" -- scripts/ranking_a_campana.py alfa/index.html alfa/datos-campana/campana.json docs/validacion/arnes/c9-reglas-visor.mjs
```

---

### Task 4: Átomos pesados desde los 95 pdbqt

**Files:**
- Create: `docs/validacion/datos/quimioteca95_pdbqt_cm5.tar.gz` (29 619 bytes)
- Create: `scripts/pesados_de_biblioteca.py`
- Create: `docs/validacion/datos/c9-pesados.json`
- Modify: `.gitattributes`, `docs/validacion/datos/c9-insumos.json`
- Test: `docs/validacion/arnes/c9-pesados.py`

**Interfaces:**
- Consumes: `docs/validacion/datos/dlg/*.dlg` del árbol de la Tarea 1.
- Produces: `pesados_de_pdbqt(texto: str) -> int`, `pesados_de_dlg(texto: str) -> int`, y `c9-pesados.json` con `{ligando: {v, expr, de}}` para 91 ligandos.

- [ ] **Step 1: Escribir el arnés**

`docs/validacion/arnes/c9-pesados.py`: cuenta desde el `.tar.gz` commiteado y exige los cinco valores conocidos, el cotejo contra los `.dlg` y la cobertura.

```python
def test_cinco_conocidos():
    p = pesados_de_biblioteca(TARGZ)
    assert [p[k]['numero'] for k in ('comp02','comp04','comp05','comp10','tsc35')] == [19,18,19,15,21]
def test_cotejo_contra_dlg():
    for d in glob('docs/validacion/datos/dlg/*.dlg'):
        if nombre(d) in p: assert p[nombre(d)]['numero'] == pesados_de_dlg(leer(d)), nombre(d)
def test_cobertura():
    assert (cubiertos, total) == (1723, 1725)
def test_hash_del_insumo():
    assert sha256(TARGZ) == DECLARADO
```

- [ ] **Step 2: Correrlo y verlo fallar**

Run: `python docs/validacion/arnes/c9-pesados.py`
Expected: RECHAZA, el `.tar.gz` no está en el repositorio.

- [ ] **Step 3: Commitear el insumo con su regla `-text`**

```bash
cp "G:/Mi unidad/.../quimioteca95_pdbqt_cm5.tar.gz" docs/validacion/datos/
printf 'docs/validacion/datos/*.tar.gz -text\n' >> .gitattributes
```

- [ ] **Step 4: Implementar `scripts/pesados_de_biblioteca.py`**

Lee el `.tar.gz` sin extraerlo (`tarfile`), cuenta por átomo los que no son `H`/`HD`/`HS` de la columna de tipo del PDBQT, y escribe `c9-pesados.json`: cada ligando con `nombre` = `n_pesados`, `expresion` = «átomos del pdbqt cuyo tipo no es H, HD ni HS» y `origen` = `{archivo: '<nombre dentro del tar>', tar: 'quimioteca95_pdbqt_cm5.tar.gz', sha256: '<el del tar>'}`.

- [ ] **Step 5: Probar el desacuerdo** (Review Focus 5)

Prueba que altera un `.dlg` en un temporal y exige que el arnés imprima los dos números y el nombre del ligando, y falle.

Run: `python docs/validacion/arnes/c9-pesados.py --forzar-desacuerdo comp02`
Expected: RECHAZA con «comp02: el pdbqt da 19 y el .dlg da 18».

- [ ] **Step 6: Correr el arnés y verlo pasar**

Run: `python docs/validacion/arnes/c9-pesados.py`
Expected: ACEPTA; 91 ligandos, 5 de 5 cotejos coinciden, cobertura 1723 de 1725.

- [ ] **Step 7: Volcar al `campana.json` y commitear**

`ranking_a_campana.py` toma `--pesados docs/validacion/datos/c9-pesados.json` y escribe `n_pesados` como `{nombre, numero, expresion, origen}` más `n_pesados_empalme: 'por nombre de ligando'`. Las 2 corridas `_deep` quedan con `n_pesados: None` y su motivo.

---

### Task 5: El panel de tamaño en pantalla

**Files:**
- Modify: `alfa/index.html`
- Test: `docs/validacion/arnes/c9-reglas-visor.mjs`

**Interfaces:**
- Consumes: `n_pesados` de la Tarea 4.
- Produces: nada que otra tarea use.

- [ ] **Step 1: Escribir las reglas** (Review Focus 1)

```js
// R11: el ρ dice su n y su cobertura, y el n excluye a los que no tienen conteo
prueba('R11', () => { pintar(con2SinPesados()); 
  assert(/ρ\(ΔG elegido, átomos pesados\)/.test(h) && /1723 de 1725/.test(h)); });
// R12: la corrida sin conteo aparece en la tabla, marcada, y no entra en el ρ
prueba('R12', () => { assert(/comp02_deep/.test(h) && /sin conteo/.test(h)); 
  assert(!/comp02_deep[^<]*<td>0</.test(h)); });
// R13: el empalme por nombre está declarado en pantalla
prueba('R13', () => assert(/por nombre de ligando/.test(h)));
// R14: el cotejo contra los .dlg está a la vista con su número
prueba('R14', () => assert(/5 de 5/.test(h)));
```

- [ ] **Step 2: Correrlas y verlas fallar**

Run: `node docs/validacion/arnes/c9-reglas-visor.mjs`
Expected: RECHAZA, 4 reglas en rojo.

- [ ] **Step 3: Implementar**

`campRho()` pasa a leer `l.n_pesados.numero` en vez de `l.n_pesados`, excluye las corridas cuyo `n_pesados` es `null` y devuelve también `sinConteo: [{nombre, motivo}]`. `campPintarCrudo` dibuja cada átomo pesado con `campNum(l.n_pesados)`, así que el conteo lleva su expresión y su origen en el `title` como cualquier otro número. El panel dibuja: el ρ con su n, la cobertura «1723 de 1725», la línea del empalme por nombre, el resultado del cotejo, y las corridas sin conteo como filas marcadas sin número.

- [ ] **Step 4: Correr y verlas pasar**

Run: `node docs/validacion/arnes/c9-reglas-visor.mjs`
Expected: ACEPTA, 41 de 41.

- [ ] **Step 5: Commit**

---

### Task 6: El particionado por blanco

**Files:**
- Create: `scripts/partir_campana.py`
- Create: `alfa/datos-campana/campana-indice.json`, `alfa/datos-campana/tajadas/{6LU7,6W63,7LBR,7QCH}.json`
- Modify: `alfa/index.html`
- Test: `docs/validacion/arnes/c9-tajadas.py`, reglas en `c9-reglas-visor.mjs`

**Interfaces:**
- Consumes: `campana.json` completo.
- Produces: `partir(campana: dict) -> (indice: dict, tajadas: dict[str, dict])`. El índice lleva `horizonte {corridas_totales, tajadas: [{blanco, archivo, sha256, corridas}]}`, los umbrales, los receptores y las correcciones.

- [ ] **Step 1: Escribir el arnés**

```python
def test_reconstruye_identico():
    assert juntar(indice, tajadas)['ligandos'] == campana['ligandos']
def test_cada_tajada_declara_su_hash():
    for t in indice['horizonte']['tajadas']: assert sha256(archivo(t)) == t['sha256']
def test_suma_del_horizonte():
    assert sum(t['corridas'] for t in indice['horizonte']['tajadas']) == 1725
```

- [ ] **Step 2: Correrlo y verlo fallar**

Run: `python docs/validacion/arnes/c9-tajadas.py`
Expected: RECHAZA, no hay índice.

- [ ] **Step 3: Implementar `scripts/partir_campana.py`**

Parte por el prefijo del receptor hasta el primer `_` (`6LU7`, `6W63`, `7LBR`, `7QCH`), y una tajada `otros` para `_deep`. Cada tajada lleva sus corridas; el índice, el horizonte completo.

- [ ] **Step 4: Correrlo y verlo pasar**

Run: `python scripts/partir_campana.py && python docs/validacion/arnes/c9-tajadas.py`
Expected: ACEPTA; 5 tajadas, 1725 corridas, cada hash coincide.

- [ ] **Step 5: Que la página cargue el índice y baje las tajadas**

`campCargarIndice()` baja el índice, muestra el horizonte completo antes de cualquier panel, y `campTajada(blanco)` baja la tajada al elegir un blanco. Si `campana.json` existe se sigue aceptando: el índice es un camino más, no un reemplazo.

- [ ] **Step 6: La tajada que no baja** (Review Focus 2)

```js
// R15: una tajada en 404 no reduce el denominador
prueba('R15', () => { pintarConTajadaCaida(); 
  assert(/de 1725/.test(h) && /no leída/.test(h)); });
```

Run: `node docs/validacion/arnes/c9-reglas-visor.mjs`
Expected: ACEPTA.

- [ ] **Step 7: Commit**

---

### Task 7: Las diez compuertas, el sello y los tres documentos

**Files:**
- Modify: `docs/validacion/arnes/c9-compuertas.mjs`, `docs/validacion/datos/c9-insumos.json`, `docs/validacion/datos/c9-umbrales.json`
- Modify: `docs/validacion/09-visor-campana.md`, `-registro.md`, `-bitacora.md`
- Modify: `alfa/version.json`

**Interfaces:**
- Consumes: todo lo anterior.
- Produces: nada.

- [ ] **Step 1: Declarar los insumos nuevos en `c9-insumos.json`**

`ranking.csv`, los 14 `_gridbox.txt`, `centroides.json`, `quimioteca95_pdbqt_cm5.tar.gz`, cada uno con sha256, bytes y por qué está. Y las afirmaciones nuevas: la cobertura 1723 de 1725, el cotejo 5 de 5, los 185 de 1725, los 387, los 306.

- [ ] **Step 2: Pre-declarar el umbral nuevo**

La tolerancia de 2,0 Å del reagrupamiento de control entra en `c9-umbrales.json` como `clase: "elegido"`, con fecha 2026-12-30 y origen: es la tolerancia por omisión de AutoDock, no un número ajustado a estos datos.

- [ ] **Step 3: Correr las diez compuertas**

Run: `node docs/validacion/arnes/c9-compuertas.mjs`
Expected: ACEPTA. Si el lint del punto 7 marca una frase nueva, se corrige la frase, no el lint.

- [ ] **Step 4: Reescribir el documento de estado**

`09-visor-campana.md` se **reescribe**: el estado nuevo, la sección 9 con las diez compuertas y dónde está cada una, y la fila de cada C9. Lo que ya no es cierto se borra, no se tacha.

- [ ] **Step 5: Anotar el registro y la bitácora**

`-registro.md` se **anota** con cada corrida de arnés de este plan, comando y veredicto. `-bitacora.md` se **agrega con fecha**: que la regeneración declarada verde no lo estaba y cómo apareció (569 filas), que `parche_v2` no servía de cotejo, que los paneles vacíos eran un choque de claves y no un dato faltante, y que el A/B cruzado quedó cerrado por haber tenido la otra rama delante.

- [ ] **Step 6: Sellar y commitear**

```bash
node docs/validacion/arnes/c9-sellar.mjs && node docs/validacion/arnes/c9-sello.mjs
```

---

### Task 8: El merge a `main` y la publicación

**Files:**
- Modify: `main`

- [ ] **Step 1: La suite entera desde un clon limpio**

```bash
git clone --branch claude/campana-completa . /tmp/clon && cd /tmp/clon
node docs/validacion/arnes/c9-compuertas.mjs && python docs/validacion/arnes/c9-regenera-campana.py && python docs/validacion/arnes/c9-pesados.py && python docs/validacion/arnes/c9-tajadas.py
```
Expected: los cuatro ACEPTAN.

- [ ] **Step 2: Servir como hosting estático, sin cabeceras**

`python -m http.server` (que no emite COOP/COEP) y verificar en el navegador que `crossOriginIsolated === true` por el service worker, que `/beta/` redirige a `/alfa/`, que las cinco pestañas dibujan, que la campaña carga y que los dos paneles dicen lo que corresponde.

- [ ] **Step 3: Merge a `main`**

```bash
git checkout main && git merge --no-ff claude/campana-completa
```

- [ ] **Step 4: Verificar en Pages**

Que la URL publicada sirva `alfa/`, que `crossOriginIsolated` siga en true y que el sello muestre el commit mergeado.
