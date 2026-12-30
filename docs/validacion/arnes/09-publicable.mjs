// 09-publicable.mjs — COMPUERTA de publicación (P.D. 2): el producto no se da por
// publicado si el JSON real sellado no está, o si lo que está es el de desarrollo.
// Falla (exit 1) si:
//   1. beta/datos-campana/campana.json no existe;
//   2. existe pero no está sellado (commit_exportador/visor_commit vacíos);
//   3. es byte a byte el JSON de desarrollo (campana-dev.json): el fixture no se
//      puede publicar como producto.
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../../../beta/datos-campana/', import.meta.url));
// Criterio issue #5: los resultados viven en el lado privado (Drive / repo privado).
// La compuerta se corre apuntando al JSON real con su ruta; el default es el lugar
// público (donde NO debe estar el resultado real, así que ahí falla como corresponde).
const real = process.argv[2] || (dir + '/campana.json');
const dev = dir + '/campana-dev.json';
let fallos = 0;
const ok = (nombre, cond, detalle) => {
  console.log((cond ? 'OK    ' : 'FALLA ') + nombre + (cond ? '' : ' — ' + detalle));
  if (!cond) fallos += 1;
};

if (!fs.existsSync(real)) {
  ok('campaña.json presente', false, 'no existe: la corrida real de neocortex no está publicada');
} else {
  ok('campaña.json presente', true);
  const d = JSON.parse(fs.readFileSync(real, 'utf-8'));
  const m = d.meta || {};
  ok('JSON sellado (commits no vacíos)',
     typeof m.commit_exportador === 'string' && m.commit_exportador &&
     typeof m.visor_commit === 'string' && m.visor_commit,
     JSON.stringify({ commit_exportador: m.commit_exportador, visor_commit: m.visor_commit }));
  if (fs.existsSync(dev)) {
    const hReal = crypto.createHash('sha256').update(fs.readFileSync(real)).digest('hex');
    const hDev = crypto.createHash('sha256').update(fs.readFileSync(dev)).digest('hex');
    ok('no es el JSON de desarrollo camuflado', hReal !== hDev,
       'los hashes coinciden: el fixture está donde debería estar la campaña real');
  }
  const n = m.n_leidos ?? 0, tot = m.m_esperados ?? 0;
  ok('horizonte coherente con la campaña real (1553)', n === 1553 && tot === 1553,
     `${n} de ${tot}`);
}
if (fallos) {
  console.log('PUBLICABLE FALLA: sin el JSON real sellado, el visor queda en estado de desarrollo (C9 sin terminar).');
  process.exit(1);
}
console.log('PUBLICABLE OK: el visor se publica con la campaña real sellada.');
