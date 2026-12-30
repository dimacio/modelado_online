// c9-logica.mjs — test FUNCIONAL del código real de la pestaña Campaña sin navegador.
// Extrae la sección Campaña de beta/index.html, la evalúa con stubs mínimos y
// verifica la compuerta C9.4 en los dos sentidos con el JSON dev del repo.
import fs from 'fs';
import { fileURLToPath } from 'node:url';

const html = fs.readFileSync(fileURLToPath(new URL('../../../beta/index.html', import.meta.url)), 'utf-8');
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
  const path = fileURLToPath(new URL('../../../beta/datos-campana/' + ruta, import.meta.url));
  if (!fs.existsSync(path)) return { ok: false };
  return { ok: true, text: async () => fs.readFileSync(path, 'utf-8'),
           json: async () => JSON.parse(fs.readFileSync(path, 'utf-8')) };
};
const entorno = { $, fetch: fetchStub, leerPDBQT, analizar,
  document: { createElement: () => ({ click() { entorno._csvClicks += 1; },
                                     set href(v) { entorno._csvHref = v; },
                                     set download(v) { entorno._csvDownload = v; } }) },
  URL: { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} },
  Blob: class {}, window: globalThis, _csvClicks: 0 };
globalThis.window = globalThis;

const fn = new Function('$', 'fetch', 'leerPDBQT', 'analizar', 'document', 'URL', 'Blob', 'window',
  bloque + '\n; return { camp, campPintar, campRho, campNulo, campPintarMapa, campValor, campAbrir, campCargarJSON };');
const api = fn(entorno.$, entorno.fetch, entorno.leerPDBQT, entorno.analizar,
               entorno.document, entorno.URL, entorno.Blob, entorno.window);
const { camp, campPintar, campRho, campPintarMapa } = api;

let fallos = 0;
const ok = (nombre, cond, detalle) => {
  console.log((cond ? 'OK    ' : 'FALLA ') + nombre + (cond ? '' : ' — ' + detalle));
  if (!cond) fallos += 1;
};

// la página pública NO auto-carga campañas (issue #5): campAbrir deja el mensaje
// y el botón; acá se carga el JSON dev a mano, como haría un usuario
await api.campAbrir();
ok('pestaña pública abre vacía (sin auto-carga)', elems.get('campEstado').textContent.includes('Sin campaña cargada'),
   elems.get('campEstado').textContent);
await api.campCargarJSON('datos-campana/campana-dev.json');
ok('JSON dev cargado (4 ligandos)', camp.datos.ligandos.length === 4, camp.datos.ligandos.length);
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
