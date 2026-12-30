// 09-auditoria.mjs — auditoría interna del documento C9: toda ruta de archivo que
// el documento menciona tiene que existir en el repo. Las rutas cortas se resuelven
// contra el directorio del documento (docs/validacion/). Excepción declarada:
// `campaña.json` (el artefacto sellado de la corrida en neocortex, marcado como
// pendiente en el propio documento).
import fs from 'fs';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../../..', import.meta.url));
const base = repo + '/docs/validacion';
const doc = fs.readFileSync(base + '/09-visor-campana.md', 'utf-8');
const rutas = [...doc.matchAll(/`([^`]+\.(?:py|sh|mjs|json|md|jsonl))`/g)].map((m) => m[1])
  .filter((r) => !r.includes('…'));
const pendientes = new Set(['campaña.json', 'datos/estado/campana.json']);
const faltan = [];
for (const r of new Set(rutas)) {
  if (pendientes.has(r)) continue;
  const candidatos = [base + '/' + r, repo + '/' + r];
  if (!candidatos.some((p) => fs.existsSync(p))) faltan.push(r);
}
console.log('rutas citadas en el doc:', new Set(rutas).size,
  '(excluidas las marcadas como pendientes de neocortex:',
  [...pendientes].join(', '), ')');
if (faltan.length) {
  console.log('FALTAN:', faltan.join(', '));
  process.exit(1);
}
console.log('AUDITORIA OK: toda ruta citada en 09-visor-campana.md existe en el repo.');
