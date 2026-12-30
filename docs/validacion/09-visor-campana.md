# C9 — Visor de campaña (pre-registrado)

> **Escrito antes de implementar el visor**, el 2026-12-30, en la rama
> `deepseek/visor-campana`. Los criterios quedan fijados de antemano; si se
> ajustan, el ajuste se anota acá antes de correr, no después.
>
> **Decisiones del usuario (2026-12-30):** arquitectura **(b) JSON compacto
> exportado**; el canal de pruebas se presenta como **ChEtool beta** (carpeta
> `beta/`).
>
> **El P.D. 2 del usuario MANDA sobre todo lo anterior y vale aunque algo ya
> esté empezado.** Sus diez puntos se implementan como compuertas —algo que
> FALLA solo—, no como recordatorios. La sección 3 mapea cada punto a su
> compuerta concreta; la sección 4 fija los criterios C9; antes de dar por
> terminado cualquier C9 se muestra, para cada punto del P.D. 2, cuál es su
> compuerta y dónde está, o por qué no la hay.

## 1. Qué se valida

Que el visor de campaña de ChEtool beta puede cargar **una campaña entera de
docking** —muchos ligandos, varias cajas, varios blancos— y contestar en
pantalla las preguntas de campaña sin salir de la vista:

- **Elección de pose:** ΔG más bajo entre los clusters con población ≥ 10 % de
  las corridas (no el ΔG mínimo a secas). La población va al lado de la
  energía, siempre; un cluster bajo el umbral se ve como tal.
- **Control de caja:** ningún ΔG, ranking o AUC se muestra sin su control al
  lado (caja nula/señuelo; redocking donde exista).
- **Huella de contactos:** la matriz ligando × residuo (validada en C8) es
  vista de primera clase, no anexo.
- **Tamaño:** junto a cualquier ranking por ΔG se puede ver la correlación
  ΔG × átomos pesados del mismo conjunto.
- **Redocking:** cuando la corrida trae RMSD contra el cristal, ese número va
  a la vista como control positivo de la caja.

## 2. Qué no se valida

- La calidad biológica de las poses: el visor muestra lo que las corridas
  dieron; no reinterpreta el scoring.
- El rendimiento en hardware de estudiante, que se mide aparte (C9.5 usa la
  máquina de referencia de `docs/verificacion-navegador.md`).

## 3. P.D. 2 — compuertas de trazabilidad (manda sobre todo)

Cada número que la pantalla muestra es **{número, expresión, origen}**; el
origen nombra archivo, corrida y cluster. Un panel cuyo valor no traiga
expresión u origen **no renderiza**.

| # | Punto del P.D. 2 | Compuerta concreta | Dónde vive |
|---|---|---|---|
| 1 | Insumos con el análisis | `arnes/09-regenera.sh`: desde el repo limpio, toma la carpeta de `.dlg` como argumento y regenera `campaña.json`; falla si falta cualquier insumo que pese kilobytes (schema, constantes, manifest). Los `.dlg` (409 MB) no se commitean — patrón ya usado en C7; se commitea el manifest con el sha256 esperado de cada uno y la regeneración verifica esos hashes. | `docs/validacion/arnes/09-regenera.sh` |
| 2 | Cada número lleva su expresión | El schema del JSON exige `expresion` y `origen` no vacíos en todo valor numérico. El exportador no escribe un valor sin ellos (aborta); el visor no renderiza un panel sin ellos (muestra el error). Test que afirma las dos cosas. | schema en `docs/validacion/datos/schema-c9.md`; test en `arnes/09-schema.py` |
| 3 | Commit inyectado por build | `scripts/sellar.sh` escribe `visor_commit` y `commit_exportador` en el JSON y en la página al publicar, desde `git rev-parse HEAD`; aborta si el árbol no está limpio o si el campo falta. No existe otro camino para escribir esos campos. | `scripts/sellar.sh`; test que compara campo contra `git rev-parse HEAD` |
| 4 | Tres modos, tres archivos | registro `.jsonl` (append, una línea con fecha por evento: exportación y sellado), `estado` JSON (overwrite: lo que el visor lee; para la página vive en `beta/datos-campana/`), `bitacora-c9.md` (append con fecha). El exportador rehúsa correr si `estado` es más nuevo que la última línea del registro; el sellado también se anota. | verificación en el propio exportador y en `scripts/sellar.sh` |
| 5 | Horizonte declarado | El JSON lleva `{n_leidos, m_esperados, commit_exportador}`; el visor muestra **"N de M archivos leídos"** en el encabezado SIEMPRE, también con N = M. | test de UI en `arnes/c9-visor-navegador.py` |
| 6 | Hueco informado, nunca rellenado | Por archivo, el JSON registra `{estado: "leido"}` o `{estado: "no_leido", nombre, motivo}`. Ningún valor derivado se calcula con relleno (cero, NaN o vecino): el exportador lo prohíbe y el test alimenta un `.dlg` corrupto para afirmarlo. El visor muestra la lista de no leídos. | test en `arnes/09-huecos.py` |
| 7 | No generalizar de lo visto a lo no visto | Dos mediciones separadas y con su propio dato crudo: C9.2 (los 11 ligandos del TP, no regresión) y C9.1 (los 1553 `.dlg`, lectura completa). Pasar una no dice nada de la otra. | filas separadas en la sección 4 |
| 8 | Fallar ruidoso; identidad, no existencia | El exportador verifica que lo que cada `.dlg` dice ADENTRO (ligando, receptor, caja en su cabecera) coincide con el manifest de la campaña. Si no coincide, ABORTA nombrando el archivo y el campo. Un campo ausente o inconsistente aborta con mensaje que lo nombra; nunca un valor por omisión. | verificación en el exportador; test `arnes/09-identidad.py` con un `.dlg` de contenido cambiado |
| 9 | Umbrales pre-declarados y fechados | Única fuente: `docs/validacion/datos/umbrales-c9.json`, fechado. El exportador lee los umbrales SOLO de ahí; el test afirma que las constantes del código son idénticas al archivo y que el doc cita los mismos números. Tabla fechada abajo. | `datos/umbrales-c9.json`; test en `arnes/09-schema.py` |
| 10 | Contenido, no metadato | La atribución ligando/caja/receptor sale de la cabecera del `.dlg`, nunca del nombre de archivo ni de la carpeta; el manifest sólo ESPERA esos valores y el punto 8 verifica el match. Test: renombrar un `.dlg` a un nombre engañoso → la atribución no cambia. | test en `arnes/09-identidad.py` |

**Umbrales pre-declarados (fecha 2026-12-30):**

| Umbral | Valor | Fuente |
|---|---|---|
| Población mínima del cluster elegible | 10 % de las corridas | doc 07 (C7) y proyecto `quimioteca-gaussian` |
| Tolerancia de reagrupamiento | 1,0 Å | doc 07 (C7) y proyecto `quimioteca-gaussian` |
| RMSD de redocking que se muestra como control | el de la `RMSD TABLE` del `.dlg`, sin recalcular | doc 07 (C7) |

## 4. Criterios de aceptación

**C9.1 — Lectura completa de la campaña.** Los 1553 `.dlg` se procesan sin
que el exportador aborte por contenido válido, y el total de poses por ligando
coincide con el número de corridas declarado en cada `.dlg`. Los archivos
ilegibles se cuentan, se nombran y se muestran como no leídos (compuerta 6);
ninguno se saltea en silencio.

**C9.2 — No regresión (medición propia, no heredada de C7).** Para los
ligandos que ya están en C7 y C8, el visor de campaña produce exactamente los
mismos clusters (1,0 Å), los mismos contactos del mapa ligando × residuo y el
mismo RMSD de referencia que la pestaña Complejo actual, medido de nuevo en la
corrida C9. Falla si una sola fila difiere.

**C9.3 — Trazabilidad.** Todo número visible lleva expresión y origen, y la
interfaz dice de qué `.dlg` salió. El exportador y el visor cumplen las
compuertas 1–5 y 8–10 de la sección 3.

**C9.4 — Controles presentes.** Ningún panel de ranking o energía puede
mostrarse sin su control al lado (caja nula/señuelo; RMSD de redocking donde
la corrida lo traiga). Falla si existe una vista donde el ranking aparezca
solo.

**C9.5 — Rendimiento.** Medir y dejar escrito el tiempo de carga de la campaña
completa y la memoria usada, en la máquina y navegador de
`docs/verificacion-navegador.md`. Sin umbral de aprobación: se reporta.

**C9.6 — Compuertas del P.D. 2.** Los diez puntos de la sección 3 tienen su
compuerta implementada y sus tests en verde. Para cada punto, este documento
(o la tabla de arriba) dice cuál es la compuerta y dónde está; si alguno no
puede ser compuerta, se escribe acá por qué, antes de dar por terminado el
criterio.

## 5. Materiales

- La campaña real: 1553 `.dlg` de AutoDock-GPU de `quimioteca-gaussian`
  (`autodock/gpu/results/`; 20 condiciones: 6LU7/6W63/7QCH/7LBR, cajas
  enfocada/ciega/catalítica/nula, Gasteiger y CM5, más los `_deep`), en la
  máquina neocortex; resultados derivados en el Drive del usuario bajo
  `Investigacion/QM-investigación`.
- Los once ligandos del TP y sus resultados (C4–C8), como prueba de no
  regresión.
- Bajo prueba: ChEtool beta (`beta/`), pestaña Complejo, en el navegador de
  referencia de C7.3.

## 6. Reglas de registro

1. Se anota fecha, commit y parámetros exactos de cada corrida de validación.
2. Las salidas sin procesar van a `docs/validacion/datos/`; el arnés a
   `docs/validacion/arnes/`, como en C7 y C8.
3. Los resultados que no cumplen un criterio se escriben igual, con el
   criterio al lado.
4. Un cambio de criterio se registra acá antes de correr.
5. Todo lo nuevo vive en `beta/`; nada pasa a `app/` sin pasar por este
   documento.

## 7. Verificaciones previas (no reemplazan a C9.1–C9.5)

Hechas con el corpus fixture y el código real, antes de la corrida de neocortex;
registro completo en `bitacora-c9.md`: exportador 1553/1553 sintéticos en 9,2 s /
28,4 MB; test diferencial Python-vs-JS idéntico (4/4); test funcional headless de la
pestaña 10/10 (incluye C9.3 y C9.4 en los dos sentidos); chequeo estático 23/23;
smoke HTTP 200/200/200; suite completa reproducida desde un CLON LIMPIO de la rama.