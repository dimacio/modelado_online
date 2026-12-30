// Compuerta 1 de la P.D. 2 — «Todo archivo que haga falta para reproducir un número y
// pese kilobytes se commitea junto al análisis.»
//
// Esta compuerta se cumple contra el repositorio PRIVADO, no contra el público (issue #5,
// 2026-12-30). Los .dlg de la campaña son resultados sin publicar y este repositorio es
// público: estuvieron commiteados hasta el 2026-12-30 y se sacaron del historial. Lo que
// queda acá es el método y el sha256 de cada insumo; el contenido vive del lado privado.
//
// Uso: node docs/validacion/arnes/c9-insumos.mjs --insumos "<carpeta privada>"
//      (o con la variable de entorno C9_INSUMOS)
//
// Tres veredictos, no dos. Un arnés que dice ACEPTA cuando no encontró los insumos no es
// una compuerta: es un recordatorio. Por eso:
//   · 0  ACEPTA            — se regeneró cada número publicado contra los insumos privados
//   · 1  RECHAZA           — falta un insumo, cambió, o el número no es el publicado
//   · 2  NO VERIFICABLE    — no se pasó la carpeta de insumos; no se verificó nada
//
// Falla a propósito si:
//   · falta uno de los .dlg declarados            → «falta el insumo …»
//   · uno de ellos cambió un solo byte            → «el insumo … cambió»
//   · una afirmación nombra un insumo no declarado→ «… no está declarado en insumos_privados»
//   · el número regenerado no es el publicado     → «A4 … publicado −5.15, regenerado …»
//   · un agregado se publica sin declarar de qué insumo externo depende
import { readFileSync, writeFileSync, existsSync, mkdtempSync, mkdirSync, copyFileSync, rmSync, appendFileSync } from 'fs';
import { createHash } from 'crypto';
import { execFileSync } from 'child_process';
import { tmpdir } from 'os';
import { join, dirname } from 'path';

const MANIFIESTO = 'docs/validacion/datos/c9-insumos.json';
const ETIQUETAS = 'docs/validacion/datos/c9-etiquetas-ciega7lbr.json';
const UMBRALES = 'docs/validacion/datos/c9-umbrales.json';
const HTML = 'alfa/index.html';
const REGISTRO = 'docs/validacion/datos/c9-verificacion-insumos.txt';
const MOTIVO_RECEPTOR = 'el receptor de la caja ciega (7LBR_PLpro_cat_blind_receptor) no quedó '
  + 'guardado; se usa 7LBR_PLpro_cat_receptor.pdbqt, el mismo dominio catalítico, sólo para la huella de contactos';

const malos = [];
const mal = (q) => { malos.push(q); console.log(` FALLA ${q}`); };
const bien = (q) => console.log(`  ok   ${q}`);

for (const f of [MANIFIESTO, ETIQUETAS, UMBRALES, HTML]) {
  if (!existsSync(f)) { console.error(`ABORTA: falta ${f}, que este arnés necesita para correr`); process.exit(4); }
}
const m = JSON.parse(readFileSync(MANIFIESTO, 'utf8'));
if (m.esquema !== 'chetool-insumos/1') { console.error(`ABORTA: manifiesto de esquema «${m.esquema}»`); process.exit(4); }

// ── 0. la carpeta de insumos: sin ella no hay verificación, y se dice ──
const iFlag = process.argv.indexOf('--insumos');
const base = iFlag > -1 ? process.argv[iFlag + 1] : process.env.C9_INSUMOS;
if (!base || !existsSync(base)) {
  console.log('NO VERIFICABLE ACÁ: esta compuerta se cumple contra el repositorio privado y no se le pasó la carpeta de insumos.');
  console.log(`\n  Qué falta:      ${base ? `la carpeta «${base}» no existe` : 'el argumento --insumos (o la variable C9_INSUMOS)'}`);
  console.log(`  Dónde viven:    ${m.insumos_privados_base.ruta}`);
  console.log(`  Cómo se corre:  ${m.insumos_privados_base.como_se_pasa}`);
  console.log(`  Por qué no están acá: ${m.insumos_privados_base.por_que_no_esta_en_el_repositorio}`);
  console.log(`\n  Los ${m.insumos_privados.length} insumos que haría falta verificar, con el sha256 que el manifiesto declara:`);
  for (const e of m.insumos_privados) console.log(`    ${e.sha256.slice(0, 16)}…  ${String(e.bytes).padStart(7)} B  ${e.archivo}`);
  console.log('\n  No se verificó ningún número. Esto NO es un ACEPTA.');
  process.exit(2);
}
console.log(`── insumos privados, desde ${base} ──`);

// ── 1. cada insumo declarado está del lado privado, y es el mismo ──
const declarados = new Set();
const enDisco = new Map();
for (const e of m.insumos_privados) {
  declarados.add(e.archivo);
  const ruta = join(base, e.archivo);
  if (!existsSync(ruta)) { mal(`falta el insumo ${e.archivo}; sin él no se regenera lo que depende de él`); continue; }
  const crudo = readFileSync(ruta);
  const sha = createHash('sha256').update(crudo).digest('hex');
  if (sha !== e.sha256) mal(`el insumo ${e.archivo} cambió: el manifiesto dice ${e.sha256.slice(0, 12)}… y el archivo da ${sha.slice(0, 12)}…`);
  else if (crudo.length !== e.bytes) mal(`el insumo ${e.archivo} pesa ${crudo.length} y el manifiesto dice ${e.bytes}`);
  else if (!e.por_que_esta) mal(`el insumo ${e.archivo} no declara por qué está`);
  else { enDisco.set(e.archivo, ruta); bien(`${e.archivo} (${(crudo.length / 1024).toFixed(0)} KB) · ${e.por_que_esta.slice(0, 60)}…`); }
}
if (malos.length) {
  console.log(`\nRECHAZA: ${malos.length} problema(s) con los insumos; no se regeneró nada.`);
  process.exit(1);
}

// ── 2. ninguna afirmación se apoya en algo que no esté declarado ──
console.log('\n── los insumos que cada afirmación nombra ──');
for (const a of m.afirmaciones) {
  for (const i of a.insumos) {
    if (declarados.has(i)) continue;
    if (existsSync(i)) bien(`${a.id}: ${i} está en el repositorio (código, declarado aparte)`);
    else mal(`${a.id} se apoya en ${i}, que no está declarado en insumos_privados ni existe en el repositorio`);
  }
}

// ── 3. se regenera: el exportador, sobre los insumos declarados y nada más ──
// La carpeta privada tiene las 100 corridas; las afirmaciones hablan de 7. Se arma una
// carpeta sólo con las declaradas, para que el horizonte del archivo regenerado sea el
// de lo que el manifiesto dice, y no el de lo que el disco tenga de más.
console.log('\n── regeneración desde los insumos privados ──');
const tmp = mkdtempSync(join(tmpdir(), 'c9-insumos-'));
const carpeta = join(tmp, 'dlg');
mkdirSync(carpeta);
let receptor = null;
for (const [rel, ruta] of enDisco) {
  const nombre = rel.split('/').pop();
  if (nombre.endsWith('.pdbqt')) { receptor = join(tmp, nombre); copyFileSync(ruta, receptor); }
  else copyFileSync(ruta, join(carpeta, nombre));
}
if (!receptor) { console.error('ABORTA: ningún insumo declarado es el receptor .pdbqt'); rmSync(tmp, { recursive: true, force: true }); process.exit(4); }
const salida = join(tmp, 'regenerado.json');
try {
  execFileSync(process.execPath, ['docs/validacion/arnes/c9-exportar-campana.mjs',
    HTML, carpeta, salida, '--receptor', receptor, '--etiquetas', ETIQUETAS, '--umbrales', UMBRALES,
    '--receptor-distinto', MOTIVO_RECEPTOR], { encoding: 'utf8' });
} catch (e) {
  console.log((e.stdout || '') + (e.stderr || ''));
  console.error('\nABORTA: el exportador no terminó bien sobre los insumos privados');
  rmSync(tmp, { recursive: true, force: true });
  process.exit(4);
}
const d = JSON.parse(readFileSync(salida, 'utf8'));
bien(`el exportador regeneró ${d.corridas.length} corridas de los ${m.insumos_privados.length - 1} .dlg declarados`);
bien(`horizonte del archivo regenerado: ${d.horizonte.alcance}`);

// ── 4. cada afirmación, contra el número que salió hoy ──
console.log('\n── cada número publicado, regenerado ──');
const trae = (o, ruta) => ruta.split('.').reduce((x, k) => (x === null || x === undefined ? x : x[k]), o);
for (const a of m.afirmaciones) {
  let ok = true;
  for (const [archivo, ruta, esperado] of a.comprobar) {
    const c = d.corridas.find((x) => x.archivo_corto === archivo);
    if (!c) { mal(`${a.id}: el archivo regenerado no trae ${archivo}`); ok = false; continue; }
    const hoy = trae(c, ruta);
    const igual = typeof esperado === 'number' && typeof hoy === 'number'
      ? Math.abs(hoy - esperado) < 5e-3 : hoy === esperado;
    if (!igual) { mal(`${a.id}: ${archivo} ${ruta} — publicado ${JSON.stringify(esperado)}, regenerado ${JSON.stringify(hoy)}`); ok = false; }
  }
  if (ok) bien(`${a.id} · ${a.enunciado}`);
}

// ── 5. la cadena entera: el JSON regenerado contra la rutina de la pestaña ──
console.log('\n── no regresión sobre el archivo regenerado (C9.2 desde los insumos privados) ──');
try {
  const r = execFileSync(process.execPath, ['docs/validacion/arnes/c9-regresion-visor.mjs',
    HTML, salida, carpeta, '--receptor', receptor], { encoding: 'utf8' });
  console.log(r.split('\n').filter(Boolean).map((l) => '  ' + l).join('\n'));
  if (!/sin diferencias/.test(r)) mal('la no regresión encontró diferencias sobre el archivo regenerado');
} catch (e) {
  console.log((e.stdout || '') + (e.stderr || ''));
  mal('la no regresión falló sobre el archivo regenerado');
}

// ── 6. lo que NO se puede regenerar, declarado como tal ──
console.log('\n── los agregados que dependen de insumos que no están declarados uno por uno ──');
const externos = new Set(m.externos.map((e) => e.ruta.split('/').pop()));
for (const n of m.no_regenerables) {
  if (!n.por_que) { mal(`«${n.numero}» se declara no regenerable sin decir por qué`); continue; }
  if (!n.insumos_externos || !n.insumos_externos.length) { mal(`«${n.numero}» no nombra de qué insumo externo depende`); continue; }
  const huerfanos = n.insumos_externos.filter((i) => !externos.has(i));
  if (huerfanos.length) mal(`«${n.numero}» nombra insumos externos no declarados: ${huerfanos.join(', ')}`);
  else bien(`«${n.numero}» → ${n.insumos_externos.join(', ')}`);
}
for (const e of m.externos) {
  if (!e.por_que_no_esta) mal(`el insumo externo ${e.ruta} no declara por qué no está en el repositorio`);
}

rmSync(tmp, { recursive: true, force: true });

// ── 7. dejar constancia fechada de que esto se verificó, y contra qué ──
// El sello (compuerta 3) exige esta constancia para el commit que publica: sin ella, lo
// único que se sabe es que la compuerta existe, no que se haya corrido.
if (!malos.length) {
  let commit = 'sin git';
  try { commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim(); } catch { }
  const linea = [new Date().toISOString(), commit, 'ACEPTA',
    `${d.corridas.length} corridas regeneradas`, `${m.afirmaciones.length} afirmaciones`,
    `insumos en ${base}`].join(' · ');
  appendFileSync(REGISTRO, linea + '\n', 'utf8');
  console.log(`\n  constancia anotada en ${REGISTRO}:\n    ${linea}`);
}

console.log(`\n${malos.length ? `RECHAZA: ${malos.length} problema(s)` : 'ACEPTA: todo número declarado regenerable se regeneró desde los insumos privados, y lo que no, está declarado'}`);
process.exit(malos.length ? 1 : 0);
