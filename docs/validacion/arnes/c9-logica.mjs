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
const stubCreado = () => {
  const el = stubEl();
  el.click = () => { entorno._csvClicks += 1; };
  Object.defineProperty(el, 'href', { set(v) { entorno._csvHref = v; }, configurable: true });
  Object.defineProperty(el, 'download', { set(v) { entorno._csvDownload = v; }, configurable: true });
  return el;
};
const entorno = { $, fetch: fetchStub, leerPDBQT, analizar,
  document: { createElement: stubCreado },
  URL: { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} },
  Blob: class {}, window: globalThis, _csvClicks: 0 };
globalThis.window = globalThis;

const fn = new Function('$', 'fetch', 'leerPDBQT', 'analizar', 'document', 'URL', 'Blob', 'window',
  bloque + '\n; return { camp, campPintar, campRho, campNulo, campPintarMapa, campValor, campAbrir, campCargarJSON, campAvisoFixture };');
const api = fn(entorno.$, entorno.fetch, entorno.leerPDBQT, entorno.analizar,
               entorno.document, entorno.URL, entorno.Blob, entorno.window);
const { camp, campPintar, campRho, campPintarMapa, campAbrir, campCargarJSON, campAvisoFixture } = api;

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
ok('horizonte N de M', elems.get('campHorizonte').textContent.includes(`${m.n_leidos} de ${m.m_esperados}`),
   elems.get('campHorizonte').textContent);
camp.actual = 0; campPintar();
ok('con control: energía visible', elems.get('campElegida').innerHTML.includes('ΔG elegido'),
   elems.get('campElegida').innerHTML.slice(0, 90));
ok('con control: control visible', elems.get('campControl').innerHTML.includes('control:'),
   elems.get('campControl').innerHTML.slice(0, 90));
// C9.3/P.D. 2: todo número lleva su expresión y su archivo de origen
const htmlElegida = elems.get('campElegida').innerHTML;
ok('números con origen (title con archivo)', htmlElegida.includes('title="') &&
   htmlElegida.includes(camp.datos.ligandos[0].archivo), htmlElegida.slice(0, 140));
ok('expresión a la vista', htmlElegida.includes('min(dG) entre clusters'),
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
campPintarMapa(camp.datos.ligandos[0]).then(() => {
  const mapa = elems.get('campMapa').innerHTML;
  ok('mapa pintado o aviso honesto', mapa.includes('no toca') || mapa.includes('residuo'), mapa.slice(0, 80));
  console.log(fallos ? 'LOGICA FALLA' : 'LOGICA OK');
  process.exit(fallos ? 1 : 0);
});
