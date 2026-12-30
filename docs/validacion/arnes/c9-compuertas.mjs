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

// Los insumos de la campaña no están en este repositorio: es público y son resultados sin
// publicar (issue #5, 2026-12-30). Las compuertas que los necesitan —G1, que regenera cada
// número, y G8, que exige que un .dlg mentiroso haga abortar al exportador— tienen un tercer
// veredicto: NO VERIFICABLE ACÁ. No cuenta como verde. Una suite que dijera ACEPTA sin haber
// podido correr G1 estaría diciendo que verificó algo que no verificó.
let noVerificables = 0;
const nv = (g, q) => { noVerificables++; res.push([g, null, q]); console.log(`  n/v  ${g}: ${q}`); };
const iFlag = process.argv.indexOf('--insumos');
const INSUMOS = iFlag > -1 ? process.argv[iFlag + 1] : process.env.C9_INSUMOS;

function arnes(g, script, args, titulo) {
  console.log(`\n═══ ${g} · ${titulo} ═══`);
  try {
    const out = execFileSync(process.execPath, ['docs/validacion/arnes/' + script, ...args], { encoding: 'utf8' });
    const ultima = out.trim().split('\n').pop();
    bien(g, `${script} → ${ultima}`);
  } catch (e) {
    const out = ((e.stdout || '') + (e.stderr || '')).trim();
    console.log(out.split('\n').slice(-12).map((l) => '   ' + l).join('\n'));
    if (e.status === 2) nv(g, `${script} no pudo verificar: faltan los insumos privados (--insumos)`);
    else mal(g, `${script} salió con código ${e.status}`);
  }
}

arnes('G1', 'c9-insumos.mjs', INSUMOS ? ['--insumos', INSUMOS] : [],
  'cada número publicado, regenerado desde los insumos privados');
// G2, G5 y G6 se verifican sobre el codigo REAL de la pagina publicada. Hasta la fusion
// del 2026-12-30 eso era `c9-reglas-visor.mjs`, 33 reglas contra el bloque de campania de
// `claude/visor-campana`. La fusion reemplazo ese bloque por el del otro linaje, asi que
// ese arnes dejo de encontrar que probar (salia con codigo 3, no en rojo: sin sujeto).
// Quien verifica las tres compuertas sobre la pagina fusionada es `c9-logica.mjs`, que
// extrae el bloque de campania de `alfa/index.html` y lo corre de verdad:
//   P2 expresion  -> «P2 · numeros con origen», «P2 · expresion a la vista»
//   P5 horizonte  -> «horizonte N de M» y «P5 · se muestra aunque N sea igual a M»
//   P6 huecos     -> el bloque sin media_dg / sin n_pesados / sin lista de corridas
// `c9-reglas-visor.mjs` queda en el repositorio: es el registro de esas 33 reglas y
// sigue corriendo contra la pagina de su linaje, que ya no es la que se publica.
arnes('G2+G5+G6', 'c9-logica.mjs', [], 'expresión obligatoria, horizonte siempre (también con N = M), huecos informados');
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
  // Se lint-ea el documento SIN lo que está entre backticks: citar una forma prohibida para
  // documentar que está prohibida no es usarla. Es un agujero a propósito y angosto —quien
  // quiera evadir el lint tiene que poner su generalización entre backticks, que se ve.
  const t = readFileSync(ESTADO, 'utf8').replace(/`[^`\n]*`/g, '`…`');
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
  // Y toda proporción «N de M» tiene que traer su M en números: «7 de las 100», no «7 de
  // las corridas». Se descuentan las fechas («30 de diciembre») y las referencias
  // estructurales («punto 4 de la P.D. 2», «el cluster 1 de AutoDock»), que no son
  // proporciones. Que esto sea un lint de forma y no de verdad está dicho más abajo.
  const MESES = /^(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)/i;
  const sinM = [];
  for (const m of t.matchAll(/(?<![\w-])(\d+) de ([^\n]{0,18})/g)) {
    const cola = m[2];
    if (MESES.test(cola.trim())) continue;                 // una fecha
    if (/^(la P\.?D\.?|AutoDock|este|esta|nuestro)/i.test(cola.trim())) continue;  // referencia, no proporción
    if (/\d/.test(cola)) continue;                          // el denominador está
    sinM.push(`«${m[1]} de ${cola.trim().slice(0, 24)}…»`);
  }
  if (sinM.length) mal('G7', `hay ${sinM.length} proporción(es) «N de …» sin el denominador en números: ${sinM.slice(0, 4).join(' · ')}`);
  else bien('G7', 'toda proporción «N de M» del documento lleva su M en números');
  // Lo que NO se puede automatizar, dicho:
  console.log('   (lo que este lint NO puede ver: si una afirmación verdadera sobre 100 corridas se lee');
  console.log('    como si valiera para la campaña de 1553. Eso lo tiene que leer una persona.)');
}

// ── G8 · verificar identidad, no existencia: el exportador tiene que abortar ──
console.log('\n═══ G8 · identidad, no existencia ═══');
if (!INSUMOS || !existsSync(join(INSUMOS, 'ciega_7lbr_dlg', 'comp02.dlg'))) {
  nv('G8', 'hace falta un .dlg real para renombrarlo y ver abortar al exportador; vive del lado privado (--insumos)');
} else {
  const tmp = mkdtempSync(join(tmpdir(), 'c9-g8-'));
  const dir = join(tmp, 'dlg');
  execFileSync('node', ['-e', `require('fs').mkdirSync(process.argv[1],{recursive:true})`, dir]);
  // Se toma un .dlg real y se le cambia SÓLO el nombre del archivo. El contenido sigue
  // diciendo que es comp02; el nombre dice otra cosa. Verificar existencia no lo ve.
  const crudo = readFileSync(join(INSUMOS, 'ciega_7lbr_dlg', 'comp02.dlg'));
  writeFileSync(join(dir, 'comp99.dlg'), crudo);
  let abortó = false, salida = '';
  try {
    execFileSync(process.execPath, ['docs/validacion/arnes/c9-exportar-campana.mjs', 'alfa/index.html', dir,
      join(tmp, 'x.json'), '--receptor', join(INSUMOS, '7LBR_PLpro_cat_receptor.pdbqt'),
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
  const lista = u.umbrales || [];
  if (!lista.length) mal('G9', 'c9-umbrales.json no declara ningún umbral');
  for (const v of lista) {
    const k = v.nombre || '(sin nombre)';
    const faltan = ['nombre', 'valor', 'clase', 'declarado_el', 'origen', 'donde_vive']
      .filter((c) => v[c] === undefined || v[c] === null || v[c] === '');
    if (faltan.length) { mal('G9', `el umbral ${k} no declara ${faltan.join(', ')}`); continue; }
    if (!['elegido', 'medido'].includes(v.clase)) { mal('G9', `el umbral ${k} dice clase «${v.clase}»; tiene que ser elegido o medido`); continue; }
    // El apunte del peer sobre el punto 9: un umbral MEDIDO no se puede pre-declarar sin
    // mentir, así que se le exige otra cosa — sobre qué se midió, cuándo, y que no se haya
    // tocado desde entonces. Y que no se haya ajustado DESPUÉS de ver un resultado.
    if (v.clase === 'medido') {
      const f2 = ['medido_el', 'medido_sobre', 'nunca_ajustado_desde'].filter((c) => !v[c]);
      if (f2.length) { mal('G9', `el umbral ${k} es medido y no declara ${f2.join(', ')}`); continue; }
    } else if (!v.nunca_ajustado_desde) { mal('G9', `el umbral ${k} no declara desde cuándo no se ajusta`); continue; }
    // La compuerta de verdad: el valor que está en el código tiene que ser éste. No alcanza
    // con declararlo: si alguien lo cambia en alfa/index.html, acá falla.
    const donde = String(v.donde_vive);
    const m = donde.match(/^alfa\/index\.html,\s*const (\w+)/);
    if (m) {
      const html = readFileSync('alfa/index.html', 'utf8');
      const enCodigo = html.match(new RegExp(`const ${m[1]}\\s*=\\s*([-\\d.]+)`));
      if (!enCodigo) mal('G9', `${k} dice vivir en «const ${m[1]}» de alfa/index.html y ahí no está`);
      else if (Math.abs(parseFloat(enCodigo[1]) - v.valor) > 1e-9)
        mal('G9', `${k} está pre-declarado en ${v.valor} y el código tiene ${enCodigo[1]}: alguien lo cambió sin pasar por la pre-declaración`);
      else bien('G9', `${k} = ${v.valor} (${v.clase}, declarado ${v.declarado_el}) y el código tiene el mismo valor`);
      continue;
    }
    const m2 = donde.match(/^(docs\/validacion\/arnes\/[\w.-]+), const (\w+)/);
    if (m2 && existsSync(m2[1])) {
      const enCodigo = readFileSync(m2[1], 'utf8').match(new RegExp(`${m2[2]}\\s*=\\s*([-\\d.e]+)`));
      if (!enCodigo) mal('G9', `${k} dice vivir en «const ${m2[2]}» de ${m2[1]} y ahí no está`);
      else if (Math.abs(parseFloat(enCodigo[1]) - v.valor) > 1e-12)
        mal('G9', `${k} está pre-declarado en ${v.valor} y ${m2[1]} tiene ${enCodigo[1]}`);
      else bien('G9', `${k} = ${v.valor} (${v.clase}, declarado ${v.declarado_el}) y ${m2[1]} tiene el mismo valor`);
    } else {
      mal('G9', `${k} dice vivir en «${donde.slice(0, 50)}», que este arnés no sabe verificar: o se escribe en una forma verificable, o el umbral no está bajo compuerta`);
    }
  }
  // El exportador tiene que abortar si los umbrales que usa no son los pre-declarados: eso
  // ya se verifica en G1 (regenera con --umbrales y los compara); acá se verifica que el
  // visor muestre de dónde salieron.
  const html = readFileSync('alfa/index.html', 'utf8');
  // La pantalla tiene que nombrar el archivo de donde salieron los umbrales. Los dos
  // linajes lo hacen con nombres distintos (`umbrales_predeclarados` el mio,
  // `umbrales-c9.json` el de la pagina fusionada): se acepta cualquiera de los dos
  // nombres de archivo, pero NO que no haya ninguno. Si alguien saca la mencion, falla.
  const nombraUmbrales = /umbrales-c9\.json/.test(html) || /c9-umbrales\.json/.test(html)
                      || /umbrales_predeclarados/.test(html);
  const diceQueEsPredeclarado = /pre-declarad/i.test(html);
  if (!nombraUmbrales) mal('G9', 'la pantalla no nombra el archivo de umbrales pre-declarados');
  else if (!diceQueEsPredeclarado) mal('G9', 'la pantalla nombra el archivo de umbrales pero no dice que el umbral esta pre-declarado');
  else bien('G9', 'la pantalla nombra el archivo de umbrales y dice que estan pre-declarados');
}

// ── G10 · se valida el contenido, no el metadato ──
console.log('\n═══ G10 · contenido, no metadato ═══');
{
  const e = JSON.parse(readFileSync(ETIQUETAS, 'utf8'));
  const reglas = e.reglas || [];
  if (!reglas.length) mal('G10', 'el archivo de etiquetas no trae reglas');
  const porArchivo = reglas.filter((r) => r.archivo !== undefined || r.ligando === undefined);
  if (porArchivo.length) mal('G10', `${porArchivo.length} regla(s) matchean por nombre de archivo en vez de por el ligando declarado adentro`);
  else bien('G10', `las ${reglas.length} reglas matchean por el ligando que el .dlg declara adentro`);
  const sinExige = reglas.filter((r) => !r.exige || !r.exige.receptor);
  if (sinExige.length) mal('G10', `${sinExige.length} regla(s) no exigen un receptor declarado adentro`);
  else bien('G10', 'cada regla exige además el receptor que el .dlg declara adentro');
  // G8 ya probó que el nombre del archivo no alcanza. Acá, que la etiqueta tampoco:
  const html = readFileSync('alfa/index.html', 'utf8');
  // El veredicto de la caja nula tiene que salir de los CONTACTOS, no del rotulo. En la
  // pagina fusionada eso vive en campVeredictoCajaNula, que mide con el motor de C8 y
  // dice «OTRO BOLSILLO» cuando la caja rotulada nula igual toca la proteina. Tres cosas
  // que tienen que estar las tres: que exista la funcion, que mida contactos de verdad, y
  // que no de por bueno el rotulo cuando no puede medir.
  if (!/function campVeredictoCajaNula/.test(html))
    mal('G10', 'no hay veredicto de caja nula calculado aparte del rotulo del JSON');
  else if (!/campVeredictoCajaNula[\s\S]{0,3000}?analizar\(leerPDBQT/.test(html))
    mal('G10', 'el veredicto de caja nula no mide contactos: no llama al motor de C8');
  else if (!/OTRO BOLSILLO/.test(html))
    mal('G10', 'el veredicto no nombra «otro bolsillo»: una caja nula que toca la proteina no es ningun sitio, es otro sitio');
  else if (!/queda sin respaldo/.test(html))
    mal('G10', 'cuando no se puede medir, el rotulo tiene que quedar SIN RESPALDO y decirlo; no darse por bueno');
  else bien('G10', 'el veredicto «otro bolsillo» se calcula sobre los contactos, no sobre la etiqueta, y sin poder medir deja el rotulo sin respaldo');
}

console.log('\n' + '═'.repeat(78));
for (const [g, ok, q] of res) if (ok === false) console.log(` FALLA ${g}: ${q}`);
for (const [g, ok, q] of res) if (ok === null) console.log(`  n/v  ${g}: ${q}`);
const verdes = res.filter((r) => r[1] === true).length;
// Tres veredictos. «ACEPTA LO VERIFICABLE» sale con código 2 a propósito: desde un clon sin
// los insumos privados, esta suite NO alcanza para publicar. El sello (G3) es el que lo
// impide: exige la constancia fechada que deja c9-insumos.mjs al correr en verde.
const veredicto = malos ? `RECHAZA (${malos})`
  : noVerificables ? `ACEPTA LO VERIFICABLE — ${noVerificables} compuerta(s) no se pudieron verificar acá (faltan los insumos privados: --insumos)`
  : 'ACEPTA';
console.log(`${verdes} de ${res.length} verificaciones pasaron → ${veredicto}`);
process.exit(malos ? 1 : (noVerificables ? 2 : 0));
