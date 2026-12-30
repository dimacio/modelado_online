// Compuerta 1 de la P.D. 2 — «Todo archivo que haga falta para reproducir un número y
// pese kilobytes se commitea junto al análisis.»
//
// Esta es la compuerta: partiendo del repositorio limpio, sin tocar ningún disco externo,
// regenera cada número que el manifiesto declara regenerable y FALLA si le falta un insumo,
// si un insumo cambió, o si el número que sale hoy no es el que está publicado.
//
// Uso: node docs/validacion/arnes/c9-insumos.mjs            (desde la raíz del repositorio)
//
// Falla a propósito si:
//   · falta uno de los .dlg commiteados           → «falta el insumo …»
//   · uno de ellos cambió un solo byte            → «el insumo … cambió»
//   · una afirmación nombra un insumo no declarado→ «… no está declarado en en_repo»
//   · el número regenerado no es el publicado     → «A4 … publicado −5.15, regenerado …»
//   · un agregado se publica sin declarar de qué insumo externo depende
import { readFileSync, existsSync, mkdtempSync, rmSync } from 'fs';
import { createHash } from 'crypto';
import { execFileSync } from 'child_process';
import { tmpdir } from 'os';
import { join } from 'path';

const MANIFIESTO = 'docs/validacion/datos/c9-insumos.json';
const ETIQUETAS = 'docs/validacion/datos/c9-etiquetas-ciega7lbr.json';
const UMBRALES = 'docs/validacion/datos/c9-umbrales.json';
const HTML = 'alfa/index.html';
const CARPETA = 'docs/validacion/datos/dlg';
const RECEPTOR = 'docs/validacion/datos/dlg/7LBR_PLpro_cat_receptor.pdbqt';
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

// ── 1. cada insumo declarado está, y es el mismo ──
console.log('── los insumos que el repositorio tiene que traer ──');
const enRepo = new Set();
for (const e of m.en_repo) {
  enRepo.add(e.archivo);
  if (!existsSync(e.archivo)) { mal(`falta el insumo ${e.archivo}; sin él no se regenera lo que depende de él`); continue; }
  const crudo = readFileSync(e.archivo);
  const sha = createHash('sha256').update(crudo).digest('hex');
  if (sha !== e.sha256) mal(`el insumo ${e.archivo} cambió: el manifiesto dice ${e.sha256.slice(0, 12)}… y el archivo da ${sha.slice(0, 12)}…`);
  else if (crudo.length !== e.bytes) mal(`el insumo ${e.archivo} pesa ${crudo.length} y el manifiesto dice ${e.bytes}`);
  else if (!e.por_que_esta) mal(`el insumo ${e.archivo} no declara por qué está`);
  else bien(`${e.archivo} (${(crudo.length / 1024).toFixed(0)} KB) · ${e.por_que_esta.slice(0, 60)}…`);
}

// ── 2. ninguna afirmación se apoya en algo que no esté declarado ──
console.log('\n── los insumos que cada afirmación nombra ──');
for (const a of m.afirmaciones) {
  for (const i of a.insumos) {
    if (enRepo.has(i)) continue;
    if (existsSync(i)) bien(`${a.id}: ${i} está en el repositorio (declarado aparte)`);
    else mal(`${a.id} se apoya en ${i}, que no está declarado en en_repo ni existe en el repositorio`);
  }
}

// ── 3. se regenera: el exportador, sobre los insumos del repositorio y nada más ──
console.log('\n── regeneración desde el repositorio limpio ──');
const tmp = mkdtempSync(join(tmpdir(), 'c9-insumos-'));
const salida = join(tmp, 'regenerado.json');
let log = '';
try {
  log = execFileSync(process.execPath, ['docs/validacion/arnes/c9-exportar-campana.mjs',
    HTML, CARPETA, salida, '--receptor', RECEPTOR, '--etiquetas', ETIQUETAS, '--umbrales', UMBRALES,
    '--receptor-distinto', MOTIVO_RECEPTOR], { encoding: 'utf8' });
} catch (e) {
  console.log((e.stdout || '') + (e.stderr || ''));
  console.error('\nABORTA: el exportador no terminó bien sobre los insumos del repositorio');
  rmSync(tmp, { recursive: true, force: true });
  process.exit(4);
}
const d = JSON.parse(readFileSync(salida, 'utf8'));
bien(`el exportador regeneró ${d.corridas.length} corridas de los ${m.en_repo.length - 1} .dlg commiteados`);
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
console.log('\n── no regresión sobre el archivo regenerado (C9.2 desde el repositorio limpio) ──');
try {
  const r = execFileSync(process.execPath, ['docs/validacion/arnes/c9-regresion-visor.mjs',
    HTML, salida, CARPETA, '--receptor', RECEPTOR], { encoding: 'utf8' });
  console.log(r.split('\n').filter(Boolean).map((l) => '  ' + l).join('\n'));
  if (!/sin diferencias/.test(r)) mal('la no regresión encontró diferencias sobre el archivo regenerado');
} catch (e) {
  console.log((e.stdout || '') + (e.stderr || ''));
  mal('la no regresión falló sobre el archivo regenerado');
}

// ── 6. lo que NO se puede regenerar, declarado como tal ──
console.log('\n── los agregados que dependen de insumos que no están en el repositorio ──');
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
console.log(`\n${malos.length ? `RECHAZA: ${malos.length} problema(s)` : 'ACEPTA: todo número declarado regenerable se regeneró desde el repositorio, y lo que no, está declarado'}`);
process.exit(malos.length ? 1 : 0);
