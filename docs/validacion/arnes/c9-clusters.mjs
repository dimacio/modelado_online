// c9-clusters.mjs — port STANDALONE de agrupar/clusterElegido/leerDLG de alfa/index.html.
// Existe para el test diferencial 09-diferencial.py: el exportador (Python) y la app
// (JS) tienen que dar los mismos clusters sobre los mismos .dlg. Si la app cambia su
// algoritmo, este archivo se actualiza a la par — el test diferencial es el que
// detecta la divergencia.
export function leerPDBQT(txt) {
  const at = [];
  for (const l of txt.split('\n')) {
    if (!/^(ATOM|HETATM)/.test(l)) continue;
    const t = l.slice(77, 79).trim() || l.slice(12, 14).trim();
    at.push({ t, el: (TIPO_ELEM[t.toUpperCase()] || t.slice(0, 1)).toUpperCase() });
  }
  return at;
}
const TIPO_ELEM = { A:'C', C:'C', N:'N', NA:'N', NS:'N', O:'O', OA:'O', OS:'O', S:'S', SA:'S',
  HD:'H', H:'H', F:'F', CL:'Cl', BR:'Br', I:'I', P:'P', MG:'Mg', ZN:'Zn', MN:'Mn', CA:'Ca', FE:'Fe' };
export function agrupar(poses, tol) {
  const xyz = poses.map((p) => p.lineas.filter((l) => /^(ATOM|HETATM)/.test(l))
    .filter((l) => !['H', 'HD'].includes((l.slice(77, 79).trim() || l.slice(12, 14).trim()).toUpperCase()))
    .map((l) => [+l.slice(30, 38), +l.slice(38, 46), +l.slice(46, 54)]));
  const orden = poses.map((_, i) => i).sort((a, b) => (poses[a].dg ?? 0) - (poses[b].dg ?? 0));
  const rmsd = (a, b) => {
    const A = xyz[a], B = xyz[b], n = Math.min(A.length, B.length);
    if (!n) return Infinity;
    let s = 0;
    for (let k = 0; k < n; k++)
      s += (A[k][0] - B[k][0]) ** 2 + (A[k][1] - B[k][1]) ** 2 + (A[k][2] - B[k][2]) ** 2;
    return Math.sqrt(s / n);
  };
  const libre = new Set(orden);
  const clusters = [];
  for (const i of orden) {
    if (!libre.has(i)) continue;
    libre.delete(i);
    const miembros = [i];
    for (const j of [...libre]) if (rmsd(i, j) <= tol) { libre.delete(j); miembros.push(j); }
    const rank = clusters.length + 1;
    const dgs = miembros.map((j) => poses[j].dg ?? 0);
    clusters.push({ rank, n: miembros.length, runs: miembros.map((j) => poses[j].run),
      mejor: Math.min(...dgs), media: dgs.reduce((a, b) => a + b, 0) / dgs.length });
    miembros.forEach((j) => { poses[j].cluster = rank; });
  }
  return clusters;
}
export function leerDLG(txt) {
  const lineas = txt.split('\n');
  const campo = (re) => { const m = txt.match(re); return m ? m : null; };
  const meta = {
    receptor: (campo(/^Receptor name:\s*(\S+)/m) || [])[1] || null,
    nrun: +((campo(/^Number of runs:\s*(\d+)/m) || [])[1]) || null,
  };
  const poses = []; let act = null;
  for (const raw of lineas) {
    if (!raw.startsWith('DOCKED:')) continue;
    const l = raw.slice(8);
    if (l.startsWith('MODEL')) { act = { lineas: [], dg: null, run: parseInt(l.slice(5)) || 0 }; continue; }
    if (l.startsWith('ENDMDL')) { if (act) poses.push(act); act = null; continue; }
    if (!act) continue;
    if (l.includes('Estimated Free Energy of Binding')) {
      const m = l.match(/=\s*([-+]?\d+\.?\d*)/); if (m) act.dg = parseFloat(m[1]);
    } else if (/USER\s+Run\s*=\s*\d+/.test(l)) {
      act.run = +l.match(/Run\s*=\s*(\d+)/)[1];
    }
    act.lineas.push(l);
  }
  if (act && act.lineas.some((l) => /^(ATOM|HETATM)/.test(l))) poses.push(act);
  const buenas = poses.filter((p) => p.lineas.some((l) => /^(ATOM|HETATM)/.test(l)));
  buenas.forEach((p, i) => { if (!p.run) p.run = i + 1; });
  const porRun = new Map(buenas.map((p) => [p.run, p]));
  let enTabla = false;
  for (const l of lineas) {
    if (l.includes('RMSD TABLE')) { enTabla = true; continue; }
    if (!enTabla) continue;
    const m = l.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+([-+]?\d+\.\d+)\s+([-+]?\d+\.\d+)\s+([-+]?\d+\.\d+)/);
    if (!m) continue;
    const p = porRun.get(+m[3]);
    if (p) { p.rmsdRef = +m[6]; if (p.dg === null) p.dg = +m[4]; }
  }
  return { poses: buenas, clusters: agrupar(buenas, 1.0), meta };
}
export function clusterElegido(clusters, nPoses, fracMin) {
  if (!clusters || !clusters.length || !nPoses) return null;
  const pasan = clusters.filter((x) => x.n / nPoses >= fracMin);
  const lista = pasan.length ? pasan : clusters;
  const elegido = lista.reduce((m, x) => (x.mejor < m.mejor ? x : m), lista[0]);
  return { rank: elegido.rank, n: elegido.n, mejor: elegido.mejor,
    sinPoblacion: !pasan.length, distintoDelRank1: elegido.rank !== clusters[0].rank };
}
