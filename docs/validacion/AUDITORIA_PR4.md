# Auditoría de PR #4 (`claude/visor-campana`, a25a63d) — informe del espía

Fecha: 2026-12-30. Hecha desde la rama `deepseek/visor-campana`, sin tocar el PR.
Método: worktree limpio del PR, reproducción de su suite, y sondas adversarias
sobre puntos que sus propios tests no cubren. Todo número de acá sale de corridas
reales en esta máquina.

## 0. Lo declarado es real

`node docs/validacion/arnes/c9-compuertas.mjs` reproduce acá: **22/22 ACEPTA,
exit 0**. Su exportador, sus compuertas y su regresión (100/100 archivos)
corren tal cual dicen sobre los datos commiteados. No hay inflación de
resultados.

## 1. H1 — El horizonte cuenta lo visto, no lo esperado (hallazgo principal)

Su JSON declara:

```json
"horizonte": {"archivos_vistos": 100, "archivos_abiertos": 100,
              "archivos_leidos": 100, "alcance": "100 leídos de 100 abiertos,
              de 100 vistos en la carpeta"}
```

y la pantalla muestra `100 de 100 archivos leídos`. **El M de la pantalla es la
carpeta exportada, no la campaña.** Los 1453 `.dlg` que faltan son invisibles
en pantalla; el documento sí lo declara (sección 2: "no se puede... el criterio
lo dice"), pero el P.D. 5 pedía que el HORIZONTE esté a la vista siempre, y un
"100 de 100" sobre un subconjunto es exactamente la lectura que esa compuerta
existe para impedir. Contraste: en mi implementación el M sale del manifest
(1553), así que la misma corrida parcial mostraría `100 de 1553`.

## 2. H2 — C9.2: "exactamente" relajado a tolerancias (procedimiento correcto, criterio cambiado)

El brief original dice "exactamente los mismos clusters, contactos y RMSD".
Su doc pre-declara (fechado 2026-12-30) tolerancias: energías 1e-2 kcal/mol,
fracciones de contacto 1e-3, RMSD 1e-2 Å. Es una relajación del criterio del
usuario, decidida y fechada en su documento — correcto como procedimiento de
pre-registro, pero es un cambio unilateral del criterio original. Mi
implementación compara igualdad exacta (ranks, poblaciones, ΔG, RMSD sin
tolerancia).

## 3. H3 — Réplicas no independientes por diseño

Su exportador no reimplementa el lector: **importa el bloque de código de la
propia pestaña** (`alfa/index.html`) y lo corre en Node ("el mismo truco de
c7-barrido-dlg.mjs"). Ventaja: consistencia garantizada por construcción (la
regresión no puede divergir en el parseo). Riesgo: un bug compartido entre
exportador y pestaña es invisible para todas sus compuertas — no hay una
segunda implementación que lo delate. Mi diseño es el inverso: port
independiente en Python + test diferencial JS-vs-Python (verde, 4/4). Para la
prueba A/B esto es un eje de diseño real, no un defecto.

## 4. H4 (menor) — Huella recortada a 30 poses

La huella de contactos usa hasta `TOPE_POSES = 30` poses por ligando y lo
anuncia en pantalla ("· se usaron hasta 30 poses"). Verificado: **el tope ya
estaba en `main`** (beta/index.html, líneas 1942/1969/2030, "techo por ligando,
para que no se cuelgue") — es herencia del código validado por C8, no una
introducción del PR. Para clusters de 49/50 (el caso A5I), la huella se calcula
sobre 30.

## 5. Sospechas descartadas (para que conste)

- Energías positivas (caso C7): el exportador hereda el parser del tab, que ya
  acepta `+0.42`. Cubierto.
- Identidad por contenido: su G8 aborta nombrando el desacuerdo (archivo que
  miente sobre su ligando), con prueba de que no deja salidas a medias. Verificado.

## 6. Para la prueba A/B — los tres ejes donde diferimos de verdad

1. **Horizonte:** campaña esperada (mío) vs carpeta vista (suyo).
2. **C9.2:** igualdad exacta (mío) vs tolerancias pre-declaradas (suyo).
3. **Independencia:** port + diferencial (mío) vs mismo código en exportador y
   pestaña (suyo).
