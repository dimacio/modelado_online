// Compuerta 3 de la P.D. 2, lado «verificar» — el sello de la pantalla y el commit de cada
// documento de estado, contra lo que hay hoy en el repositorio.
//
// Falla a propósito si:
//   · alfa/version.json no existe                      → nunca se corrió el sellador
//   · un archivo de alfa/ cambió desde que se selló    → «el sello quedó viejo»
//   · alguien editó version.json a mano                → el hash del archivo no da
//   · se selló con el árbol sucio                      → el commit miente sobre la pantalla
//   · un documento de estado no declara su commit       → punto 3, primera mitad
//   · el commit que declara no existe en la historia    → se escribió un commit inventado
//   · alfa/ cambió desde ese commit                     → el documento habla de otro código
//
// Uso: node docs/validacion/arnes/c9-sello.mjs
import { readFileSync, existsSync } from 'fs';
import { createHash } from 'crypto';
import { execFileSync } from 'child_process';

const malos = [];
const mal = (q) => { malos.push(q); console.log(` FALLA ${q}`); };
const bien = (q) => console.log(`  ok   ${q}`);
const git = (...a) => { try { return execFileSync('git', a, { encoding: 'utf8' }).trim(); } catch { return null; } };

// ── el sello de la pantalla ──
console.log('── el commit que la pantalla muestra ──');
if (!existsSync('alfa/version.json')) {
  mal('no existe alfa/version.json: la pantalla no puede mostrar de qué commit salió. Corré c9-sellar.mjs.');
} else {
  const s = JSON.parse(readFileSync('alfa/version.json', 'utf8'));
  if (s.esquema !== 'chetool-sello/1') mal(`el sello dice esquema «${s.esquema}»`);
  if (s.arbol_sucio) mal(`se selló con cambios sin commitear en alfa/: el commit ${s.commit} no describe lo que está en pantalla`);
  if (!git('cat-file', '-e', s.commit_largo + '^{commit}') && git('rev-parse', '--verify', s.commit_largo) === null)
    mal(`el sello nombra el commit ${s.commit}, que no está en la historia de este repositorio`);
  for (const a of s.archivos) {
    if (!existsSync(a.archivo)) { mal(`el sello describe ${a.archivo}, que ya no está`); continue; }
    const hoy = createHash('sha256').update(readFileSync(a.archivo)).digest('hex');
    if (hoy !== a.sha256) mal(`${a.archivo} cambió después de sellarse: el sello dice ${a.sha256.slice(0, 12)}… y el archivo da ${hoy.slice(0, 12)}…. El commit en pantalla quedó viejo; volvé a correr c9-sellar.mjs.`);
    else bien(`${a.archivo} es el que se selló en ${s.commit}`);
  }
  // Que esté en el archivo no alcanza: la pantalla tiene que leerlo y mostrarlo.
  const html = readFileSync('alfa/index.html', 'utf8');
  if (!/version\.json/.test(html)) mal('alfa/index.html no lee version.json: el commit no llega a la pantalla');
  else bien('alfa/index.html lee version.json y lo muestra');
}

// ── el commit de cada documento de estado ──
console.log('\n── el commit en que se escribió cada documento de estado ──');
const DOCS = ['docs/validacion/09-visor-campana.md'];
for (const d of DOCS) {
  if (!existsSync(d)) { mal(`falta ${d}`); continue; }
  const txt = readFileSync(d, 'utf8');
  const m = txt.match(/Escrito sobre el commit\s+`([0-9a-f]{7,40})`/);
  if (!m) { mal(`${d} no declara sobre qué commit se escribió (falta la línea «Escrito sobre el commit \`…\`»)`); continue; }
  const c = m[1];
  if (git('rev-parse', '--verify', '--quiet', c + '^{commit}') === null) {
    mal(`${d} declara el commit ${c}, que no está en la historia de este repositorio`); continue;
  }
  const dif = git('diff', '--name-only', c, 'HEAD', '--', 'alfa', ':(exclude)alfa/version.json');
  if (dif === null) mal(`${d}: no se pudo comparar alfa/ contra ${c}`);
  else if (dif) mal(`${d} habla del código del commit ${c}, pero alfa/ cambió desde entonces: ${dif.split('\n').join(', ')}. Volvé a medir o actualizá el commit.`);
  else bien(`${d} declara el commit ${c} y alfa/ no cambió desde entonces`);
}

console.log(`\n${malos.length ? `RECHAZA: ${malos.length} problema(s)` : 'ACEPTA: la pantalla y los documentos declaran el commit del código que describen'}`);
process.exit(malos.length ? 1 : 0);
