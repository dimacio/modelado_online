// 09-publicable.mjs — COMPUERTA de publicación (P.D. 2).
//
// Reescrita el 2026-12-30 por el issue #5. La versión anterior exigía que
// `alfa/datos-campana/campana.json` ESTUVIERA para dar el producto por publicable, y
// con eso no se podía publicar nunca más: ese archivo son 1725 ΔG de una campaña sin
// publicar y el repositorio es público, así que no vuelve. La compuerta pedía
// exactamente lo que el criterio nuevo prohíbe.
//
// Lo que la compuerta quería evitar sigue estando mal: **publicar una pantalla de
// desarrollo como si fuera el producto**. Lo que cambia es cómo se evita. El producto
// se publica sin datos de campaña, y la condición es que la pantalla lo DIGA:
//
//   1. Si `campana.json` está (una copia local de quien la tiene), se verifica como
//      antes: sellado, que no sea el fixture camuflado, horizonte coherente. Y además
//      que NO esté rastreado por git, porque publicarlo es lo que no se puede hacer.
//   2. Si no está —el estado normal de este repositorio—, se verifica que la página
//      informe el hueco en vez de rellenarlo: que nombre el archivo que espera, que
//      diga dónde vive, y que **no se caiga sola al fixture**.
//   3. Ningún archivo con números de corridas puede estar rastreado por git.
//
// Falla ruidoso (exit 1) en cualquiera de los tres casos.
import fs from 'fs';
import crypto from 'crypto';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('../../../', import.meta.url));
const dir = raiz + 'alfa/datos-campana/';
// La ruta del JSON real se puede pasar como argumento (de deepseek/visor-campana):
// el resultado vive del lado privado, asi que la compuerta va a buscarlo ahi. El
// default es el lugar publico, donde NO debe estar.
const EXIGE = process.argv.includes('--exige-campana');
const arg = process.argv.slice(2).find((a) => !a.startsWith('--'));
const real = arg || (dir + 'campana.json');
const dev = dir + 'campana-dev.json';
const pagina = raiz + 'alfa/index.html';
let fallos = 0;
const ok = (nombre, cond, detalle) => {
  console.log((cond ? 'OK    ' : 'FALLA ') + nombre + (cond ? '' : ' — ' + detalle));
  if (!cond) fallos += 1;
};

// ── 3. nada con números de corridas rastreado por git (vale siempre) ──
// Se mira lo que git RASTREA, no lo que hay en el disco: una copia local es legítima,
// un archivo commiteado no. `.gitignore` evita el accidente; esto lo verifica.
const PROHIBIDOS = [/\.dlg$/i, /\.dlg\.gz$/i, /campana-ciega.*\.json$/i,
  /(^|\/)campana\.json$/i, /(^|\/)ranking\.csv$/i, /7LBR_PLpro_cat_receptor\.pdbqt$/i];
let rastreados = [];
try {
  rastreados = execFileSync('git', ['-C', raiz, 'ls-files'], { encoding: 'utf-8' })
    .split('\n').filter(Boolean);
} catch (e) {
  ok('se pudo preguntar a git qué rastrea', false, String(e.message).slice(0, 120));
}
const colados = rastreados.filter((f) => PROHIBIDOS.some((re) => re.test(f)));
ok('ningún archivo con números de corridas está rastreado por git',
   colados.length === 0, colados.join(', '));

// ── 1 y 2: con campaña o sin campaña ──
const html = fs.existsSync(pagina) ? fs.readFileSync(pagina, 'utf-8') : '';
ok('la página existe', !!html, pagina);

if (fs.existsSync(real)) {
  console.log('  (hay un campana.json local: se verifica como producto)');
  const d = JSON.parse(fs.readFileSync(real, 'utf-8'));
  const m = d.meta || {};
  ok('JSON sellado (commits no vacíos)',
     typeof m.commit_exportador === 'string' && m.commit_exportador &&
     typeof m.visor_commit === 'string' && m.visor_commit,
     JSON.stringify({ commit_exportador: m.commit_exportador, visor_commit: m.visor_commit }));
  if (fs.existsSync(dev)) {
    const hReal = crypto.createHash('sha256').update(fs.readFileSync(real)).digest('hex');
    const hDev = crypto.createHash('sha256').update(fs.readFileSync(dev)).digest('hex');
    ok('no es el JSON de desarrollo camuflado', hReal !== hDev,
       'los hashes coinciden: el fixture está donde debería estar la campaña real');
  }
  const n = m.n_leidos ?? 0, tot = m.m_esperados ?? 0;
  ok('horizonte coherente con la campaña real (1553)', n === 1553 && tot === 1553,
     `${n} de ${tot}`);
} else if (EXIGE) {
  // El criterio estricto, tal cual estaba: sin JSON real sellado el visor queda en
  // estado de desarrollo y no se da por publicable. Se conserva entero porque es una
  // decisión del jefe de trabajos prácticos, no una preferencia de este arnés.
  ok('campaña.json presente', false,
     'no existe en ' + real + ': con --exige-campana, sin el JSON real sellado el visor '
     + 'queda en estado de desarrollo (C9 sin terminar)');
} else {
  console.log('  (no hay campana.json: es el estado normal del repositorio público)');
  // El hueco informado vale; el rellenado invalida la corrida (compuerta 6).
  ok('la página tiene el camino del hueco informado (campVacio)',
     /function campVacio\s*\(/.test(html), 'no está campVacio en alfa/index.html');
  ok('nombra el archivo que espera',
     /datos-campana\/campana\.json<\/code>/.test(html), 'la página no dice qué archivo falta');
  ok('dice dónde vive y que no es un olvido',
     /Drive del proyecto/.test(html) && /sin publicar/.test(html),
     'la página no explica por qué el archivo no está');
  ok('ofrece cargarlo desde la máquina de quien lo tenga',
     /Cargar mi campana\.json/.test(html), 'no hay botón para cargar el archivo propio');
  // Lo que esta compuerta existe para impedir: que el fixture se cuele como producto.
  const abrir = html.slice(html.indexOf('async function campAbrir'));
  const cuerpoAbrir = abrir.slice(0, abrir.indexOf('\n}\n') + 3);
  ok('campAbrir NO se cae sola al fixture',
     !/campana-dev\.json/.test(cuerpoAbrir),
     'campAbrir carga campana-dev.json sin que nadie lo pida: eso es rellenar el hueco');
  ok('si alguien pide el fixture, la pantalla lo declara fixture',
     /FIXTURE DE DESARROLLO/.test(html), 'no hay aviso que distinga el fixture del resultado');
}

if (fallos) {
  console.log('PUBLICABLE FALLA (' + fallos + '): revisar arriba. El producto no se publica así.');
  process.exit(1);
}
console.log(fs.existsSync(real)
  ? 'PUBLICABLE OK: el visor se publica con la campaña real sellada (' + real + ').'
  : 'PUBLICABLE OK: el visor se publica SIN datos de campaña, y la pantalla lo dice. '
    + '(Para el criterio estricto, correr con --exige-campana.)');
