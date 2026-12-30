# datos-campana — datos de DESARROLLO (fixture, no son resultados)

`campana-dev.json` y `receptor-dev.pdbqt` los genera el arnés de desarrollo
(`docs/validacion/arnes/09-fixture.py` + `09-exportador.py`) con números de
fixture. **No son datos de la campaña real** y no pueden citarse como
resultado: existen para desarrollar y probar la pestaña Campaña sin los
1553 `.dlg` (que están en neocortex).

Cuando se exporte la campaña real, el `campana.json` sellado y sus receptores
reemplazan a estos archivos, y este LEEME se actualiza con el commit del
exportador y el manifiesto usado.
