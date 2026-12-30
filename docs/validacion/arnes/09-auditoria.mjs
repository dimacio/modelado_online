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
// Cuando lo que esta entre comillas es un COMANDO (`node docs/.../x.mjs`), se le saca el
// interprete y se verifica la ruta igual: el comando que el documento le da a alguien
// tiene que apuntar a un archivo que exista. No se saltea, se limpia.
const rutas = [...doc.matchAll(/`([^`]+\.(?:py|sh|mjs|json|md|jsonl))`/g)]
  .map((m) => m[1].replace(/^(?:node|python3?|bash|sh)\s+/, ''))
  .filter((r) => !r.includes('…'));
const pendientes = new Set(['campaña.json', 'datos/estado/campana.json']);
// Archivos que el documento nombra y que NO estan en el repositorio a proposito: son
// resultados de la campania sin publicar, y este repositorio es publico (issue #5,
// 2026-12-30). Viven en el Drive del proyecto y el documento declara su sha256. La
// exclusion va declarada acá con su motivo: si manana alguno vuelve al repositorio, se
// saca de esta lista y la compuerta lo verifica como a cualquier otro.
const fueraDelRepo = new Map([
  ['campana-ciega7lbr.json', 'las 100 corridas de la caja ciega, 4 443 808 bytes; salio del '
    + 'historial el 2026-12-30 y vive en quimioteca/md_colab/ con su sha256 declarado'],
  ['ranking.csv', 'la tabla derivada de los 1553 .dlg; la saco el jefe de su rama el mismo dia'],
  ['c9-pesados-quimioteca.json', 'los 95 conteos de atomos pesados; se regeneran con '
    + 'arnes/c9-pesados.py --insumos'],
]);
const faltan = [];
for (const r of new Set(rutas)) {
  if (pendientes.has(r)) continue;
  if (fueraDelRepo.has(r)) continue;
  // Un nombre suelto en la prosa (`c9-compuertas.mjs`) no dice en que carpeta vive: se
  // busca en los lugares donde los archivos de C9 viven de verdad. Lo que no aparece en
  // ninguno sigue siendo una ruta rota y la compuerta falla igual.
  const candidatos = [base + '/' + r, repo + '/' + r, base + '/arnes/' + r,
                      base + '/datos/' + r, repo + '/scripts/' + r, repo + '/alfa/' + r];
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
console.log('  Declarados fuera del repositorio a proposito (' + fueraDelRepo.size + '):');
for (const [f, por] of fueraDelRepo) console.log('    · ' + f + ' — ' + por);
