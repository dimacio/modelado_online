// c9-logica.mjs — test FUNCIONAL del código real de la pestaña Campaña sin navegador.
// Extrae la sección Campaña de alfa/index.html, la evalúa con stubs mínimos y
// verifica la compuerta C9.4 en los dos sentidos con el JSON dev del repo.
import fs from 'fs';
import { fileURLToPath } from 'node:url';

const html = fs.readFileSync(fileURLToPath(new URL('../../../alfa/index.html', import.meta.url)), 'utf-8');
const inicio = html.indexOf('// ───────────────────── Campaña (C9)');
const fin = html.indexOf('pintarSerie();', inicio);
if (inicio < 0 || fin < 0) { console.error('no se encontró la sección Campaña'); process.exit(1); }
const bloque = html.slice(inicio, fin);

const elems = new Map();
const stubFn = () => new Proxy(function () {}, {
  get: (_, k) => (k === Symbol.toPrimitive ? () => 'stub' : stubFn()),
  apply: () => stubFn(),
});
const stubEl = () => new Proxy({}, {
  get: (t, k) => {
    if (k in t) return t[k];
    if (k === 'value') return '';          // selects vacíos en un navegador
    if (k === 'classList') return { toggle() {}, add() {}, remove() {} };
    if (k === 'addEventListener') return (tipo, fn) => { t['on' + tipo] = fn; };
    if (k === 'style') return {};
    return stubFn();
  },
  set: (t, k, v) => { t[k] = v; return true; },
});
const $ = (id) => { if (!elems.has(id)) elems.set(id, stubEl()); return elems.get(id); };
const leerPDBQT = () => [];
const analizar = () => [];
const fetchStub = async (url) => {
  const ruta = decodeURIComponent(url).replace(/^datos-campana\//, '');
  const path = fileURLToPath(new URL('../../../alfa/datos-campana/' + ruta, import.meta.url));
  if (!fs.existsSync(path)) return { ok: false };
  return { ok: true, text: async () => fs.readFileSync(path, 'utf-8'),
           json: async () => JSON.parse(fs.readFileSync(path, 'utf-8')) };
};
// createElement tiene que servir para las dos cosas: contar las bajadas de CSV (el <a>
// que se crea y se clickea) y dejar construir los botones del panel vacío, que son
// elementos de verdad con addEventListener, style y appendChild.
const creados = [];
// Los avisos que la página inserta (el del fixture, el de las tajadas que faltan) no
// viven en el mapa de $(): se crean con createElement y se insertan. Se guardan acá
// para poder leerlos, que es lo que un visitante vería.
const creadoPorId = (id) => creados.find((e) => e.id === id);
const stubCreado = () => {
  const el = stubEl();
  creados.push(el);
  el.click = () => { entorno._csvClicks += 1; };
  Object.defineProperty(el, 'href', { set(v) { entorno._csvHref = v; }, configurable: true });
  Object.defineProperty(el, 'download', { set(v) { entorno._csvDownload = v; }, configurable: true });
  return el;
};
// El fetch se puede cambiar en caliente: las pruebas del particionado sirven un
// índice sintético (con una tajada que falta y otra con el hash cambiado) sin
// escribir nada en el repositorio.
let fetchImpl = fetchStub;
const fetchDyn = (u) => fetchImpl(u);
const entorno = { $, fetch: fetchDyn, leerPDBQT, analizar,
  document: { createElement: stubCreado },
  URL: { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} },
  Blob: class {}, window: globalThis, _csvClicks: 0 };
globalThis.window = globalThis;

const fn = new Function('$', 'fetch', 'leerPDBQT', 'analizar', 'document', 'URL', 'Blob', 'window',
  bloque + '\n; return { camp, campPintar, campRho, campNulo, campPintarMapa, campValor, campAbrir, campCargarJSON, campAvisoFixture, campCargarIndice };');
const api = fn(entorno.$, entorno.fetch, entorno.leerPDBQT, entorno.analizar,
               entorno.document, entorno.URL, entorno.Blob, entorno.window);
const { camp, campPintar, campRho, campPintarMapa, campAbrir, campCargarJSON,
        campAvisoFixture, campCargarIndice } = api;

let fallos = 0;
const ok = (nombre, cond, detalle) => {
  console.log((cond ? 'OK    ' : 'FALLA ') + nombre + (cond ? '' : ' — ' + detalle));
  if (!cond) fallos += 1;
};

// ── compuerta 6: abrir la pestaña NO rellena el hueco con el fixture ──
// Antes del 2026-12-30 campAbrir() se caía sola al campana-dev.json cuando no había
// campaña, y esta misma prueba afirmaba «JSON dev cargado (4 ligandos)». Eso es un
// hueco rellenado: el visitante de la página publicada vería números de fixture donde
// espera la campaña. Ahora se afirma lo contrario, y que el hueco se informa.
await campAbrir();   // el flujo real de apertura de la pestaña, sin campana.json
ok('abrir la pestaña NO carga el fixture solo',
   !camp.datos || !Array.isArray(camp.datos.ligandos) || camp.datos.ligandos.length === 0,
   camp.datos && camp.datos.ligandos && camp.datos.ligandos.length);
const vacio = String(elems.get('campEstado').innerHTML || '');
ok('el hueco se informa: nombra el archivo que falta',
   vacio.includes('datos-campana/campana.json'), vacio.slice(0, 160));
ok('el hueco se informa: dice dónde vive y que no es un olvido',
   vacio.includes('Drive') && vacio.includes('sin publicar'), vacio.slice(0, 160));

// ── y el fixture, pedido explícitamente, se carga Y se marca como fixture ──
await campCargarJSON('datos-campana/campana-dev.json');
campAvisoFixture();
ok('JSON dev cargado a pedido (4 ligandos)', camp.datos.ligandos.length === 4, camp.datos.ligandos.length);
const avisoFix = String(elems.get('campEstado').textContent || '');
ok('el fixture se declara fixture, en el estado',
   /FIXTURE DE DESARROLLO/.test(avisoFix) && /NO son resultados/.test(avisoFix),
   avisoFix.slice(0, 160));
const m = camp.datos.meta;
// ── P5 · el horizonte se declara SIEMPRE, tambien con N = M ──
// El fixture es 4 de 4 a proposito: el caso facil de omitir es justo ese. Un informe
// que calla el horizonte cuando leyo todo entrena a leer los otros sin preguntarlo.
ok('horizonte N de M', elems.get('campHorizonte').textContent.includes(`${m.n_leidos} de ${m.m_esperados}`),
   elems.get('campHorizonte').textContent);
ok('P5 · el horizonte se muestra aunque N sea igual a M',
   m.n_leidos === m.m_esperados
   && /\b4 de 4\b/.test(String(elems.get('campHorizonte').textContent || '')),
   `${m.n_leidos}/${m.m_esperados} · ` + elems.get('campHorizonte').textContent);
camp.actual = 0; campPintar();
ok('con control: energía visible', elems.get('campElegida').innerHTML.includes('ΔG elegido'),
   elems.get('campElegida').innerHTML.slice(0, 90));
ok('con control: control visible', elems.get('campControl').innerHTML.includes('control:'),
   elems.get('campControl').innerHTML.slice(0, 90));
// C9.3/P.D. 2: todo número lleva su expresión y su archivo de origen
const htmlElegida = elems.get('campElegida').innerHTML;
ok('P2 · números con origen (title con archivo)', htmlElegida.includes('title="') &&
   htmlElegida.includes(camp.datos.ligandos[0].archivo), htmlElegida.slice(0, 140));
ok('P2 · expresión a la vista', htmlElegida.includes('min(dG) entre clusters'),
   htmlElegida.slice(0, 140));
const rho = campRho();
ok('rho calculado (n>=2)', rho && rho.n >= 2 && Number.isFinite(rho.rho),
   JSON.stringify(rho && { rho: rho.rho, n: rho.n }));
// filtros y CSV (antes de la mutación C9.4 inversa, con los controles presentes)
ok('filtros poblaron (actual válido)', Number.isInteger(camp.actual) && camp.actual >= 0,
   camp.actual);
elems.get('campBuscar').value = 'x77';
elems.get('campBuscar').oninput();
const ligFiltrado = camp.datos.ligandos[camp.actual];
ok('búsqueda filtra a X77', ligFiltrado && ligFiltrado.nombre === 'X77',
   ligFiltrado && ligFiltrado.nombre);
ok('panel siguió al filtro', elems.get('campElegida').innerHTML.includes('x77_enfocada.dlg'),
   elems.get('campElegida').innerHTML.slice(0, 120));
entorno._csvClicks = 0;
elems.get('campCSV').onclick();
ok('CSV baja un archivo', entorno._csvClicks === 1 &&
   String(entorno._csvDownload).toLowerCase().includes('x77'), entorno._csvDownload);
camp.datos.ligandos = camp.datos.ligandos.filter((l) => l.condicion !== 'nula');
camp.actual = 0; campPintar();
ok('sin control: energía oculta', !elems.get('campElegida').innerHTML.includes('ΔG elegido'),
   elems.get('campElegida').innerHTML.slice(0, 100));
ok('sin control: aviso C9.4', elems.get('campElegida').innerHTML.includes('C9.4'),
   elems.get('campElegida').innerHTML.slice(0, 100));
await campPintarMapa(camp.datos.ligandos[0]);
{
  const mapa = elems.get('campMapa').innerHTML;
  ok('mapa pintado o aviso honesto', mapa.includes('no toca') || mapa.includes('residuo'), mapa.slice(0, 80));
}

// ── el JSON al que le falta un campo: el hueco se nombra, no tira la vista abajo ──
// Este es el caso real que dejaba los dos paneles vacíos. El `campana.json` que sale
// de `scripts/ranking_a_campana.py` escribe `mejor_dg` por cluster pero NO `media_dg`,
// y tampoco trae `n_pesados`. El panel hacía `c.media_dg.toFixed(2)` y lanzaba
// TypeError: el `catch` de campPintar escribía el motivo y los dos paneles quedaban
// sin dibujar. Lo que falta es un dato; lo que estaba mal es que el panel se cayera
// entero en vez de decir cuál. Las dos cosas tienen que verse acá.
await campCargarJSON('datos-campana/campana-dev.json');
const sinMedia = JSON.parse(JSON.stringify(camp.datos));
for (const l of sinMedia.ligandos) for (const c of l.clusters) delete c.media_dg;
for (const l of sinMedia.ligandos) delete l.n_pesados;
camp.datos = sinMedia; camp.actual = 0;
campPintar();
{
  const cl = String(elems.get('campClusters').innerHTML || '');
  const ta = String(elems.get('campTamano').innerHTML || '');
  const el = String(elems.get('campElegida').innerHTML || '');
  ok('sin media_dg: el panel de clusters igual se dibuja',
     cl.includes('<table') && /cluster/i.test(cl), cl.slice(0, 140));
  ok('sin media_dg: nombra el campo que falta',
     /media_dg/.test(cl), cl.slice(0, 220));
  ok('sin media_dg: NO inventa un número en su lugar',
     !/ΔG medio<\/th>[\s\S]*?<td>0\.00<\/td>/.test(cl) && !/NaN/.test(cl), cl.slice(0, 220));
  ok('sin media_dg: los ΔG que sí están se muestran',
     /-?\d+\.\d\d/.test(cl), cl.slice(0, 140));
  ok('sin n_pesados: el panel de tamaño dice qué falta, no queda vacío',
     /pesados/i.test(ta) && !/^\s*<h4[^>]*>[^<]*<\/h4>\s*$/.test(ta), ta.slice(0, 220));
  ok('los otros paneles se dibujan igual (compuerta: un hueco no tira la vista abajo)',
     el.includes('ΔG elegido') || el.includes('C9.4'), el.slice(0, 140));
}

// ── el panel de clusters nombra lo que no puede mostrar, a la vista ──
// No hay segunda fuente para la lista de corridas por cluster. La decisión fue nombrar
// lo ausente y señalar dónde sí existe, no dejar el panel vacío ni estimarlo.
{
  await campCargarJSON('datos-campana/campana-dev.json');
  const d = JSON.parse(JSON.stringify(camp.datos));
  for (const l of d.ligandos) for (const c of l.clusters) delete c.runs;
  camp.datos = d; camp.actual = 0; campPintar();
  const cl = String(elems.get('campClusters').innerHTML || '');
  ok('sin lista de corridas: lo dice a la vista, no sólo en un title',
     /no está en este archivo/.test(cl), cl.slice(-320));
  ok('sin lista de corridas: dice que no hay segunda fuente y dónde sí está',
     /ranking\.csv/.test(cl) && /RMSD TABLE/.test(cl) && cl.includes(d.ligandos[0].archivo),
     cl.slice(-320));
}


// ─────────────────────────────────────────────────────────────────────────────
// La campaña partida por blanco: una tajada que no baja NO achica el denominador.
//
// Es la compuerta 5 en el caso que más fácil la rompe: si el horizonte dijera «N de
// lo que llegó», una campaña a la que le faltó media tajada se leería como completa.
// Y es la compuerta 8 encima: la tajada que baja tiene que SER la que el índice
// declara, no solamente existir.
// ─────────────────────────────────────────────────────────────────────────────
{
  const enc = new TextEncoder();
  const sha = async (buf) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))]
    .map((b) => b.toString(16).padStart(2, '0')).join('');

  const corrida = (n, rec, cond, dg) => ({
    nombre: n, receptor: rec, condicion: cond, archivo: `${n}_${cond}.dlg`,
    n_poses: 50, n_pesados: 20,
    clusters: [{ rank: 1, n: 30, mejor_dg: dg, media_dg: dg + 0.3 }],
    elegido: { rank: 1, n: 30, mejor_dg: dg }, caja: { centro: [1, 2, 3] },
  });
  const tajadaDe = (blanco, rec) => JSON.stringify({
    meta: { m_esperados: 1553, n_leidos: 2 },
    ligandos: [corrida('comp02', rec, 'enfocada', -8.5), corrida('comp02', rec, 'nula', -5.1)],
  });

  const buenaA = tajadaDe('7LBR', '7LBR_PLpro_cat_receptor');
  const buenaB = tajadaDe('7QCH', '7QCH_PLpro_cat_receptor');
  const buenaC = tajadaDe('6WX4', '6WX4_PLpro_cat_receptor');
  const indice = {
    formato: 'campana-particionada/1', meta: { m_esperados: 1553, fecha: 'hoy' },
    horizonte: { m_esperados: 1553, n_en_tajadas: 6 },
    blancos: [
      { blanco: '7LBR', archivo: 'tajada-7lbr.json', sha256: await sha(enc.encode(buenaA)) },
      // ésta no va a estar (404)
      { blanco: '7QCH', archivo: 'tajada-7qch.json', sha256: await sha(enc.encode(buenaB)) },
      // ésta va a estar, pero con otro contenido del que declara el índice
      { blanco: '6WX4', archivo: 'tajada-6wx4.json', sha256: 'f'.repeat(64) },
    ],
  };
  const servidor = {
    'datos-campana/indice.json': JSON.stringify(indice),
    'datos-campana/tajada-7lbr.json': buenaA,
    'datos-campana/tajada-6wx4.json': buenaC,
  };
  fetchImpl = async (url) => {
    const cuerpo = servidor[url];
    if (cuerpo === undefined) return { ok: false, status: 404 };
    return { ok: true, status: 200, json: async () => JSON.parse(cuerpo),
             arrayBuffer: async () => enc.encode(cuerpo).buffer };
  };

  await campCargarIndice('datos-campana/indice.json');

  ok('P5 · partido por blanco: sólo entran las corridas de las tajadas que se leyeron',
     camp.datos.ligandos.length === 2, camp.datos.ligandos.length);
  ok('P5 · el denominador NO se achica: sigue siendo el de la campaña entera',
     camp.datos.meta.m_esperados === 1553, camp.datos.meta.m_esperados);
  const hz = String(elems.get('campHorizonte').textContent || '');
  ok('P5 · el horizonte dice cuántas tajadas se leyeron de cuántas',
     /1 de 3 tajadas le/.test(hz), hz);
  ok('P5 · y sigue mostrando el M de la campaña al lado',
     hz.includes('1553'), hz);

  const avisoEl = creadoPorId('campTajadasFaltan');
  ok('P6 · cuando falta una tajada, la página inserta el aviso', !!avisoEl,
     creados.map((e) => e.id).join(', '));
  const aviso = String((avisoEl && avisoEl.textContent) || '');
  ok('P6 · las tajadas que no se leyeron se nombran, una por una',
     aviso.includes('7QCH') && aviso.includes('6WX4'), aviso.slice(0, 200));
  ok('P6 · y dice el motivo de cada una: la que no está y la que no da el hash',
     /HTTP 404/.test(aviso) && /sha256 no es el que declara/.test(aviso), aviso.slice(0, 300));
  ok('P6 · dice explícitamente que el denominador no se achicó por eso',
     /NO se achicó/.test(aviso), aviso.slice(0, 200));
  ok('P8 · la tajada con el contenido cambiado NO se usa',
     !camp.datos.ligandos.some((l) => /6WX4/i.test(l.receptor || '')),
     camp.datos.ligandos.map((l) => l.receptor).join(', '));
  ok('P8 · se verifica identidad y no existencia: la de 6WX4 bajó y se descartó igual',
     camp.tajadas.entradas.find((e) => e.blanco === '6WX4').estado !== 'leida',
     JSON.stringify(camp.tajadas.entradas.find((e) => e.blanco === '6WX4')));

  // y si NINGUNA tajada se puede leer, no se da por cargada una campaña vacía
  fetchImpl = async (url) => (url.endsWith('indice.json')
    ? { ok: true, json: async () => indice }
    : { ok: false, status: 404 });
  let tiro = null;
  try { await campCargarIndice('datos-campana/indice.json'); } catch (e) { tiro = e; }
  ok('P6 · si ninguna tajada se puede leer, falla en vez de mostrar una campaña vacía',
     tiro !== null && /ninguna tajada/.test(String(tiro.message)), String(tiro && tiro.message));

  fetchImpl = fetchStub;
}

console.log(fallos ? `LOGICA FALLA (${fallos})` : 'LOGICA OK');
process.exit(fallos ? 1 : 0);
