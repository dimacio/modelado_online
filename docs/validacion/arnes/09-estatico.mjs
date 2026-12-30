// verifica estáticamente que la pestaña Campaña no rompe la cadena existente:
// IDs presentes, funciones del motor de contactos intactas y ganchos de C7 intactos.
import fs from 'fs';
const t = fs.readFileSync(process.argv[2], 'utf-8');
const tiene = (re, nom) => {
  const ok = re.test(t);
  console.log((ok ? 'OK    ' : 'FALLA ') + nom);
  if (!ok) process.exitCode = 1;
};
tiene(/<button data-p="campana">Campaña<\/button>/, 'botón de pestaña Campaña');
tiene(/id="panel-campana"/, 'panel-campana');
for (const id of ['campEstado','campHorizonte','campLig','campArchivo','campCargarPropio',
                  'campElegida','campControl','campClusters','campTamano','campMapa',
                  'campBlanco','campCondicion','campBuscar','campCSV'])
  tiene(new RegExp('id="' + id + '"'), 'id ' + id);
tiene(/function leerPDBQT\(/, 'leerPDBQT intacta (motor C8)');
tiene(/function analizar\(rec, lig\)/, 'analizar intacta (motor C8)');
tiene(/const etiqueta = \(a\) =>/, 'etiqueta intacta (motor C8)');
tiene(/window\.__complejo = \(\)/, 'gancho __complejo intacto (cadena C7)');
tiene(/window\.__campana = \(\)/, 'gancho __campana presente');
// El cableado dejó de ser una línea por pestaña y pasó a un bucle sobre todas cuando
// entraron las cinco vistas. La afirmación vieja —`$('panel-campana').hidden =
// b.dataset.p !== 'campana'`— ya no existe en el código y esta compuerta fallaba en la
// rama `alfa/vistas-campana` antes de la fusión, no por la fusión. Se cambia por la
// forma nueva, que es igual de estricta: si alguien saca el cableado, esto falla igual.
// Lo que una expresión regular NO puede verificar es que tocar la pestaña efectivamente
// muestre el panel; eso lo verifica el test funcional headless `c9-visor-navegador.py`,
// y por eso esta compuerta no alcanza sola.
tiene(/panel\.hidden = x !== b/, 'cableado de pestaña (bucle sobre todas las pestañas)');
tiene(/pintarSerie\(\);/, 'arranque pintarSerie intacto');
console.log(process.exitCode ? 'ESTATICO FALLA' : 'ESTATICO OK');
