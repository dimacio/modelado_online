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
