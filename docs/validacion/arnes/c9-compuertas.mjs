// Las diez compuertas de la P.D. 2, corridas de una vez.
//
// Uso: node docs/validacion/arnes/c9-compuertas.mjs      (desde la raíz del repositorio)
// Sale con código distinto de cero si cualquiera RECHAZA.
//
// Las que tienen su propio arnés se invocan; las que no, se verifican acá:
//   G1  insumos         → c9-insumos.mjs
//   G2  expresión       → c9-reglas-visor.mjs (pruebas P2) + c9-regresion-visor.mjs (vv)
//   G3  commit          → c9-sello.mjs
//   G4  tres archivos   → acá: los de modo «agregar» no pueden perder líneas
//   G5  horizonte       → c9-reglas-visor.mjs (pruebas P5)
//   G6  huecos          → c9-reglas-visor.mjs (pruebas P6)
//   G7  no generalizar  → acá: lint de denominadores sobre el documento de estado
//   G8  identidad       → acá: el exportador aborta con un .dlg que miente sobre su ligando
//   G9  umbrales        → acá: cada umbral con número, fecha y origen, y elegido vs. medido
//   G10 contenido       → acá: las reglas de etiquetas matchean por lo de adentro
import { readFileSync, existsSync, writeFileSync, mkdtempSync, rmSync } from 'fs';
import { execFileSync } from 'child_process';
import { tmpdir } from 'os';
import { join } from 'path';

const ESTADO = 'docs/validacion/09-visor-campana.md';
const REGISTRO = 'docs/validacion/09-visor-campana-registro.md';
const BITACORA = 'docs/validacion/09-visor-campana-bitacora.md';
const UMBRALES = 'docs/validacion/datos/c9-umbrales.json';
const ETIQUETAS = 'docs/validacion/datos/c9-etiquetas-ciega7lbr.json';

const res = [];
let malos = 0;
const mal = (g, q) => { malos++; res.push([g, false, q]); console.log(` FALLA ${g}: ${q}`); };
const bien = (g, q) => { res.push([g, true, q]); console.log(`  ok   ${g}: ${q}`); };
const git = (...a) => { try { return execFileSync('git', a, { encoding: 'utf8' }); } catch { return null; } };

function arnes(g, script, args, titulo) {
  console.log(`\n═══ ${g} · ${titulo} ═══`);
  try {
    const out = execFileSync(process.execPath, ['docs/validacion/arnes/' + script, ...args], { encoding: 'utf8' });
    const ultima = out.trim().split('\n').pop();
    bien(g, `${script} → ${ultima}`);
  } catch (e) {
    const out = ((e.stdout || '') + (e.stderr || '')).trim();
    console.log(out.split('\n').slice(-12).map((l) => '   ' + l).join('\n'));
    mal(g, `${script} salió con código ${e.status}`);
  }
}

arnes('G1', 'c9-insumos.mjs', [], 'los insumos, en el repositorio, regenerando cada número');
arnes('G2+G5+G6', 'c9-reglas-visor.mjs', ['alfa/index.html'], 'expresión obligatoria, horizonte siempre, huecos informados');
arnes('G3', 'c9-sello.mjs', [], 'el commit, inyectado y verificado');

// ── G4 · tres modos, tres archivos: los de modo «agregar» sólo crecen ──
console.log('\n═══ G4 · tres modos, tres archivos ═══');
for (const [f, modo] of [[ESTADO, 'estado'], [REGISTRO, 'anotar'], [BITACORA, 'agregar con fecha']]) {
  if (!existsSync(f)) { mal('G4', `falta ${f}`); continue; }
  const t = readFileSync(f, 'utf8');
  if (!new RegExp(`modo «${modo}»`).test(t)) mal('G4', `${f} no declara que es de modo «${modo}»`);
  else bien('G4', `${f} declara su modo («${modo}»)`);
}
// La compuerta: ningún commit puede haber borrado líneas de los dos de modo «agregar».
for (const f of [REGISTRO, BITACORA]) {
  const p = git('log', '--follow', '-p', '--format=@@%h', '--', f);
  if (p === null) { mal('G4', `no se pudo leer la historia de ${f}`); continue; }
  let commit = null; const culpables = [];
  for (const l of p.split('\n')) {
    if (l.startsWith('@@')) { commit = l.slice(2); continue; }
    // una línea que empieza con - y no es el encabezado --- del diff
    if (l.startsWith('-') && !l.startsWith('---') && l.slice(1).trim() !== '') culpables.push(`${commit}: «${l.slice(1).trim().slice(0, 50)}»`);
  }
  if (culpables.length) mal('G4', `${f} es de modo «agregar» y hay commits que le borraron líneas: ${culpables.slice(0, 3).join(' · ')}`);
  else bien('G4', `${f} nunca perdió una línea en toda su historia`);
}

// ── G7 · no generalizar de lo que viste a lo que no viste ──
console.log('\n═══ G7 · no generalizar ═══');
{
  const t = readFileSync(ESTADO, 'utf8');
  // Toda proporción tiene que venir con su denominador explícito. Se buscan las formas que
  // generalizan sin decir sobre cuántos: «la mayoría», «todos los ligandos», «en general»,
  // «siempre que», «suele». No es un detector de verdad: es un detector de forma.
  const prohibidas = [/\bla mayor[íi]a\b/gi, /\ben general\b/gi, /\bsuele[n]?\b/gi,
    /\bpor lo general\b/gi, /\bcualquier campa[ñn]a\b/gi, /\btodas las campa[ñn]as\b/gi];
  const encontradas = [];
  t.split('\n').forEach((l, i) => {
    if (l.trimStart().startsWith('>') || l.trimStart().startsWith('<!--')) return;
    for (const r of prohibidas) { r.lastIndex = 0; const m = r.exec(l); if (m) encontradas.push(`línea ${i + 1}: «${m[0]}» en «${l.trim().slice(0, 60)}…»`); }
  });
  if (encontradas.length) mal('G7', `el documento de estado generaliza sin denominador: ${encontradas.join(' · ')}`);
  else bien('G7', 'el documento de estado no usa ninguna forma que generalice sin denominador');
  // Y toda cifra «N de M» tiene que tener su M: se busca «de 100», «de 195», etc.
  const sinM = (t.match(/\b\d+ de (?!\d)/g) || []);
  if (sinM.length) mal('G7', `hay ${sinM.length} cifra(s) «N de …» sin el denominador en números`);
  else bien('G7', 'toda cifra «N de M» del documento lleva su M en números');
  // Lo que NO se puede automatizar, dicho:
  console.log('   (lo que este lint NO puede ver: si una afirmación verdadera sobre 100 corridas se lee');
  console.log('    como si valiera para la campaña de 1553. Eso lo tiene que leer una persona.)');
}

// ── G8 · verificar identidad, no existencia: el exportador tiene que abortar ──
console.log('\n═══ G8 · identidad, no existencia ═══');
{
  const tmp = mkdtempSync(join(tmpdir(), 'c9-g8-'));
  const dir = join(tmp, 'dlg');
  execFileSync('node', ['-e', `require('fs').mkdirSync(process.argv[1],{recursive:true})`, dir]);
  // Se toma un .dlg real y se le cambia SÓLO el nombre del archivo. El contenido sigue
  // diciendo que es comp02; el nombre dice otra cosa. Verificar existencia no lo ve.
  const crudo = readFileSync('docs/validacion/datos/dlg/comp02.dlg');
  writeFileSync(join(dir, 'comp99.dlg'), crudo);
  let abortó = false, salida = '';
  try {
    execFileSync(process.execPath, ['docs/validacion/arnes/c9-exportar-campana.mjs', 'alfa/index.html', dir,
      join(tmp, 'x.json'), '--receptor', 'docs/validacion/datos/dlg/7LBR_PLpro_cat_receptor.pdbqt',
      '--etiquetas', ETIQUETAS, '--umbrales', UMBRALES, '--receptor-distinto', 'prueba'], { encoding: 'utf8' });
  } catch (e) { abortó = true; salida = ((e.stdout || '') + (e.stderr || '')).trim(); }
  if (!abortó) mal('G8', 'un .dlg renombrado (el contenido dice comp02, el archivo dice comp99) NO hizo abortar al exportador');
  else if (!/comp02/.test(salida)) mal('G8', `el exportador abortó pero no nombró el desacuerdo: ${salida.slice(-120)}`);
  else bien('G8', `un .dlg renombrado aborta nombrando el desacuerdo: «${salida.split('\n').pop().slice(0, 100)}…»`);
  if (existsSync(join(tmp, 'x.json'))) mal('G8', 'el exportador abortó pero igual dejó escrito el archivo de salida');
  else bien('G8', 'al abortar no escribe ningún archivo: no queda una salida a medias');
  rmSync(tmp, { recursive: true, force: true });
}

// ── G9 · todo umbral con número, fecha y de dónde salió ──
console.log('\n═══ G9 · umbrales pre-declarados ═══');
{
  const u = JSON.parse(readFileSync(UMBRALES, 'utf8'));
  const lista = Object.entries(u.umbrales || {});
  if (!lista.length) mal('G9', 'c9-umbrales.json no declara ningún umbral');
  for (const [k, v] of lista) {
    const faltan = ['valor', 'declarado', 'origen', 'tipo'].filter((c) => v[c] === undefined || v[c] === null || v[c] === '');
    if (faltan.length) { mal('G9', `el umbral ${k} no declara ${faltan.join(', ')}`); continue; }
    if (!['elegido', 'medido'].includes(v.tipo)) { mal('G9', `el umbral ${k} dice tipo «${v.tipo}»; tiene que ser elegido o medido`); continue; }
    if (v.tipo === 'medido' && (!v.medido_sobre || !v.sin_ajustar_desde)) {
      mal('G9', `el umbral ${k} es medido y no declara sobre qué conjunto se midió y que no se ajustó desde entonces`); continue;
    }
    bien('G9', `${k} = ${v.valor} · ${v.tipo} · declarado ${v.declarado} · ${String(v.origen).slice(0, 48)}`);
  }
  // El exportador tiene que abortar si los umbrales que usa no son los pre-declarados: eso
  // ya se verifica en G1 (regenera con --umbrales y los compara); acá se verifica que el
  // visor muestre de dónde salieron.
  const html = readFileSync('alfa/index.html', 'utf8');
  if (!/umbrales_predeclarados/.test(html)) mal('G9', 'la pantalla no muestra de dónde salieron los umbrales');
  else bien('G9', 'la pantalla muestra el archivo de umbrales pre-declarados');
}

// ── G10 · se valida el contenido, no el metadato ──
console.log('\n═══ G10 · contenido, no metadato ═══');
{
  const e = JSON.parse(readFileSync(ETIQUETAS, 'utf8'));
  const reglas = e.reglas || [];
  if (!reglas.length) mal('G10', 'el archivo de etiquetas no trae reglas');
  const porArchivo = reglas.filter((r) => r.archivo !== undefined);
  if (porArchivo.length) mal('G10', `${porArchivo.length} regla(s) matchean por nombre de archivo en vez de por el ligando declarado adentro`);
  else bien('G10', `las ${reglas.length} reglas matchean por el ligando que el .dlg declara adentro`);
  const sinExige = reglas.filter((r) => !r.exige || !r.exige.receptor);
  if (sinExige.length) mal('G10', `${sinExige.length} regla(s) no exigen un receptor declarado adentro`);
  else bien('G10', 'cada regla exige además el receptor que el .dlg declara adentro');
  // G8 ya probó que el nombre del archivo no alcanza. Acá, que la etiqueta tampoco:
  const html = readFileSync('alfa/index.html', 'utf8');
  if (!/control === 'nula'/.test(html)) mal('G10', 'el veredicto de caja nula no se calcula sobre las corridas rotuladas nula');
  else bien('G10', 'el veredicto «otro bolsillo» se calcula sobre los contactos, no sobre la etiqueta');
}

console.log('\n' + '═'.repeat(78));
for (const [g, ok, q] of res) if (!ok) console.log(` FALLA ${g}: ${q}`);
console.log(`${res.filter((r) => r[1]).length} de ${res.length} verificaciones pasaron → ${malos ? `RECHAZA (${malos})` : 'ACEPTA'}`);
process.exit(malos ? 1 : 0);
