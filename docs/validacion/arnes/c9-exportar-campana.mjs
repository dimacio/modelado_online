// C9 — Exportador de campaña: de muchos .dlg a un JSON compacto que el visor puede leer.
//
// Uso:
//   node c9-exportar-campana.mjs <ruta/alfa/index.html> <carpeta con .dlg> <salida.json> \
//        [--receptor archivo.pdbqt] [--etiquetas etiquetas.json] [--tope-poses 30] [--limite N]
//
// NO reimplementa el lector: extrae del propio alfa/index.html el bloque que va de
// `const TIPO_ELEM` hasta `// ── dibujo ──` —ahí están leerDLG, agrupar, clusterElegido y
// analizar— y lo corre en Node. Es el mismo truco de c7-barrido-dlg.mjs, y es lo que hace
// que el JSON no pueda desviarse del lector sin que el arnés de C9.2 lo note.
//
// Cada fila del JSON guarda la ruta y el SHA-256 de su .dlg: es la trazabilidad que pide
// C9.3. El JSON NO lleva coordenadas de poses; para ver la pose se abre el .dlg en el
// lector crudo de la pestaña Complejo.
//
// Las etiquetas (blanco, caja, cargas y, sobre todo, el papel de control) NO se adivinan:
// salen del archivo que se pase con --etiquetas. Sin ese archivo, `control` queda en null
// y el visor está obligado a rotular el panel como «sin control».
import { readFileSync, readdirSync, writeFileSync, statSync } from 'fs';
import { createHash } from 'crypto';
import { gunzipSync } from 'zlib';
import { relative, resolve, basename } from 'path';
import { execSync } from 'child_process';

const args = process.argv.slice(2);
const pos = args.filter((a) => !a.startsWith('--'));
const opt = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; };
if (pos.length < 3) {
  console.error('uso: node c9-exportar-campana.mjs <alfa/index.html> <carpeta .dlg> <salida.json> [--receptor r.pdbqt] [--etiquetas e.json] [--tope-poses 30] [--limite N]');
  process.exit(2);
}
const [RUTA_HTML, CARPETA, SALIDA] = pos;
const RUTA_REC = opt('receptor', null);
const RUTA_ETQ = opt('etiquetas', null);
const TOPE_POSES = +opt('tope-poses', 30);     // el mismo techo que usa el mapa de C8
const LIMITE = +opt('limite', 0) || Infinity;

// ── el lector, sacado del propio alfa/index.html ──
const src = readFileSync(RUTA_HTML, 'utf8');
const sha = (b) => createHash('sha256').update(b).digest('hex');
const shaHtml = sha(readFileSync(RUTA_HTML));
const ini = src.indexOf('const TIPO_ELEM');
const fin = src.indexOf('// ── dibujo ──', ini);
if (ini < 0 || fin < 0) { console.error('no encontré el bloque del lector en ' + RUTA_HTML); process.exit(3); }
// El bloque trae dos cosas que sólo existen en el navegador y que acá no se usan: el
// helper $() del DOM y la paleta de 3Dmol. Se reemplazan por lo mínimo para que el módulo
// evalúe; todo lo que el exportador llama de verdad es código del propio index.html.
const stub = 'const $ = () => ({ textContent: "", classList: { toggle() {} } });\n'
  + 'const $3Dmol = { elementColors: { defaultColors: {} } };\n';
const mod = stub + src.slice(ini, fin)
  + '\nexport { leerConjunto, leerPDBQT, clusterElegido, analizar, mismoReceptor, RMSTOL, FRAC_MIN };';
const { leerConjunto, leerPDBQT, clusterElegido, analizar, mismoReceptor, RMSTOL, FRAC_MIN } =
  await import('data:text/javascript,' + encodeURIComponent(mod));

// ── etiquetas: lo que el exportador no tiene derecho a adivinar ──
// Formato: { "reglas": [ { "patron": "regex sobre la ruta", "blanco": "...", "caja": "...",
//            "cargas": "...", "control": "nula|senuelo|redocking|null", "nota": "..." } ] }
const etq = RUTA_ETQ ? JSON.parse(readFileSync(RUTA_ETQ, 'utf8')) : { reglas: [] };
function etiquetar(rutaRel) {
  for (const r of etq.reglas || []) if (new RegExp(r.patron, 'i').test(rutaRel)) {
    const { patron, ...resto } = r; return resto;
  }
  return {};
}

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

const corridas = [], fallas = [];
const t0 = Date.now();
let hechos = 0;
for (const p of archivos) {
  if (hechos >= LIMITE) break;
  hechos++;
  const nombre = basename(p).replace(/\.dlg(\.gz)?$/i, '');
  const rutaRel = relative(resolve(CARPETA), resolve(p)).replace(/\\/g, '/');
  try {
    const crudo = readFileSync(p);
    const txt = /\.gz$/i.test(p) ? gunzipSync(crudo).toString('utf8') : crudo.toString('utf8');
    const c = leerConjunto(txt, nombre);
    if (c.tipo !== 'dlg') throw new Error('no es un .dlg (no tiene líneas DOCKED:)');
    const total = c.poses.length;
    const el = clusterElegido(c);

    // átomos pesados del ligando, contados sobre la primera pose
    const at0 = leerPDBQT(c.poses[0].lineas.join('\n'));
    const pesados = at0.filter((a) => !PESADOS_FUERA.has((a.t || '').toUpperCase())).length;

    // por cluster: el RMSD al cristal de la pose de MENOR ΔG y el mínimo del cluster
    // (son dos preguntas distintas; ver la nota de 07-dlg-clusters.md)
    const clusters = c.clusters.map((x) => {
      const miembros = x.idx.map((i) => c.poses[i]);
      const refs = miembros.map((m) => m.rmsdRef).filter((v) => v !== undefined);
      return {
        rank: x.rank, n: x.n, frac: x.n / total,
        pasa_umbral: x.n / total >= FRAC_MIN,
        dg_mejor: x.mejor, dg_medio: x.media,
        runs: x.runs,
        rmsd_cristal_mejor: c.meta.xray && miembros[0] && miembros[0].rmsdRef !== undefined ? miembros[0].rmsdRef : null,
        rmsd_cristal_min: c.meta.xray && refs.length ? Math.min(...refs) : null,
      };
    });

    // huella de contactos del cluster elegido, con el mismo techo de poses que el mapa de C8
    let contactos = null;
    if (rec) {
      const idx = (el && el.idx && el.idx.length ? el.idx : c.poses.map((_, i) => i)).slice(0, TOPE_POSES);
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
      contactos = {
        n_poses: idx.length,
        receptor_usado: recNombre,
        receptor_declarado: c.meta.receptor || null,
        receptor_coincide: c.meta.receptor ? mismoReceptor(c.meta.receptor, recNombre) : null,
        residuos,
        frac: residuos.map((r) => +(cuenta.get(r).n / idx.length).toFixed(3)),
        tipos: residuos.map((r) => cuenta.get(r).tipos),
      };
    }

    corridas.push({
      id: rutaRel, ligando: nombre,
      archivo: rutaRel, sha256: sha(crudo), bytes: crudo.length,
      ...etiquetar(rutaRel),
      nrun_declarado: c.meta.nrun ?? null,
      n_poses: total,
      poses_igual_a_nrun: c.meta.nrun != null ? total === c.meta.nrun : null,
      atomos_pesados: pesados,
      caja: { centro: c.meta.centro, tam: c.meta.tam, espaciado: c.meta.espaciado },
      receptor_declarado: c.meta.receptor || null,
      rmstol_del_archivo: c.meta.rmstol ?? null,
      ligando_cristal: c.meta.xray || null,
      clusters,
      elegido: el ? { rank: el.rank, n: el.n, frac: el.n / total, dg_mejor: el.mejor,
        sin_poblacion: !!el.sinPoblacion, distinto_del_rank1: !!el.distintoDelRank1 } : null,
      contactos,
    });
  } catch (err) {
    fallas.push({ archivo: rutaRel, error: String(err && err.message || err) });
  }
  if (hechos % 10 === 0) process.stderr.write(`  ${hechos}/${Math.min(archivos.length, LIMITE)}\r`);
}
const ms = Date.now() - t0;

const salida = {
  esquema: 'chetool-campana/1',
  generado: new Date().toISOString(),
  exportador: {
    script: 'docs/validacion/arnes/c9-exportar-campana.mjs',
    commit: (() => { try { return execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim(); }
                     catch { return null; } })(),
    lector: { archivo: RUTA_HTML.replace(/\\/g, '/'), sha256: shaHtml },
    node: process.version,
  },
  parametros: { rmstol: RMSTOL, frac_min: FRAC_MIN, tope_poses_contactos: TOPE_POSES },
  origen: { carpeta: CARPETA.replace(/\\/g, '/'), archivos_vistos: archivos.length, archivos_procesados: hechos },
  receptor: rec ? { archivo: recNombre, atomos: rec.length, sha256: sha(readFileSync(RUTA_REC)) } : null,
  etiquetas: RUTA_ETQ ? { archivo: RUTA_ETQ.replace(/\\/g, '/'), reglas: (etq.reglas || []).length } : null,
  medicion: { ms_exportacion: ms },
  fallas,
  corridas,
};
writeFileSync(SALIDA, JSON.stringify(salida));
const mal = corridas.filter((c) => c.poses_igual_a_nrun === false);
console.log(`\nprocesados ${hechos} de ${archivos.length} | fallas ${fallas.length} | poses != nrun ${mal.length}`);
for (const f of fallas.slice(0, 10)) console.log('  FALLA', f.archivo, '→', f.error);
for (const m of mal.slice(0, 10)) console.log('  DESCUADRE', m.archivo, `→ ${m.n_poses} poses vs nrun ${m.nrun_declarado}`);
console.log(`JSON: ${SALIDA} (${(statSync(SALIDA).size / 1e6).toFixed(2)} MB) en ${(ms / 1000).toFixed(1)} s`);
