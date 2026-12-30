// c9-clusters-runner.mjs — lado JS del test diferencial: lee un corpus de .dlg y
// escribe los clusters/elegido/RMSD en JSON. Uso: node c9-clusters-runner.mjs <corpus> <salida.json>
import fs from 'fs';
import { leerDLG, clusterElegido } from './c9-clusters.mjs';
const dir = process.argv[2], salida = process.argv[3];
const out = {};
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.dlg'))) {
  const r = leerDLG(fs.readFileSync(dir + '/' + f, 'utf-8'));
  const e = clusterElegido(r.clusters, r.poses.length, 0.10);
  out[f] = { clusters: r.clusters.map((c) => ({ rank: c.rank, n: c.n, mejor: c.mejor, media: c.media })),
             elegido: e, rmsd: r.poses.map((p) => p.rmsdRef ?? null) };
}
fs.writeFileSync(salida, JSON.stringify(out));
console.log(`js-out: ${Object.keys(out).length} archivos -> ${salida}`);
