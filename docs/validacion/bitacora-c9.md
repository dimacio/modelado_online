# Bitácora C9 — visor de campaña (apéndice con fecha, por evento)

> La bitácora es apéndice con fecha (P.D. 4: registro/estado/bitácora no se
> mezclan). El estado del visor es `beta/datos-campana/campana-dev.json`
> (sobrescrito por cada exportación); el registro de exportaciones es el
> `.jsonl` que el exportador escribe; este archivo narra.

- **2026-12-30** — Pre-registro de los criterios C9.1–C9.5 y del P.D. 2
  (diez compuertas) en `09-visor-campana.md`, ANTES de implementar. Decisión
  del usuario: arquitectura (b) JSON exportado; canal renombrado ChEtool alfa.
  Commit de la rama en ese momento: `4e3a8b6`.
- **2026-12-30** — Exportador `arnes/09-exportador.py` (port exacto del lector
  de `beta/index.html`), umbrales de única fuente `datos/umbrales-c9.json`,
  `scripts/sellar.sh`, y tests de compuertas (schema, huecos, identidad)
  en verde sobre el corpus fixture. Commits `29fbc4b`–`8880775`.
- **2026-12-30** — Exportador ampliado (pose elegida, átomos pesados,
  condición, receptores, sha256 del manifest) y pestaña Campaña en `beta/`
  con: horizonte siempre visible, pose elegida con población y umbral,
  control nulo/redocking obligatorio (C9.4), clusters con umbral marcado,
  correlación ΔG × átomos pesados y mapa de contactos con el motor de C8.
  Corpus de desarrollo (fixture) en `beta/datos-campana/` — NO es dato real.
  Commit `a9e059f`.
- **Pendiente** — Correr C9.1/C9.2 contra los 1553 `.dlg` reales (neocortex),
  el test de navegador `c9-visor-navegador.py` (geckodriver), y C9.5
  (tiempo/memoria, máquina de referencia). Nada de eso se hizo todavía;
  nada de lo medido acá se da por terminado hasta esas corridas.

- **2026-12-30 (tarde)** — Verificaciones previas, corridas de verdad:
  * **Test diferencial** (`09-diferencial.py` + `c9-clusters.mjs`/`c9-clusters-runner.mjs`):
    clusters, cluster elegido y RMSD de referencia del port Python y del algoritmo JS
    de la app son IDÉNTICOS sobre el corpus fixture (4/4 archivos). Es la pre-validación
    de C9.2; no reemplaza a C9.2 real (1553 .dlg + navegador).
  * **Stress del exportador** con un corpus SINTÉTICO de 1553 `.dlg` (conteo igual al de
    la campaña, contenidos de fixture, NO datos reales): 1553/1553 leídos, **9,23 s** de
    reloj y **28,4 MB** de RSS máximo (WSL, python3). Medición del exportador; C9.5
    (navegador) sigue pendiente.
  * **Chequeo estático** (`09-estatico.mjs`) de beta/index.html: 19/19 OK — pestaña,
    IDs, motor de contactos de C8 y ganchos de C7 intactos.
  * Escritos y PENDIENTES de corrida (requieren geckodriver + datos reales en neocortex):
    `c9-visor-navegador.py` (C9.4 en navegador), `c9-rendimiento.py` (C9.5).

- **2026-12-30 (cierre)** — Rama publicada en `origin/deepseek/visor-campana`. Producto
  listo salvo las corridas que viven en neocortex. Receta de corrida allí (todo desde el
  repo, rama `deepseek/visor-campana`):

  1. `python3 docs/validacion/arnes/09-exportador.py --carpeta <autodock/gpu/results> \
     --manifest <manifest-c9-real.json> --estado beta/datos-campana/campana.json \
     --registro <registro.jsonl> --umbrales docs/validacion/datos/umbrales-c9.json`
     El manifest real se arma por archivo (receptor, ligando, centro, n_corridas,
     condición, receptor_archivo, sha256) — la compuerta 8 aborta ante cualquier
     inconsistencia, como está diseñado.
  2. `bash scripts/sellar.sh beta/datos-campana/campana.json <registro.jsonl>` (árbol limpio).
  3. `python3 docs/validacion/arnes/09-schema.py beta/datos-campana/campana.json \
     docs/validacion/datos/umbrales-c9.json` — tiene que decir SCHEMA OK.
  4. Copiar los pdbqt de receptores a `beta/datos-campana/` (mismo nombre que el manifest)
     y commitear el JSON sellado + receptores (reemplaza el dev, actualizar este LEEME).
  5. C9.2: `python3 docs/validacion/arnes/09-diferencial.py` con el estado real + el lado
     JS; y la comparación contra la pestaña Complejo con `c7-contra-ranking.mjs` como en C7.
  6. C9.4 y C9.5: servir `beta/` con `servidor.py` (8766) + geckodriver (4455) y correr
     `c9-visor-navegador.py` y `c9-rendimiento.py`.

- **2026-12-30 (ronda 5)** — Test funcional SIN navegador del código real de la pestaña
  (`arnes/c9-logica.mjs`, extrae la sección Campaña de beta/index.html y la ejecuta con
  stubs): **8/8 OK** — carga del JSON dev, horizonte N de M, compuerta C9.4 en los dos
  sentidos (con control: energía visible; sin control: oculta con aviso), ρ calculado y
  mapa honesto. El test encontró un bug real de producto: ρ daba NaN con tamaños todos
  iguales (varianza cero); ahora el panel dice "sin varianza de tamaño" en vez de NaN, y
  el fixture dev pasó a darle a X77 un átomo más para ejercitar el camino real. Todo
  re-verificado: lógica 8/8, diferencial OK, estático OK.

- **2026-12-30 (ronda 6)** — `09-manifest.py`: constructor de manifest para la corrida
  real (receptor/centro/n_corridas del contenido, sha256 calculado, etiquetas CSV a mano);
  probado sobre el corpus dev (exportación limpia 4/4). Smoke HTTP de los assets
  publicados (página, JSON dev y receptor, todos 200, JSON válido). `c9-logica.mjs`
  ampliado con C9.3 (todo número con title/origen y expresión a la vista): **10/10 OK**.

- **2026-12-30 (ronda 7)** — Reproducción desde un **clon limpio** de la rama
  (`git clone -b deepseek/visor-campana`): estático OK, lógica OK, exportador 4/4,
  huecos OK, identidad OK, manifest OK. Demuestra la compuerta 1 para todo lo
  commiteable; los .dlg (409 MB) siguen por carpeta-argumento como en C7.

- **2026-12-30 (ronda 8)** — `c9-logica.mjs` ampliado a **14/14**: filtros
  (búsqueda filtra a X77 y el panel lo sigue) y exportación CSV del ligando
  actual, además de los chequeos previos. Los stubs del arnés ahora emulan el
  comportamiento real de selects y listeners.

- **2026-12-30 (ronda 9)** — `09-auditoria.mjs`: auditoría de que toda ruta citada
  en `09-visor-campana.md` existe en el repo. Encontró un defecto REAL: el
  `schema-c9.md` se había perdido en un renombre fallido de la ronda 2 (se borró
  el .json y el move falló en silencio). Recreado (con la estructura del JSON
  ampliada: receptores, pose_elegida, rmsd_elegida). Auditoría ahora en verde.

- **2026-12-30 (17:00)** — Compuerta de publicación `arnes/09-publicable.mjs`: falla si
  `beta/datos-campana/campana.json` no existe, no está sellado, es el fixture camuflado
  o su horizonte no es 1553/1553. Verificada en su estado esperado HOY (FALLA con
  mensaje claro: la corrida real no está publicada). Va como paso final de la receta de
  neocortex: recién con PUBLICABLE OK el visor se considera producto terminado.

- **2026-12-30 (17:30)** — **Los datos no estaban en neocortex: los 100 .dlg de la caja
  ciega 7LBR están en el Drive del usuario** (`G:/…/md_colab/ciega_7lbr_dlg`, según el
  horizonte del JSON de Claude). Corrido MI pipeline sobre los 100 reales: **100 leídos
  de 1553**, 0 fallas, 0 no leídos, compuertas de identidad pasando sobre contenido real.
  **Cruce con el JSON de Claude: 100/100 archivos, CERO diferencias** (clusters rank/n/ΔG,
  n_poses y cluster elegido idénticos entre mi port Python y su exportador). JSON sellado
  con `cf132e8` y publicado en `beta/datos-campana/campana.json` (SCHEMA OK, horizonte
  "100 de 1553"). El horizonte ahora lleva `esperado_total` del manifest (compuerta H1
  corregida en mi lado). La compuerta de publicación sigue en rojo como corresponde:
  faltan 1453 archivos.

- **2026-12-30 (18:00)** — Aviso EOL del issue #5, verificado en mi rama: los blobs
  commiteados de los .dlg coinciden byte a byte con los sha256 del manifest (A5I, comp02,
  tsc35: IGUAL) y el blob de campana.json es idéntico al archivo de trabajo
  (69a7a972…): la renormalización NO me mordió (los insumos entraron con core.autocrlf
  false y LF). Igual apliqué el criterio: `*.dlg` y `*.pdbqt` quedaron `-text` en
  .gitattributes, y los resultados e insumos reales SALIERON del repo público — viven en
  el Drive (`md_colab/c9-datos-privados-ds/`, LEEME con sha256: campana sellado
  69a7a972…, receptor, manifest, etiquetas; los 100 .dlg ya estaban en
  `md_colab/ciega_7lbr_dlg/`). El repo público queda con el código y los hashes.
- **2026-12-30 (18:00)** — Constructor de manifiesto desde el REGISTRO DE LANZAMIENTO
  (`09-manifest.py --registro --centroides`): la condición sale del registro apareado por
  CONTENIDO (ligando + grid center declarados adentro, tol 0,011 Å); la caja nula se
  deriva de la GEOMETRÍA (2×centroide − centro activo) sin mirar el nombre del receptor.
  Test `09-test-registro.py` sobre .dlg reales + un nulo espejado fabricado: REGISTRO_OK
  (7/7), y el exportador acepta ese manifest. Un .dlg sin lanzamiento ABORTA nombrándolo.
