// C9.4 y compuertas 2, 5 y 6 — Las reglas de pantalla del visor, probadas una por una.
//
// Uso: node c9-reglas-visor.mjs <ruta/alfa/index.html>
//
// C9.4 no habla de números: habla de lo que la pantalla tiene prohibido mostrar. Eso se
// prueba con entradas mínimas hechas a mano, no con la campaña: lo que se verifica es la
// regla, no el dato. Las entradas de acá son SINTÉTICAS y no salen de ninguna corrida;
// ningún número suyo se publica en 09-visor-campana.md, sólo el veredicto de cada regla.
//
// ── ATENCION (2026-12-30): este arnes ya no corre contra la pagina publicada ──
// Sus 33 reglas se escribieron contra el bloque de campania de `claude/visor-campana`.
// La fusion de los dos linajes reemplazo ese bloque por el del otro linaje, con otro
// modelo de datos, asi que acá no hay sujeto que probar: sale con codigo 3 ("no encontre
// el bloque"), que no es lo mismo que rojo. No se borra, porque es el registro de esas 33
// reglas y sigue sirviendo contra la pagina de su linaje:
//     node c9-reglas-visor.mjs <ruta a un index.html de claude/visor-campana>
// Quien verifica G2, G5 y G6 sobre la pagina que SI se publica es `c9-logica.mjs`.
//
// El bloque del visor se saca del propio alfa/index.html y se corre contra un DOM de
// juguete que guarda lo que cada panel escribió, para poder leerlo después.
import { readFileSync } from 'fs';

const RUTA_HTML = process.argv[2];
if (!RUTA_HTML) { console.error('uso: node c9-reglas-visor.mjs <alfa/index.html>'); process.exit(2); }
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
export { estadoControl, spearman, csvRankingCampana, ValorSinRespaldo };
`;
const { _correr, spearman, csvRankingCampana } = await import('data:text/javascript,'
  + encodeURIComponent(stub + src.slice(ini, fin) + extra));

// ── entradas sintéticas: lo mínimo para que cada regla tenga que decidir ──
const v = (x, expr, de) => ({ v: x, expr: expr || 'expresión sintética', de: de || 'archivo sintético' });
const base = (extra) => ({
  esquema: 'chetool-campana/2', generado: 'sintetico',
  exportador: { script: 'sintetico', commit: 'abc1234', arbol_sucio: false },
  horizonte: { carpeta: 'sintetico', archivos_vistos: 2, archivos_abiertos: 2, archivos_leidos: 2,
    archivos_no_leidos: 0, desde_commit: 'abc1234', alcance: '2 leídos de 2 abiertos, de 2 vistos en la carpeta' },
  receptor: { archivo: 'r.pdbqt', atomos: 1 },
  parametros: { rmstol: 1, frac_min: 0.1, tope_poses_contactos: 30, umbrales_predeclarados: 'u.json' },
  corridas: [], ...extra,
});
const corrida = (o) => ({
  id: o.nombre, ligando: o.nombre, archivo: o.nombre + '.dlg', archivo_corto: o.nombre + '.dlg',
  sha256: 'x'.repeat(64), leido: true,
  identidad: { ligando_declarado_adentro: o.nombre, receptor_declarado_adentro: 'r', verificado: ['sintético'] },
  control: o.control, nrun_declarado: 10,
  n_poses: v(10, '10 poses', o.nombre + '.dlg'),
  atomos_pesados: v(o.pesados ?? 20, 'átomos pesados', o.nombre + '.dlg'),
  caja: { centro: o.centro ?? [0, 0, 0], tam: [20, 20, 20], espaciado: 0.375, de: 'encabezado' },
  receptor_declarado: 'r',
  clusters: [{ rank: 1, n: o.n ?? 5, runs: [], pasa_umbral: (o.n ?? 5) / 10 >= 0.1,
    frac: v((o.n ?? 5) / 10, 'fracción', o.nombre + '.dlg'),
    dg_mejor: v(o.dg, 'ΔG mejor', o.nombre + '.dlg'), dg_medio: v(o.dg, 'ΔG medio', o.nombre + '.dlg'),
    rmsd_cristal_mejor: o.rmsd === undefined ? null : v(o.rmsd, 'Reference RMSD', o.nombre + '.dlg'),
    rmsd_cristal_min: o.rmsd === undefined ? null : v(o.rmsd, 'mínimo', o.nombre + '.dlg') }],
  elegido: { rank: 1, sin_poblacion: (o.n ?? 5) / 10 < 0.1, distinto_del_rank1: false,
    poblacion: v(o.n ?? 5, 'corridas del cluster 1', o.nombre + '.dlg'),
    frac: v((o.n ?? 5) / 10, `${o.n ?? 5} de 10 corridas`, o.nombre + '.dlg'),
    dg: v(o.dg, 'ΔG del cluster elegido', o.nombre + '.dlg') },
  contactos: o.residuos === undefined ? null : {
    n_poses: 1, receptor_usado: 'r.pdbqt', receptor_declarado: 'r', receptor_coincide: true,
    receptor_distinto_motivo: null,
    residuos: o.residuos, frac: o.residuos.map((r) => v(1, `1 de 1 poses tocan ${r}`, o.nombre + '.dlg')),
    tipos: o.residuos.map(() => ({ 'hidrofóbica': 1 })),
  },
});
const noLeida = (nombre, motivo) => ({
  id: nombre, ligando: nombre, archivo: nombre + '.dlg', archivo_corto: nombre + '.dlg',
  sha256: 'y'.repeat(64), leido: false, motivo, control: null, clusters: null, elegido: null, contactos: null,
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
  probar('R3 la población va al lado de cada ΔG', (h.match(/de <span class="valor"[^>]*>10<\/span>/g) || []).length === 11);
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

// R6 — cada fila lleva su archivo de origen y su SHA-256 (C9.3)
{
  const p = _correr(base({ corridas: [corrida({ nombre: 'a', control: 'senuelo', dg: -8 })] }));
  const h = p.campanaRanking.innerHTML;
  probar('R6 cada fila del ranking muestra su archivo de origen', h.includes('a.dlg'));
  probar('R6 el SHA-256 del archivo viaja en la fila', h.includes('x'.repeat(64)));
}

// ── P.D. 2, punto 2 — ningún número se dibuja sin su expresión y su origen ──
{
  const conHueco = base({ corridas: [corrida({ nombre: 'a', control: 'senuelo', dg: -8 }), corrida({ nombre: 'b', control: 'ninguno', dg: -7 })] });
  conHueco.corridas[0].elegido.dg = { v: -8 };                 // número sin expresión ni origen
  const p = _correr(conHueco);
  const h = p.campanaRanking.innerHTML;
  probar('P2 un valor sin expresión impide que el panel se dibuje', h.includes('Este panel no se dibuja'));
  probar('P2 el panel dice qué falta y no muestra la tabla', h.includes('sin expresión') && !h.includes('<table>'));

  const sinOrigen = base({ corridas: [corrida({ nombre: 'a', control: 'senuelo', dg: -8 }), corrida({ nombre: 'b', control: 'ninguno', dg: -7 })] });
  sinOrigen.corridas[0].elegido.dg = { v: -8, expr: 'algo' };  // le falta el origen
  probar('P2 un valor sin origen tampoco se dibuja',
    _correr(sinOrigen).campanaRanking.innerHTML.includes('sin origen'));

  const crudo = base({ corridas: [corrida({ nombre: 'a', control: 'senuelo', dg: -8 }), corrida({ nombre: 'b', control: 'ninguno', dg: -7 })] });
  crudo.corridas[0].atomos_pesados = 20;                        // número pelado
  probar('P2 un número pelado se rechaza nombrándolo',
    _correr(crudo).campanaRanking.innerHTML.includes('número suelto'));

  const huella = base({ corridas: [corrida({ nombre: 'a', control: 'senuelo', dg: -8, residuos: ['TYR1 A'] })] });
  huella.corridas[0].contactos.frac[0] = { v: 1 };
  probar('P2 la huella tampoco se dibuja con un contacto sin expresión',
    _correr(huella).campanaMapa.innerHTML.includes('no se dibuja'));

  const bien = _correr(base({ corridas: [corrida({ nombre: 'a', control: 'senuelo', dg: -8, residuos: ['TYR1 A'] }), corrida({ nombre: 'b', control: 'ninguno', dg: -7, residuos: ['TYR1 A'] })] }));
  probar('P2 con todas las expresiones presentes, los dos paneles se dibujan',
    bien.campanaRanking.innerHTML.includes('<table>') && bien.campanaMapa.innerHTML.includes('<table>'));
  probar('P2 cada número dibujado lleva su expresión al alcance del mouse',
    (bien.campanaRanking.innerHTML.match(/class="valor" title=/g) || []).length >= 8);
}

// ── P.D. 2, punto 5 — el horizonte está siempre, no sólo cuando algo falla ──
{
  const p = _correr(base({ corridas: [corrida({ nombre: 'a', control: 'senuelo', dg: -8 }), corrida({ nombre: 'b', control: 'ninguno', dg: -7 })] }));
  probar('P5 con 0 fallas, la procedencia igual dice N de M',
    /2 de 2 archivos leídos/.test(p.campanaProcedencia.innerHTML));
  probar('P5 el ranking también declara su alcance',
    /de 2 archivos vistos y 2 leídos/.test(p.campanaRanking.innerHTML));
}

// ── P.D. 2, punto 6 — el hueco se informa; no se saltea ni se rellena ──
{
  const d = base({ corridas: [
    corrida({ nombre: 'a', control: 'senuelo', dg: -8, residuos: ['TYR1 A'] }),
    corrida({ nombre: 'b', control: 'ninguno', dg: -7, residuos: ['TYR1 A'] }),
    noLeida('roto', 'el archivo no declara «Number of runs:»'),
  ] });
  d.horizonte = { ...d.horizonte, archivos_vistos: 3, archivos_abiertos: 3, archivos_leidos: 2,
    archivos_no_leidos: 1, alcance: '2 leídos de 3 abiertos, de 3 vistos en la carpeta' };
  const p = _correr(d);
  const h = p.campanaRanking.innerHTML;
  probar('P6 el archivo no leído aparece en la tabla, marcado', h.includes('NO LEÍDO') && h.includes('roto.dlg'));
  probar('P6 se dice por qué no se leyó', h.includes('Number of runs'));
  probar('P6 no se le inventa ningún valor', h.includes('no se le asigna ningún valor'));
  probar('P6 cuenta en el denominador del alcance', h.includes('de 3 archivos vistos'));
  probar('P6 la procedencia lo nombra uno por uno', p.campanaProcedencia.innerHTML.includes('roto.dlg'));
  const csv = csvRankingCampana();
  probar('P6 el CSV también lo lleva, sin valores', csv.includes('NO LEÍDO') && csv.includes('roto.dlg'));
  probar('P6 el CSV no le pone 0 ni NaN', !/roto\.dlg/.test(csv.split('\n').find((l) => l.includes('NaN')) || ''));
}

const mal = pruebas.filter((p) => !p.ok);
for (const p of pruebas) console.log(`${p.ok ? '  ok  ' : ' FALLA'} ${p.nombre}${p.detalle ? ' · ' + p.detalle : ''}`);
console.log(`\n${pruebas.length - mal.length}/${pruebas.length} reglas → ${mal.length ? 'RECHAZA' : 'ACEPTA'}`);
process.exit(mal.length ? 1 : 0);
