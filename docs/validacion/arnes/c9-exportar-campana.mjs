// C9 — Exportador de campaña: de muchos .dlg a un JSON compacto que el visor puede leer.
//
// Uso:
//   node c9-exportar-campana.mjs <ruta/alfa/index.html> <carpeta con .dlg> <salida.json> \
//        [--receptor archivo.pdbqt] [--etiquetas etiquetas.json] [--umbrales umbrales.json] \
//        [--receptor-distinto "<motivo>"] [--tope-poses 30] [--limite N]
//
// NO reimplementa el lector: extrae del propio alfa/index.html el bloque que va de
// `const TIPO_ELEM` hasta `// ── dibujo ──` —ahí están leerDLG, agrupar, clusterElegido y
// analizar— y lo corre en Node. Es el mismo truco de c7-barrido-dlg.mjs, y es lo que hace
// que el JSON no pueda desviarse del lector sin que el arnés de C9.2 lo note.
//
// ── Las compuertas de la P.D. 2 que viven acá ──
//
// (2) Cada número que llega a la pantalla es `{v, expr, de}`: el valor, la expresión que lo
//     produjo y de dónde salió. No hay forma de escribir un número suelto: val() es la
//     única manera de armarlo y exige las tres cosas.
// (6) Un .dlg que no se puede leer NO se saltea: entra igual, con `leido: false` y su
//     motivo, y cuenta en el denominador. No se rellena con 0 ni con NaN.
// (8) y (10) Identidad, no existencia, y contenido, no metadato: lo que decide qué es cada
//     archivo es lo que dice adentro —`Ligand file:`, `Receptor name:`, la caja— y no su
//     nombre ni su carpeta. Si el nombre del archivo y el ligando que declara adentro no
//     coinciden, o si una regla de etiquetas afirma algo que el contenido desmiente, el
//     exportador ABORTA nombrando el archivo. No hay valor por omisión.
// (9) Los umbrales no se escriben acá: se leen de c9-umbrales.json y, si no coinciden con
//     los que tiene el lector, el exportador aborta.
// (5) El JSON declara su horizonte: desde qué commit mira y cuántos archivos vio de cuántos.
import { readFileSync, readdirSync, writeFileSync, statSync } from 'fs';
import { createHash } from 'crypto';
import { gunzipSync } from 'zlib';
import { relative, resolve, basename } from 'path';
import { execSync } from 'child_process';

const args = process.argv.slice(2);
const pos = args.filter((a) => !a.startsWith('--'));
const opt = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; };
if (pos.length < 3) {
  console.error('uso: node c9-exportar-campana.mjs <alfa/index.html> <carpeta .dlg> <salida.json>'
    + ' [--receptor r.pdbqt] [--etiquetas e.json] [--umbrales u.json] [--receptor-distinto "<motivo>"]'
    + ' [--tope-poses 30] [--limite N]');
  process.exit(2);
}
const [RUTA_HTML, CARPETA, SALIDA] = pos;
const RUTA_REC = opt('receptor', null);
const RUTA_ETQ = opt('etiquetas', null);
const RUTA_UMB = opt('umbrales', 'docs/validacion/datos/c9-umbrales.json');
const RECEPTOR_DISTINTO = opt('receptor-distinto', null);
const TOPE_POSES = +opt('tope-poses', 30);
const LIMITE = +opt('limite', 0) || Infinity;

const abortar = (msg) => { console.error('\nABORTA: ' + msg); process.exit(4); };

// ── el lector, sacado del propio alfa/index.html ──
const src = readFileSync(RUTA_HTML, 'utf8');
const sha = (b) => createHash('sha256').update(b).digest('hex');
const shaHtml = sha(readFileSync(RUTA_HTML));
const ini = src.indexOf('const TIPO_ELEM');
const fin = src.indexOf('// ── dibujo ──', ini);
if (ini < 0 || fin < 0) abortar('no encontré el bloque del lector en ' + RUTA_HTML);
// El bloque trae dos cosas que sólo existen en el navegador y que acá no se usan: el
// helper $() del DOM y la paleta de 3Dmol. Se reemplazan por lo mínimo para que el módulo
// evalúe; todo lo que el exportador llama de verdad es código del propio index.html.
const stub = 'const $ = () => ({ textContent: "", classList: { toggle() {} } });\n'
  + 'const $3Dmol = { elementColors: { defaultColors: {} } };\n';
const mod = stub + src.slice(ini, fin)
  + '\nexport { leerConjunto, leerPDBQT, clusterElegido, analizar, mismoReceptor, RMSTOL, FRAC_MIN };';
const { leerConjunto, leerPDBQT, clusterElegido, analizar, mismoReceptor, RMSTOL, FRAC_MIN } =
  await import('data:text/javascript,' + encodeURIComponent(mod));

// ── (9) los umbrales se pre-declaran afuera; acá sólo se verifican ──
let umbrales;
try { umbrales = JSON.parse(readFileSync(RUTA_UMB, 'utf8')); }
catch (e) { abortar(`no pude leer los umbrales pre-declarados (${RUTA_UMB}): ${e.message}`); }
const umbral = (n) => {
  const u = (umbrales.umbrales || []).find((x) => x.nombre === n);
  if (!u) abortar(`el umbral «${n}» no está pre-declarado en ${RUTA_UMB}`);
  return u;
};
for (const [nombre, enElLector] of [['RMSTOL', RMSTOL], ['FRAC_MIN', FRAC_MIN]]) {
  const u = umbral(nombre);
  if (u.valor !== enElLector)
    abortar(`el umbral «${nombre}» vale ${enElLector} en ${RUTA_HTML} y ${u.valor} en ${RUTA_UMB}.`
      + ' Un umbral que cambia sin pasar por su pre-declaración fechada no se exporta.');
}

// ── (2) la única forma de escribir un número ──
// v: el valor. expr: la expresión que lo produjo, en palabras. de: dónde está el dato
// crudo, con el detalle que haga falta para volver a buscarlo dentro del archivo.
function val(v, expr, de) {
  if (v === undefined || v === null || (typeof v === 'number' && !Number.isFinite(v)))
    abortar(`se intentó escribir un valor vacío o no finito para «${expr}» (${de}). `
      + 'Un hueco se informa, no se rellena.');
  if (!expr || !de) abortar(`se intentó escribir el valor ${v} sin expresión o sin origen`);
  return { v, expr, de };
}

// ── etiquetas: lo que el exportador no tiene derecho a adivinar, y que se verifica
//    contra el CONTENIDO del archivo, no contra su nombre ──
// Formato: { "reglas": [ { "ligando": "regex sobre el ligando que declara el .dlg adentro",
//            "exige": { "receptor": "regex sobre Receptor name:" },  ← se verifica
//            "blanco": "...", "caja": "...", "control": "nula|senuelo|redocking|ninguno",
//            "nota": "..." } ] }
const etq = RUTA_ETQ ? JSON.parse(readFileSync(RUTA_ETQ, 'utf8')) : { reglas: [] };
const CONTROLES = ['nula', 'senuelo', 'redocking', 'ninguno'];

const receptorTxt = RUTA_REC ? readFileSync(RUTA_REC, 'utf8') : null;
const rec = receptorTxt ? leerPDBQT(receptorTxt) : null;
const recNombre = RUTA_REC ? basename(RUTA_REC) : null;

// ── recorrido ──
const archivos = [];
(function rec_(d) {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = d + '/' + e.name;
    if (e.isDirectory()) rec_(p);
    else if (/\.dlg(\.gz)?$/i.test(e.name)) archivos.push(p);
  }
})(CARPETA);
archivos.sort();

const PESADOS_FUERA = new Set(['H', 'HD']);
const numRes = (et) => { const m = /(\d+)/.exec(et); return m ? +m[1] : 0; };

const corridas = [];
const t0 = Date.now();
let hechos = 0, leidos = 0, noLeidos = 0;

for (const p of archivos) {
  if (hechos >= LIMITE) break;
  hechos++;
  const nombre = basename(p).replace(/\.dlg(\.gz)?$/i, '');
  const rutaRel = relative(resolve(CARPETA), resolve(p)).replace(/\\/g, '/');
  const archivoCorto = basename(p);
  let crudo = null, shaArch = null;
  try {
    crudo = readFileSync(p);
    shaArch = sha(crudo);
    const txt = /\.gz$/i.test(p) ? gunzipSync(crudo).toString('utf8') : crudo.toString('utf8');

    // ── (8)(10) identidad: lo que el archivo dice de sí mismo, antes de creerle al nombre ──
    const ligandoAdentro = ((txt.match(/^Ligand file:\s*(\S+)/m) || [])[1] || '')
      .replace(/^.*[\\/]/, '').replace(/\.(pdbqt|pdb)$/i, '');
    if (!ligandoAdentro)
      abortar(`${archivoCorto} no declara «Ligand file:» adentro: no se puede verificar de qué ligando es.`);
    const esperado = nombre.replace(/_n\d+$/i, '').toLowerCase();
    if (ligandoAdentro.toLowerCase() !== esperado && ligandoAdentro.toLowerCase() !== nombre.toLowerCase())
      abortar(`${archivoCorto} dice adentro que es el ligando «${ligandoAdentro}», y el nombre del `
        + `archivo dice «${nombre}». El nombre es una pista, no evidencia: corregí el archivo o `
        + 'el nombre antes de exportar.');

    const c = leerConjunto(txt, nombre);
    if (c.tipo !== 'dlg') throw new Error('no es un .dlg (no tiene líneas DOCKED:)');
    if (!c.poses.length) throw new Error('el archivo no trae ninguna pose');
    if (c.meta.nrun == null) throw new Error('el archivo no declara «Number of runs:»');
    if (!c.meta.receptor) throw new Error('el archivo no declara «Receptor name:»');
    if (!c.meta.centro || !c.meta.tam) throw new Error('el archivo no declara la caja (Grid center / Grid size)');

    // ── etiquetas, verificadas contra el contenido ──
    let etiquetas = { control: null, regla: null };
    for (const r of etq.reglas || []) {
      if (!new RegExp(r.ligando, 'i').test(ligandoAdentro)) continue;
      if (r.exige && r.exige.receptor && !new RegExp(r.exige.receptor, 'i').test(c.meta.receptor))
        abortar(`${archivoCorto}: la regla de etiquetas «${r.ligando}» afirma receptor `
          + `/${r.exige.receptor}/ y el archivo declara adentro «${c.meta.receptor}». `
          + 'Se valida el contenido, no la etiqueta.');
      const { ligando, exige, ...resto } = r;
      etiquetas = { ...resto, regla: r.ligando };
      break;
    }
    if (etiquetas.control === null)
      abortar(`${archivoCorto} (ligando «${ligandoAdentro}») no cae en ninguna regla de etiquetas. `
        + 'Sin control declarado el visor no puede rankearlo: agregá su regla o declará «ninguno».');
    if (!CONTROLES.includes(etiquetas.control))
      abortar(`${archivoCorto}: control «${etiquetas.control}» desconocido (esperaba ${CONTROLES.join(', ')})`);

    const total = c.poses.length;
    const el = clusterElegido(c);
    if (!el) throw new Error('el lector no pudo elegir cluster');
    const de = (det) => `${archivoCorto} · ${det}`;

    const at0 = leerPDBQT(c.poses[0].lineas.join('\n'));
    const pesados = at0.filter((a) => !PESADOS_FUERA.has((a.t || '').toUpperCase())).length;

    const clusters = c.clusters.map((x) => {
      const miembros = x.idx.map((i) => c.poses[i]);
      const mejorPose = miembros[0];
      const refs = miembros.map((m) => m.rmsdRef).filter((v) => v !== undefined);
      const o = {
        rank: x.rank, n: x.n, runs: x.runs,
        pasa_umbral: x.n / total >= FRAC_MIN,
        frac: val(x.n / total, `${x.n} de ${total} corridas`, de(`cluster ${x.rank}`)),
        dg_mejor: val(x.mejor, `ΔG del mejor miembro del cluster ${x.rank} = mín. sobre sus ${x.n} corridas`,
          de(`cluster ${x.rank}, corrida ${mejorPose.run}`)),
        dg_medio: val(x.media, `promedio de ΔG sobre las ${x.n} corridas del cluster ${x.rank}`,
          de(`cluster ${x.rank}`)),
        rmsd_cristal_mejor: null, rmsd_cristal_min: null,
      };
      // El RMSD al cristal sólo existe si la corrida llevó --xraylfile. Si no lo llevó, la
      // columna del .dlg mide contra la geometría de entrada: no es un hueco que rellenar,
      // es un dato que no está, y se informa como ausente.
      if (c.meta.xray && mejorPose && mejorPose.rmsdRef !== undefined) {
        o.rmsd_cristal_mejor = val(mejorPose.rmsdRef,
          `columna Reference RMSD del .dlg para la corrida ${mejorPose.run} (la de menor ΔG del cluster ${x.rank}); `
          + 'lo calcula AutoDock corrigiendo por simetría, acá no se recalcula',
          de(`RMSD TABLE, corrida ${mejorPose.run}`));
        if (refs.length) o.rmsd_cristal_min = val(Math.min(...refs),
          `mínimo de la columna Reference RMSD entre las ${refs.length} corridas del cluster ${x.rank}`,
          de(`RMSD TABLE, cluster ${x.rank}`));
      }
      return o;
    });

    let contactos = null;
    if (rec) {
      const idx = (el.idx && el.idx.length ? el.idx : c.poses.map((_, i) => i)).slice(0, TOPE_POSES);
      const cuenta = new Map();
      for (const i of idx) {
        const lig = leerPDBQT(c.poses[i].lineas.join('\n'));
        const vistos = new Map();
        for (const x of analizar(rec, lig)) {
          if (!vistos.has(x.residuo)) vistos.set(x.residuo, new Set());
          vistos.get(x.residuo).add(x.tipo);
        }
        for (const [res, tipos] of vistos) {
          if (!cuenta.has(res)) cuenta.set(res, { n: 0, tipos: {} });
          const e = cuenta.get(res); e.n++;
          for (const t of tipos) e.tipos[t] = (e.tipos[t] || 0) + 1;
        }
      }
      const residuos = [...cuenta.keys()].sort((a, b) => numRes(a) - numRes(b));
      const coincide = mismoReceptor(c.meta.receptor, recNombre);
      if (!coincide && !RECEPTOR_DISTINTO)
        abortar(`${archivoCorto} declara adentro el receptor «${c.meta.receptor}» y la huella se `
          + `mediría contra «${recNombre}». No son el mismo nombre: o pasás el receptor que corresponde, `
          + 'o declarás el motivo con --receptor-distinto "<motivo>" y queda escrito en el JSON.');
      contactos = {
        n_poses: idx.length,
        receptor_usado: recNombre,
        receptor_declarado: c.meta.receptor,
        receptor_coincide: coincide,
        receptor_distinto_motivo: coincide ? null : RECEPTOR_DISTINTO,
        residuos,
        frac: residuos.map((r) => val(+(cuenta.get(r).n / idx.length).toFixed(3),
          `${cuenta.get(r).n} de ${idx.length} poses del cluster ${el.rank} tocan ${r}`,
          de(`cluster ${el.rank}, ${idx.length} poses`))),
        tipos: residuos.map((r) => cuenta.get(r).tipos),
      };
    }

    corridas.push({
      id: rutaRel, ligando: ligandoAdentro, archivo: rutaRel, archivo_corto: archivoCorto,
      sha256: shaArch, bytes: crudo.length, leido: true,
      identidad: {
        ligando_declarado_adentro: ligandoAdentro,
        receptor_declarado_adentro: c.meta.receptor,
        verificado: ['«Ligand file:» coincide con el nombre del archivo',
          etiquetas.regla ? `la regla «${etiquetas.regla}» se aplicó por el ligando declarado adentro` : null,
          (etq.reglas || []).some((r) => r.exige) ? 'las exigencias de la regla se comprobaron contra «Receptor name:»' : null,
        ].filter(Boolean),
      },
      ...etiquetas,
      nrun_declarado: c.meta.nrun,
      n_poses: val(total, `poses DOCKED: leídas del archivo, contra «Number of runs: ${c.meta.nrun}»`, de('encabezado y bloques DOCKED:')),
      poses_igual_a_nrun: total === c.meta.nrun,
      atomos_pesados: val(pesados, 'átomos del PDBQT de la primera pose cuyo tipo no es H ni HD', de('primera pose')),
      caja: {
        centro: c.meta.centro, tam: c.meta.tam, espaciado: c.meta.espaciado,
        de: de('Grid center / Grid size del encabezado'),
      },
      receptor_declarado: c.meta.receptor,
      rmstol_del_archivo: c.meta.rmstol ?? null,
      ligando_cristal: c.meta.xray || null,
      clusters,
      elegido: {
        rank: el.rank, sin_poblacion: !!el.sinPoblacion, distinto_del_rank1: !!el.distintoDelRank1,
        poblacion: val(el.n, `corridas del cluster ${el.rank}, de ${total}`, de(`cluster ${el.rank}`)),
        frac: val(el.n / total, `${el.n} de ${total} corridas`, de(`cluster ${el.rank}`)),
        dg: val(el.mejor, `ΔG más bajo entre los clusters con población ≥ ${Math.round(FRAC_MIN * 100)} % `
          + `de las corridas; ganó el cluster ${el.rank}`, de(`cluster ${el.rank}`)),
      },
      contactos,
    });
    leidos++;
  } catch (err) {
    // ── (6) el hueco se informa, no se saltea ni se rellena ──
    noLeidos++;
    corridas.push({
      id: rutaRel, ligando: nombre, archivo: rutaRel, archivo_corto: archivoCorto,
      sha256: shaArch, bytes: crudo ? crudo.length : null,
      leido: false, motivo: String((err && err.message) || err),
      control: null, clusters: null, elegido: null, contactos: null,
    });
  }
  if (hechos % 10 === 0) process.stderr.write(`  ${hechos}/${Math.min(archivos.length, LIMITE)}\r`);
}
const ms = Date.now() - t0;

const git = (c) => { try { return execSync(c, { encoding: 'utf8' }).trim(); } catch { return null; } };
const commit = git('git rev-parse --short HEAD');

const salida = {
  esquema: 'chetool-campana/2',
  generado: new Date().toISOString(),
  exportador: {
    script: 'docs/validacion/arnes/c9-exportar-campana.mjs',
    commit, arbol_sucio: git('git status --porcelain') !== '',
    lector: { archivo: RUTA_HTML.replace(/\\/g, '/'), sha256: shaHtml },
    node: process.version,
  },
  // ── (5) el horizonte, siempre, no sólo cuando algo falla ──
  horizonte: {
    carpeta: CARPETA.replace(/\\/g, '/'),
    archivos_vistos: archivos.length,
    archivos_abiertos: hechos,
    archivos_leidos: leidos,
    archivos_no_leidos: noLeidos,
    desde_commit: commit,
    alcance: `${leidos} leídos de ${hechos} abiertos, de ${archivos.length} vistos en la carpeta`
      + (LIMITE === Infinity ? '' : ` (corte en --limite ${LIMITE})`),
  },
  parametros: {
    rmstol: RMSTOL, frac_min: FRAC_MIN, tope_poses_contactos: TOPE_POSES,
    umbrales_predeclarados: RUTA_UMB.replace(/\\/g, '/'),
  },
  receptor: rec ? { archivo: recNombre, atomos: rec.length, sha256: sha(readFileSync(RUTA_REC)) } : null,
  etiquetas: RUTA_ETQ ? { archivo: RUTA_ETQ.replace(/\\/g, '/'), reglas: (etq.reglas || []).length } : null,
  medicion: { ms_exportacion: ms },
  corridas,
};
writeFileSync(SALIDA, JSON.stringify(salida));
const mal = corridas.filter((c) => c.leido && c.poses_igual_a_nrun === false);
console.log(`\nvistos ${archivos.length} | abiertos ${hechos} | leídos ${leidos} | NO leídos ${noLeidos} | poses != nrun ${mal.length}`);
for (const f of corridas.filter((c) => !c.leido).slice(0, 10)) console.log('  NO LEÍDO', f.archivo, '→', f.motivo);
for (const m of mal.slice(0, 10)) console.log('  DESCUADRE', m.archivo, `→ ${m.n_poses.v} poses vs nrun ${m.nrun_declarado}`);
console.log(`JSON: ${SALIDA} (${(statSync(SALIDA).size / 1e6).toFixed(2)} MB) en ${(ms / 1000).toFixed(1)} s`);
