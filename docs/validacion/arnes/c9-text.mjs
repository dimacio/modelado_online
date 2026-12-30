// c9-text.mjs — la compuerta que faltaba: todo archivo cuyo sha256 declara algún
// manifiesto del repositorio tiene que estar declarado `-text` en .gitattributes.
//
// Por qué. Con `* text=auto` (y con `core.autocrlf=true` en Windows) Git reescribe los
// fines de línea al clonar. Un sha256 calculado acá no da en el clon de otro, y la
// compuerta que lo verifica falla **por el clon, no por el dato**. Eso es peor que no
// tener la compuerta: enseña a ignorarla.
//
// Hasta hoy esta regla se sostenía a mano y estaba declarada como pendiente en el
// documento de estado. Se sostuvo mal: `alfa/datos/serie-tp.json` empezó a declarar el
// sha256 de doce `.pdbqt` que nadie había declarado `-text`.
//
// Qué hace: junta todo par (ruta, sha256) que encuentre en los manifiestos JSON del
// repositorio, le pregunta a Git el atributo `text` de cada ruta, y exige `unset`.
// También verifica que el hash declarado sea el del archivo, que es la otra mitad: un
// `-text` correcto sobre un hash viejo no sirve de nada.
import { execFileSync } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../../..', import.meta.url)).replace(/[\\/]$/, '');
const MANIFIESTOS = ['docs/validacion/datos', 'alfa/datos'];

let fallos = 0, verificados = 0;
const ok = (nombre, cond, detalle = '') => {
  console.log((cond ? 'OK    ' : 'FALLA ') + nombre + (cond ? '' : ' — ' + String(detalle).slice(0, 220)));
  if (!cond) fallos += 1;
};

// ── juntar los pares (ruta, sha256) que declaran los manifiestos ──
// Un manifiesto puede escribir la ruta de varias formas: relativa a sí mismo, relativa
// a la raíz, o con `../`. Se prueban todas y se usa la que exista; una ruta que no
// resuelve se informa, porque un hash de un archivo que no está tampoco sirve.
const declarados = new Map();   // ruta relativa a la raíz -> {sha, de}
const sinResolver = [];
const externos = [];

function resolver(desdeDir, ruta) {
  // Una ruta absoluta, o una que se sale del repositorio, es un insumo declarado
  // AFUERA: los `.dlg` de la campaña viven del lado privado a propósito, y pedirles
  // `-text` no tendría sentido. Se cuentan aparte, no se dan por buenas en silencio.
  if (path.isAbsolute(ruta) || /^[A-Za-z]:/.test(ruta)) return { externo: true };
  // Las rutas de un manifiesto pueden estar escritas respecto de sí mismo, de la
  // página que lo consume (un nivel arriba) o de la raíz. Se prueban las tres.
  for (const cand of [path.join(desdeDir, ruta), path.join(desdeDir, '..', ruta),
                      path.join(repo, ruta)]) {
    const abs = path.resolve(cand);
    if (abs.startsWith(repo) && fs.existsSync(abs) && fs.statSync(abs).isFile()) {
      return { ruta: path.relative(repo, abs).split(path.sep).join('/') };
    }
  }
  return null;
}

// `fuera` se hereda hacia abajo: una entrada que explica POR QUE no está en el
// repositorio (`por_que_no_esta`), o que cuelga de una lista de externos, declara un
// insumo privado. A esos no se les pide `-text`: no los clona nadie. Pero se cuentan y
// se nombran, porque «no está acá» tiene que ser una declaración y no un olvido.
function recorrer(obj, dir, de, fuera = false) {
  if (!obj || typeof obj !== 'object') return;
  if (Array.isArray(obj)) { for (const x of obj) recorrer(x, dir, de, fuera); return; }
  if (obj.por_que_no_esta || obj.insumos_privados_base) fuera = true;
  const sha = obj.sha256 || obj.sha_256 || obj.hash;
  if (typeof sha === 'string' && /^[0-9a-f]{64}$/i.test(sha)) {
    // la ruta del archivo que ese hash describe: el campo que más se parezca a una
    const ruta = [obj.ruta, obj.archivo, obj.pose, obj.path, obj.file, obj.nombre]
      .find((v) => typeof v === 'string' && /\.[a-z0-9]{2,6}$/i.test(v));
    if (ruta) {
      const r = fuera ? { externo: true } : resolver(dir, ruta);
      if (r && r.externo) externos.push(`${ruta} (en ${de})`);
      else if (r) declarados.set(r.ruta, { sha, de });
      else sinResolver.push(`${ruta} (declarado en ${de})`);
    }
  }
  for (const [k, v] of Object.entries(obj)) {
    recorrer(v, dir, de, fuera || k === 'externos' || k === 'no_regenerables');
  }
}

for (const carpeta of MANIFIESTOS) {
  const abs = path.join(repo, carpeta);
  if (!fs.existsSync(abs)) continue;
  for (const f of fs.readdirSync(abs).filter((x) => x.endsWith('.json'))) {
    const p = path.join(abs, f);
    let j;
    try { j = JSON.parse(fs.readFileSync(p, 'utf-8')); } catch { continue; }
    recorrer(j, abs, carpeta + '/' + f);
  }
}

console.log(`manifiestos leídos en ${MANIFIESTOS.join(' y ')} · ${declarados.size} archivo(s) `
  + `del repositorio con sha256 declarado · ${externos.length} declarado(s) fuera del repositorio`);
if (externos.length) {
  console.log('  (fuera del repositorio, a propósito; no se les pide -text porque no los '
    + 'clona nadie: ' + externos.slice(0, 3).join(', ') + (externos.length > 3 ? ', …' : '') + ')');
}
if (!declarados.size) {
  console.log('FALLA: ningún manifiesto declara un sha256. O no hay manifiestos, o este '
    + 'arnés dejó de encontrarlos: las dos cosas son un problema, no un verde.');
  process.exit(1);
}

// ── 1. el atributo text de cada uno tiene que estar unset (-text) ──
const rutas = [...declarados.keys()];
let salida = '';
try {
  salida = execFileSync('git', ['check-attr', 'text', '--', ...rutas],
                        { cwd: repo, encoding: 'utf-8' });
} catch (e) {
  console.log('FALLA: no se pudo preguntar los atributos a git — ' + (e.message || e));
  process.exit(1);
}
const attr = new Map();
for (const linea of salida.split('\n')) {
  const m = linea.match(/^(.*): text: (.*)$/);
  if (m) attr.set(m[1].split('\\').join('/'), m[2].trim());
}
const sinDeclarar = [];
for (const r of rutas) {
  const v = attr.get(r);
  verificados += 1;
  if (v !== 'unset') sinDeclarar.push(`${r} → text: ${v} (lo hashea ${declarados.get(r).de})`);
}
ok(`los ${rutas.length} archivos con sha256 declarado están declarados -text`,
   sinDeclarar.length === 0, sinDeclarar.join(' | '));

// ── 2. y el hash declarado es el del archivo ──
const noDan = [];
for (const [r, { sha, de }] of declarados) {
  const h = crypto.createHash('sha256').update(fs.readFileSync(path.join(repo, r))).digest('hex');
  if (h !== sha) noDan.push(`${r} (declara ${sha.slice(0, 12)}…, es ${h.slice(0, 12)}…, en ${de})`);
}
ok('y el sha256 que declaran es el del archivo que hay hoy', noDan.length === 0, noDan.join(' | '));

// ── 3. una ruta declarada que no existe también es un problema ──
ok('toda ruta con sha256 declarado existe en el repositorio',
   sinResolver.length === 0, sinResolver.join(' | '));

console.log(fallos ? `TEXT FALLA (${fallos}) · ${verificados} archivo(s) mirados`
                   : `TEXT_OK · ${verificados} archivo(s) con sha256 declarado, todos -text y con el hash que corresponde`);
process.exit(fallos ? 1 : 0);
