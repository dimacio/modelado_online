// C9.4 — Las reglas de pantalla del visor de campaña, probadas una por una.
//
// Uso: node c9-reglas-visor.mjs <ruta/beta/index.html>
//
// C9.4 no habla de números: habla de lo que la pantalla tiene prohibido mostrar. Eso se
// prueba con entradas mínimas hechas a mano, no con la campaña: lo que se verifica es la
// regla, no el dato. Las entradas de acá son SINTÉTICAS y no salen de ninguna corrida;
// ningún número suyo se publica en 09-visor-campana.md, sólo el veredicto de cada regla.
//
// El bloque del visor se saca del propio beta/index.html y se corre contra un DOM de
// juguete que guarda lo que cada panel escribió, para poder leerlo después.
import { readFileSync } from 'fs';

const RUTA_HTML = process.argv[2];
if (!RUTA_HTML) { console.error('uso: node c9-reglas-visor.mjs <beta/index.html>'); process.exit(2); }
const src = readFileSync(RUTA_HTML, 'utf8');
const ini = src.indexOf('// ───────────────────────────── campaña ─────────────────────────────');
const fin = src.indexOf('// ───────────────── portada', ini);
if (ini < 0 || fin < 0) { console.error('no encontré el bloque del visor de campaña'); process.exit(3); }

const stub = `
const _paneles = {};
const $ = (id) => (_paneles[id] = _paneles[id] || { id, innerHTML: '', textContent: '', disabled: false,
  classList: { toggle() {} }, addEventListener() {} });
const document = { createElement: () => ({ click() {}, set href(v) {}, get href() { return ''; } }) };
const URL = { createObjectURL: () => '', revokeObjectURL() {} };
`;
const extra = `
export function _correr(d) { campana = d; pintarCampana(); return _paneles; }
export { estadoControl, spearman, csvRankingCampana };
`;
const { _correr, spearman } = await import('data:text/javascript,'
  + encodeURIComponent(stub + src.slice(ini, fin) + extra));

// ── entradas sintéticas: lo mínimo para que cada regla tenga que decidir ──
const base = (extra) => ({
  esquema: 'chetool-campana/1', generado: 'sintetico', exportador: { script: 'sintetico' },
  origen: { carpeta: 'sintetico', archivos_vistos: 2, archivos_procesados: 2 },
  receptor: { archivo: 'r.pdbqt', atomos: 1 }, parametros: { rmstol: 1, frac_min: 0.1, tope_poses_contactos: 30 },
  fallas: [], corridas: [], ...extra,
});
const corrida = (o) => ({
  id: o.nombre, ligando: o.nombre, archivo: o.nombre + '.dlg', sha256: 'x'.repeat(64),
  control: o.control, n_poses: 10, nrun_declarado: 10, atomos_pesados: o.pesados ?? 20,
  caja: { centro: o.centro ?? [0, 0, 0], tam: [20, 20, 20], espaciado: 0.375 },
  receptor_declarado: 'r',
  clusters: [{ rank: 1, n: o.n ?? 5, frac: (o.n ?? 5) / 10, pasa_umbral: (o.n ?? 5) >= 1,
    dg_mejor: o.dg, dg_medio: o.dg, runs: [], rmsd_cristal_mejor: o.rmsd ?? null, rmsd_cristal_min: o.rmsd ?? null }],
  elegido: { rank: 1, n: o.n ?? 5, frac: (o.n ?? 5) / 10, dg_mejor: o.dg,
    sin_poblacion: (o.n ?? 5) / 10 < 0.1, distinto_del_rank1: false },
  contactos: o.residuos === undefined ? null : {
    n_poses: 1, receptor_usado: 'r.pdbqt', receptor_declarado: 'r', receptor_coincide: true,
    residuos: o.residuos, frac: o.residuos.map(() => 1), tipos: o.residuos.map(() => ({ 'hidrofóbica': 1 })),
  },
});

const pruebas = [];
const probar = (nombre, ok, detalle = '') => pruebas.push({ nombre, ok, detalle });

// R1 — sin control declarado, el ranking NO se dibuja
{
  const p = _correr(base({ corridas: [corrida({ nombre: 'a', control: null, dg: -8, residuos: ['TYR1 A'] }),
                                      corrida({ nombre: 'b', control: null, dg: -7, residuos: ['TYR1 A'] })] }));
  const h = p.campanaRanking.innerHTML;
  probar('R1 el ranking no se dibuja sin control declarado', h.includes('No se dibuja el ranking') && !h.includes('<table>'));
  probar('R1 el botón de descarga del ranking queda deshabilitado', p.campanaBajarRanking.disabled === true);
}

// R2 — una caja rotulada «nula» en la que las poses igual tocan la proteína es OTRO BOLSILLO
{
  const p = _correr(base({ corridas: [
    corrida({ nombre: 'real', control: 'ninguno', dg: -8, centro: [0, 0, 0], residuos: ['TYR1 A'] }),
    corrida({ nombre: 'nula', control: 'nula', dg: -6, centro: [30, 30, 30], residuos: ['LEU9 A', 'PHE4 A'] }),
  ] }));
  const h = p.campanaCajas.innerHTML;
  probar('R2 la caja «nula» que hace contactos se nombra «otro bolsillo»', h.includes('otro bolsillo'));
  probar('R2 nunca se la llama «ningún sitio»', !/ning[úu]n sitio/i.test(h));
  probar('R2 el centro de la caja del control queda a la vista', h.includes('30.00, 30.00, 30.00'));
}

// R2b — una caja «nula» SIN contactos no se nombra «otro bolsillo»
{
  const p = _correr(base({ corridas: [
    corrida({ nombre: 'real', control: 'ninguno', dg: -8, residuos: ['TYR1 A'] }),
    corrida({ nombre: 'nula', control: 'nula', dg: -6, residuos: [] }),
  ] }));
  probar('R2b sin contactos, la caja nula no se declara otro bolsillo', !p.campanaCajas.innerHTML.includes('otro bolsillo'));
}

// R3 — con el control declarado se dibuja, y al lado van la población y la correlación con el tamaño
{
  const cs = [];
  for (let i = 0; i < 10; i++) cs.push(corrida({ nombre: 'L' + i, control: 'ninguno', dg: -5 - i * 0.3, pesados: 10 + i * 2, n: 5 }));
  cs.push(corrida({ nombre: 'senuelo', control: 'senuelo', dg: -4, pesados: 20, n: 5 }));
  const p = _correr(base({ corridas: cs }));
  const h = p.campanaRanking.innerHTML;
  probar('R3 con control declarado, el ranking se dibuja', h.includes('<table>'));
  probar('R3 aparece la correlación ΔG × átomos pesados, con su n', /ρ de Spearman/.test(h) && /n = 11/.test(h));
  probar('R3 la población va al lado de cada ΔG', (h.match(/de 10 \(50 %\)/g) || []).length === 11);
  probar('R3 un cluster por debajo del umbral se marca', _correr(base({ corridas: [
    corrida({ nombre: 'flojo', control: 'ninguno', dg: -9, n: 0.5 }),
    corrida({ nombre: 'otro', control: 'senuelo', dg: -5, n: 5 }),
  ] })).campanaRanking.innerHTML.includes('no llega al umbral'));
}

// R4 — cuando ninguna corrida trae RMSD al cristal, se dice que no hay control positivo
{
  const p = _correr(base({ corridas: [corrida({ nombre: 'a', control: 'senuelo', dg: -8 }), corrida({ nombre: 'b', control: 'ninguno', dg: -7 })] }));
  probar('R4 sin RMSD al cristal se avisa que no hay control positivo de caja',
    p.campanaRanking.innerHTML.includes('no hay control positivo de caja'));
  const q = _correr(base({ corridas: [corrida({ nombre: 'a', control: 'redocking', dg: -8, rmsd: 1.2 }), corrida({ nombre: 'b', control: 'ninguno', dg: -7 })] }));
  probar('R4 con RMSD al cristal, la columna aparece y no se avisa de su falta',
    q.campanaRanking.innerHTML.includes('RMSD al cristal') && !q.campanaRanking.innerHTML.includes('no hay control positivo'));
}

// R5 — Spearman: contra un caso de rangos conocido a mano
{
  const r = spearman([1, 2, 3, 4, 5], [5, 4, 3, 2, 1]);
  probar('R5 Spearman de dos órdenes opuestos da -1', Math.abs(r + 1) < 1e-12, `ρ = ${r}`);
  const r2 = spearman([1, 2, 3, 4, 5], [1, 2, 3, 4, 5]);
  probar('R5 Spearman de dos órdenes iguales da 1', Math.abs(r2 - 1) < 1e-12, `ρ = ${r2}`);
  const r3 = spearman([1, 2, 2, 4], [1, 2, 2, 4]);   // con empates, por el rango promedio
  probar('R5 Spearman con empates sigue dando 1', Math.abs(r3 - 1) < 1e-12, `ρ = ${r3}`);
}

// R6 — el CSV del ranking lleva el archivo de origen y su SHA-256 (C9.3)
{
  const p = _correr(base({ corridas: [corrida({ nombre: 'a', control: 'senuelo', dg: -8 })] }));
  const h = p.campanaRanking.innerHTML;
  probar('R6 cada fila del ranking muestra su archivo de origen', h.includes('a.dlg'));
  probar('R6 el SHA-256 del archivo viaja en la fila', h.includes('x'.repeat(64)));
}

const mal = pruebas.filter((p) => !p.ok);
for (const p of pruebas) console.log(`${p.ok ? '  ok  ' : ' FALLA'} ${p.nombre}${p.detalle ? ' · ' + p.detalle : ''}`);
console.log(`\n${pruebas.length - mal.length}/${pruebas.length} reglas → ${mal.length ? 'RECHAZA' : 'ACEPTA'}`);
process.exit(mal.length ? 1 : 0);
