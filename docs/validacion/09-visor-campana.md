# C9 — Visor de campaña (borrador pre-registrado)

> **Escrito antes de implementar nada**, el 2026-12-30, en la rama
> `deepseek/visor-campana`. Los criterios de la sección 4 quedan fijados de
> antemano; si el usuario los ajusta, el ajuste queda anotado acá antes de
> correr, no después. Marca de estado: **BORRADOR en revisión con el usuario**.
> Decisiones pendientes que afectan a este documento: (i) arquitectura de datos
> del visor —lectura cruda de `.dlg` en el navegador (a) o JSON compacto
> exportado (b)—; (ii) si el canal de pruebas sigue llamándose BetaTools o pasa
> a ChEtool beta.

## 1. Qué se valida

Que la pestaña Complejo de BetaTools puede visualizar **una campaña entera de
docking** —muchos ligandos, varias cajas, varios blancos— y contestar en
pantalla las preguntas de campaña sin salir de la vista:

- **Elección de pose:** ΔG más bajo entre los clusters con población ≥ 10 % de
  las corridas (no el ΔG mínimo a secas). La población va al lado de la
  energía, siempre; un cluster bajo el umbral se ve como tal. Caso de
  referencia: en la campaña PLpro/Mpro hubo un cluster de menor energía con 1
  corrida de 50 y el correcto era el cluster 2 con 49 de 50.
- **Control de caja:** ningún ΔG, ranking o AUC se muestra sin su control al
  lado. La caja "nula" de la campaña resultó ser otro bolsillo y no "ningún
  sitio": el visor no puede ocultar ese hecho.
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

## 3. Materiales

- La campaña real: **1553 archivos `.dlg`** de AutoDock-GPU del repositorio
  `quimioteca-gaussian` (carpeta `autodock/gpu/results/`; 20 condiciones:
  blancos 6LU7/6W63/7QCH/7LBR, cajas enfocada/ciega/catalítica/nula, cargas
  Gasteiger y CM5, más los `_deep` de 500 corridas), ya leídos sin fallas por
  el lector actual (C7.1). Están en la máquina neocortex; en el Drive del
  usuario, bajo `Investigacion/QM-investigación`, están los resultados
  derivados.
- Los once ligandos del TP y sus resultados (C4–C8) como prueba de no
  regresión.
- Bajo prueba: BetaTools (`beta/`), pestaña Complejo, en el navegador de
  referencia (mismo criterio que C7.3).

## 4. Criterios de aceptación

**C9.1 — Lectura completa.** La campaña entera (los 1553 `.dlg`) se carga sin
fallas, y el total de poses por ligando que muestra el visor coincide con el
número de corridas declarado en cada `.dlg` (a través del lector actual para la
opción (a); a través del exportador → JSON → visor para la opción (b)).

**C9.2 — No regresión.** Para los ligandos que ya están en C7 y C8, el visor de
campaña produce exactamente los mismos clusters (reagrupados a 1,0 Å), los
mismos contactos del mapa ligando × residuo y el mismo RMSD de referencia que
la pestaña Complejo actual. Falla si una sola fila difiere.

**C9.3 — Trazabilidad.** Todo número que la pantalla muestre se puede rastrear
hasta el `.dlg` del que salió, y la interfaz dice de cuál (nombre de archivo y
corrida/cluster). En la opción (b), el JSON es un resultado derivado: cada
registro lleva el archivo de origen y se valida que el exportador reproduce el
lector crudo archivo por archivo antes de usarse para nada.

**C9.4 — Controles presentes.** Ningún panel de ranking o de energía puede
mostrarse sin su control al lado: la caja nula/señuelo correspondiente, y el
RMSD de redocking donde la corrida lo traiga. Falla si existe una vista donde
el ranking aparezca solo.

**C9.5 — Rendimiento.** Medir y dejar escrito el tiempo de carga de la campaña
completa y la memoria usada, en la máquina y navegador de
`docs/verificacion-navegador.md`, como se hizo ahí. Sin umbral de aprobación:
se reporta.

## 5. Reglas de registro

1. Se anota fecha, commit de BetaTools y parámetros exactos de cada corrida de
   validación.
2. Las salidas sin procesar van a `docs/validacion/datos/`; el arnés a
   `docs/validacion/arnes/`, como en C7 y C8.
3. Los resultados que no cumplen un criterio se escriben igual, con el
   criterio al lado.
4. Si el usuario cambia un criterio, el cambio se registra acá antes de correr.
5. Todo lo nuevo vive en `beta/`; nada pasa a `app/` sin pasar por este
   documento.
