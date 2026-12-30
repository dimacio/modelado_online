// verifica estáticamente que la pestaña Campaña no rompe la cadena existente:
// IDs presentes, funciones del motor de contactos intactas y ganchos de C7 intactos.
import fs from 'fs';
if (process.argv.length < 3) {
  console.log('uso: node 09-estatico.mjs <beta/index.html>');
  process.exit(2);
}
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
tiene(/\$\('panel-campana'\)\.hidden = b\.dataset\.p !== 'campana'/, 'cableado de pestaña');
tiene(/pintarSerie\(\);/, 'arranque pintarSerie intacto');
console.log(process.exitCode ? 'ESTATICO FALLA' : 'ESTATICO OK');
