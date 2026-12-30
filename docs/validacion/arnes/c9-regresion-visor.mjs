// C9.2 — No regresión: el JSON de campaña contra la pestaña Complejo.
//
// Uso:
//   node c9-regresion-visor.mjs <ruta/alfa/index.html> <campana.json> <carpeta con los .dlg> \
//        [--receptor archivo.pdbqt]
//
// La pregunta que contesta: ¿el JSON dice lo mismo que diría la pestaña Complejo con esos
// mismos archivos? No alcanza con que el exportador use las funciones del lector: el
// exportador DERIVA cosas (elige qué RMSD al cristal informar, arma la huella de contactos
// con un tope de poses), y es ahí donde se puede desviar.
//
// Por eso este arnés no mira el código del exportador: corre la rutina de la propia
// pestaña —`calcularMapa`, la que dibuja el mapa de contactos de C8— sobre los .dlg
// originales, y compara contra lo que quedó escrito en el JSON. El truco para poder
// correrla es que el módulo se arma acá, así que se le puede agregar al final un par de
// funciones que escriben sus variables de módulo (`conjuntos`, `receptorTxt`), que es lo
// que hace la pestaña cuando el usuario carga los archivos.
//
// Tolerancias (fijadas en 09-visor-campana.md antes de correr):
//   energías 1e-2 kcal/mol, fracciones de contacto 1e-3, RMSD 1e-2 Å, poblaciones exactas.
import { readFileSync, readdirSync } from 'fs';
import { createHash } from 'crypto';
import { basename } from 'path';

const args = process.argv.slice(2);
const pos = args.filter((a) => !a.startsWith('--'));
const opt = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; };
if (pos.length < 3) {
  console.error('uso: node c9-regresion-visor.mjs <alfa/index.html> <campana.json> <carpeta .dlg> [--receptor r.pdbqt]');
  process.exit(2);
}
const [RUTA_HTML, RUTA_JSON, CARPETA] = pos;
const RUTA_REC = opt('receptor', null);
const TOL_E = 1e-2, TOL_F = 1e-3, TOL_R = 1e-2;

const src = readFileSync(RUTA_HTML, 'utf8');
const ini = src.indexOf('const TIPO_ELEM');
const fin = src.indexOf('function pintarSelPoses');   // incluye el mapa de contactos de C8
if (ini < 0 || fin < 0) { console.error('no encontré el bloque de la pestaña Complejo'); process.exit(3); }
// $() y $3Dmol sólo existen en el navegador; calcularMapa escribe en $('pieMapa').textContent
// y lee $('mapaContactos'), nada de lo cual hace falta para el número que devuelve.
const stub = 'const $ = () => ({ textContent: "", innerHTML: "", disabled: false, classList: { toggle() {} } });\n'
  + 'const $3Dmol = { elementColors: { defaultColors: {} } };\n'
  // receptorTxt lo declara la pestaña Docking, que queda fuera de este corte
  + 'let receptorTxt = "";\n';
// Las dos funciones que se agregan al final viven en el mismo ámbito que el código de la
// pestaña, así que pueden escribir sus variables de módulo: es exactamente lo que hace la
// pestaña cuando el usuario elige el receptor y los archivos de poses.
const extra = `
export function _cargar(archivos, rec) { conjuntos = archivos.map(([t, n]) => leerConjunto(t, n)); receptorTxt = rec || ''; conjActual = 0; }
export { calcularMapa, clusterElegido, leerConjunto, TOPE_POSES };
`;
const { _cargar, calcularMapa, clusterElegido, leerConjunto, TOPE_POSES } =
  await import('data:text/javascript,' + encodeURIComponent(stub + src.slice(ini, fin) + extra));

const campana = JSON.parse(readFileSync(RUTA_JSON, 'utf8'));
const recTxt = RUTA_REC ? readFileSync(RUTA_REC, 'utf8') : null;

const enDisco = new Map();
(function rec_(d) {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = d + '/' + e.name;
    if (e.isDirectory()) rec_(p);
    else if (/\.dlg$/i.test(e.name)) enDisco.set(basename(e.name, '.dlg'), p);
  }
})(CARPETA);

const malos = [];
const falta = (c, q) => malos.push(`${c.archivo_corto || c.ligando}: ${q}`);
let comparados = 0, conMapa = 0, saltados = 0;

// Esquema 2: todo número del JSON viene como {v, expr, de}. Sacarlo con esta función y no
// a mano es, además, la verificación de la compuerta 2 sobre el archivo exportado: si a un
// valor le falta la expresión o el origen, el arnés RECHAZA en vez de comparar el número.
const vv = (x, donde) => {
  if (x === null) return null;
  if (typeof x !== 'object' || x.v === undefined) {
    malos.push(`${donde}: el valor no viene como {v, expr, de} (${JSON.stringify(x)})`); return NaN;
  }
  if (!x.expr) { malos.push(`${donde}: el valor ${x.v} viene sin expresión`); return NaN; }
  if (!x.de) { malos.push(`${donde}: el valor ${x.v} viene sin origen`); return NaN; }
  return x.v;
};

if (campana.esquema !== 'chetool-campana/2') {
  console.error(`este arnés lee el esquema chetool-campana/2 y el archivo dice «${campana.esquema}»`);
  process.exit(5);
}

for (const c of campana.corridas) {
  // (6) una corrida no leída no se compara: se cuenta y se nombra, nunca se rellena
  if (c.leido === false) { saltados++; continue; }
  const p = enDisco.get(c.archivo_corto ? c.archivo_corto.replace(/\.dlg$/i, '') : c.ligando);
  if (!p) continue;
  comparados++;
  // C9.3: el SHA-256 que anotó el JSON tiene que ser el del archivo que está en disco
  const crudo = readFileSync(p);
  const sha = createHash('sha256').update(crudo).digest('hex');
  if (sha !== c.sha256) falta(c, `SHA-256 distinto: el JSON dice ${String(c.sha256).slice(0, 12)}… y el archivo da ${sha.slice(0, 12)}…`);
  const conj = leerConjunto(crudo.toString('utf8'), c.ligando);

  // ── clusters ──
  if (conj.clusters.length !== c.clusters.length) falta(c, `clusters ${conj.clusters.length} vs ${c.clusters.length}`);
  else conj.clusters.forEach((x, i) => {
    const y = c.clusters[i];
    if (x.rank !== y.rank) falta(c, `rank ${x.rank} vs ${y.rank}`);
    if (x.n !== y.n) falta(c, `cluster ${x.rank}: población ${x.n} vs ${y.n}`);
    const mej = vv(y.dg_mejor, `${c.archivo_corto} cluster ${y.rank} ΔG mejor`);
    const med = vv(y.dg_medio, `${c.archivo_corto} cluster ${y.rank} ΔG medio`);
    if (Math.abs(x.mejor - mej) > TOL_E) falta(c, `cluster ${x.rank}: ΔG mejor ${x.mejor} vs ${mej}`);
    if (Math.abs(x.media - med) > TOL_E) falta(c, `cluster ${x.rank}: ΔG medio ${x.media} vs ${med}`);
    if (x.runs.join(' ') !== y.runs.join(' ')) falta(c, `cluster ${x.rank}: corridas distintas`);
  });

  // ── poses contra el número de corridas declarado (lo mismo que mira C9.1) ──
  const nPosesJson = vv(c.n_poses, `${c.archivo_corto} n_poses`);
  if (conj.poses.length !== nPosesJson) falta(c, `poses ${conj.poses.length} vs ${nPosesJson}`);

  // ── cluster elegido ──
  const el = clusterElegido(conj);
  if (!el !== !c.elegido) falta(c, 'uno de los dos no elige cluster');
  else if (el) {
    if (el.rank !== c.elegido.rank) falta(c, `cluster elegido ${el.rank} vs ${c.elegido.rank}`);
    if (!!el.sinPoblacion !== !!c.elegido.sin_poblacion) falta(c, 'marca de población distinta');
    if (!!el.distintoDelRank1 !== !!c.elegido.distinto_del_rank1) falta(c, 'marca de rank 1 distinta');
  }

  // ── RMSD al cristal, por cluster ──
  conj.clusters.forEach((x, i) => {
    const y = c.clusters[i]; if (!y) return;
    const miembros = x.idx.map((k) => conj.poses[k]);
    const esperado = conj.meta.xray && miembros[0] && miembros[0].rmsdRef !== undefined ? miembros[0].rmsdRef : null;
    const dado = y.rmsd_cristal_mejor === null || y.rmsd_cristal_mejor === undefined
      ? null : vv(y.rmsd_cristal_mejor, `${c.archivo_corto} cluster ${y.rank} RMSD al cristal`);
    if ((esperado === null) !== (dado === null)) falta(c, `cluster ${x.rank}: uno informa RMSD al cristal y el otro no`);
    else if (esperado !== null && Math.abs(esperado - dado) > TOL_R) falta(c, `cluster ${x.rank}: RMSD ${esperado} vs ${dado}`);
  });

  // ── huella de contactos: se corre la MISMA rutina que dibuja el mapa de la pestaña ──
  if (recTxt && c.contactos) {
    conMapa++;
    _cargar([[crudo.toString('utf8'), c.ligando]], recTxt);
    const d = await calcularMapa(true);          // true = todo el cluster, como el mapa de C8
    const f = d.filas[0];
    if (f.nPoses !== c.contactos.n_poses) falta(c, `poses del mapa ${f.nPoses} vs ${c.contactos.n_poses}`);
    if (c.contactos.residuos.length !== c.contactos.frac.length)
      falta(c, `la huella trae ${c.contactos.residuos.length} residuos y ${c.contactos.frac.length} fracciones`);
    const aquí = [...f.cuenta.keys()].sort(), allá = [...c.contactos.residuos].sort();
    if (aquí.join('|') !== allá.join('|')) falta(c, `residuos distintos (${aquí.length} vs ${allá.length})`);
    else for (const r of aquí) {
      const fr = f.cuenta.get(r).n / f.nPoses;
      const fr2 = vv(c.contactos.frac[c.contactos.residuos.indexOf(r)], `${c.archivo_corto} contacto ${r}`);
      if (Math.abs(fr - fr2) > TOL_F + 5e-4) falta(c, `${r}: fracción ${fr.toFixed(4)} vs ${fr2}`);
    }
  }
}

// (5) el horizonte, siempre: contra qué denominador vale este veredicto
const hz = campana.horizonte || {};
console.log(`horizonte del JSON: ${hz.alcance || '(sin declarar)'} · exportado en el commit ${campana.exportador && campana.exportador.commit}`);
console.log(`comparados ${comparados} archivos de los ${campana.corridas.length} del JSON `
  + `(${conMapa} con huella de contactos, ${saltados} no leídos que no se comparan) | tope de poses del mapa ${TOPE_POSES}`);
if (saltados) console.log(`   no leídos: ${campana.corridas.filter((c) => c.leido === false).map((c) => c.archivo_corto).join(', ')}`);
console.log(malos.length ? `DIFERENCIAS: ${malos.length}` : 'sin diferencias → ACEPTA');
for (const m of malos.slice(0, 20)) console.log('  ', m);
process.exit(malos.length ? 1 : 0);
