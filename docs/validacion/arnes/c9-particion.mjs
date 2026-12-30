// c9-particion.mjs — test del particionador por blanco (scripts/particionar_campana.py).
//
// Por qué por blanco y no por caja: la condición —enfocada contra nula— es justo lo que
// cada panel compara. Partir por caja dejaría la enfocada en una tajada y su control en
// otra, y dibujar un solo panel obligaría a bajar las dos. Partido por blanco, el ligando
// viaja con su control.
//
// Lo que se verifica acá, con un corpus sintético (ningún insumo privado):
//   1. una tajada por blanco, nombrada, y nada de un blanco cae en la tajada de otro;
//   2. el ligando y su control nulo quedan en la MISMA tajada (el motivo del diseño);
//   3. el índice declara el M de la campaña entera, no el número de corridas presentes:
//      el horizonte no se achica por haber partido el archivo (compuerta 5);
//   4. cada tajada va en el índice con su sha256 y sus bytes, para que el visor verifique
//      identidad y no existencia (compuerta 8);
//   5. el índice NO lleva ni un ΔG: es lo único de todo esto que se puede publicar;
//   6. partir y volver a juntar devuelve exactamente el mismo conjunto de corridas.
import { execFileSync } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../../..', import.meta.url));
const PARTICIONADOR = path.join(repo, 'scripts', 'particionar_campana.py');

let fallos = 0;
const ok = (nombre, cond, detalle = '') => {
  console.log((cond ? 'OK    ' : 'FALLA ') + nombre + (cond ? '' : ' — ' + String(detalle).slice(0, 300)));
  if (!cond) fallos += 1;
};

function corrida(nombre, receptor, condicion, dg) {
  return {
    nombre, receptor, condicion, archivo: `${nombre}_${condicion}.dlg`,
    receptor_archivo: receptor + '.pdbqt', n_poses: 50, n_pesados: 20,
    clusters: [{ rank: 1, n: 30, mejor_dg: dg, media_dg: dg + 0.3, runs: [1, 2, 3] }],
    elegido: { rank: 1, n: 30, mejor_dg: dg },
    pose_elegida: null, rmsd_elegida: null, caja: { centro: [1, 2, 3] },
    valores: [{ nombre: 'dg_elegido', numero: dg, expresion: 'min(dG) entre clusters',
                origen: { archivo: `${nombre}_${condicion}.dlg` } }],
  };
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'c9-particion-'));
const entrada = path.join(tmp, 'campana.json');
const salida = path.join(tmp, 'tajadas');

// Dos blancos, tres ligandos cada uno, cada ligando con su enfocada y su nula.
const ligandos = [];
for (const [blanco, rec] of [['7LBR', '7LBR_PLpro_cat_receptor'], ['7QCH', '7QCH_PLpro_cat_receptor']]) {
  for (const lig of ['comp02', 'comp04', 'tsc35']) {
    ligandos.push(corrida(lig, rec, 'enfocada', -8.5));
    ligandos.push(corrida(lig, rec.replace('_receptor', '_null_receptor'), 'nula', -5.1));
  }
}
// El M de la campaña entera es 1553, muy por encima de las 12 corridas de este archivo:
// justamente para ver que el particionado no lo pisa con lo que tiene a mano.
const campana = {
  meta: { n_leidos: 12, m_esperados: 1553, umbrales: { poblacion_min: 0.1, cluster_rmsd: 1.0 },
          receptores: { '7lbr_plpro_cat_receptor': 'r1.pdbqt', '7qch_plpro_cat_receptor': 'r2.pdbqt' },
          commit_exportador: 'abc1234', visor_commit: 'abc1234' },
  archivos: ligandos.map((l) => ({ ruta: l.archivo, estado: 'leido', sha256: 'x'.repeat(64) })),
  ligandos,
};
fs.writeFileSync(entrada, JSON.stringify(campana), 'utf-8');

let r;
try {
  r = execFileSync('python', [PARTICIONADOR, entrada, salida], { encoding: 'utf-8' });
} catch (e) {
  ok('el particionador corre', false, (e.stderr || e.stdout || e.message));
  console.log('PARTICION FALLA');
  process.exit(1);
}
ok('el particionador corre', true);

const rutaIndice = path.join(salida, 'indice.json');
ok('escribió el índice', fs.existsSync(rutaIndice), rutaIndice);
if (!fs.existsSync(rutaIndice)) { console.log('PARTICION FALLA'); process.exit(1); }
const indice = JSON.parse(fs.readFileSync(rutaIndice, 'utf-8'));

// ── 1. una tajada por blanco ──
const blancos = (indice.blancos || []).map((b) => b.blanco).sort();
ok('una tajada por blanco, y los dos blancos nombrados',
   JSON.stringify(blancos) === JSON.stringify(['7LBR', '7QCH']), JSON.stringify(blancos));

const tajadas = {};
for (const b of indice.blancos || []) {
  const p = path.join(salida, b.archivo);
  ok(`existe la tajada de ${b.blanco}`, fs.existsSync(p), p);
  if (fs.existsSync(p)) tajadas[b.blanco] = JSON.parse(fs.readFileSync(p, 'utf-8'));
}

// ── 2. nada de un blanco cae en la tajada de otro, y el control viaja con su ligando ──
for (const [blanco, t] of Object.entries(tajadas)) {
  const ajenas = (t.ligandos || []).filter((l) => !String(l.receptor).toUpperCase().startsWith(blanco));
  ok(`la tajada de ${blanco} no trae corridas de otro blanco`, ajenas.length === 0,
     ajenas.map((l) => l.receptor).join(', '));
  const porLigando = {};
  for (const l of t.ligandos || []) (porLigando[l.nombre] ||= []).push(l.condicion);
  const sinControl = Object.entries(porLigando).filter(([, c]) => !c.includes('nula'));
  ok(`en la tajada de ${blanco} cada ligando viaja con su control nulo`,
     sinControl.length === 0, JSON.stringify(sinControl));
}

// ── 3. el horizonte NO se achica al partir ──
ok('el índice declara el M de la campaña entera, no las corridas que tiene',
   indice.horizonte && indice.horizonte.m_esperados === 1553,
   JSON.stringify(indice.horizonte));
ok('y declara aparte cuántas corridas hay repartidas en las tajadas',
   indice.horizonte && indice.horizonte.n_en_tajadas === 12,
   JSON.stringify(indice.horizonte));
for (const b of indice.blancos || []) {
  ok(`la tajada de ${b.blanco} también declara el M de la campaña`,
     tajadas[b.blanco] && tajadas[b.blanco].meta
     && tajadas[b.blanco].meta.m_esperados === 1553,
     tajadas[b.blanco] && tajadas[b.blanco].meta && tajadas[b.blanco].meta.m_esperados);
}

// ── 4. identidad: sha256 y bytes de cada tajada en el índice ──
for (const b of indice.blancos || []) {
  const p = path.join(salida, b.archivo);
  if (!fs.existsSync(p)) continue;
  const bytes = fs.readFileSync(p);
  const h = crypto.createHash('sha256').update(bytes).digest('hex');
  ok(`el sha256 de la tajada de ${b.blanco} en el índice es el del archivo`, b.sha256 === h,
     `${b.sha256} vs ${h}`);
  ok(`y los bytes también`, b.bytes === bytes.length, `${b.bytes} vs ${bytes.length}`);
}

// ── 5. el índice es lo único publicable: no lleva ni un ΔG ──
const textoIndice = JSON.stringify(indice);
ok('el índice no trae ningún ΔG ni valor de corrida',
   !/dg_elegido|mejor_dg|media_dg|"valores"|pose_elegida/.test(textoIndice),
   textoIndice.slice(0, 200));
ok('y dice explícitamente qué se puede publicar y qué no',
   /publicar/i.test(textoIndice), (indice.que_es || '').slice(0, 120));

// ── 6. partir y juntar devuelve el mismo conjunto ──
const original = campana.ligandos.map((l) => l.archivo).sort();
const rejunta = Object.values(tajadas).flatMap((t) => (t.ligandos || []).map((l) => l.archivo)).sort();
ok('partir y volver a juntar devuelve exactamente las mismas corridas',
   JSON.stringify(original) === JSON.stringify(rejunta),
   `${original.length} originales vs ${rejunta.length} repartidas`);

// ── el blanco sale de algún lado, y el índice dice de cuál ──
ok('el índice declara de dónde salió el blanco de cada tajada',
   (indice.blancos || []).every((b) => typeof b.blanco_origen === 'string' && b.blanco_origen),
   JSON.stringify((indice.blancos || []).map((b) => b.blanco_origen)));

console.log(fallos ? `PARTICION FALLA (${fallos})` : 'PARTICION_OK');
process.exit(fallos ? 1 : 0);
