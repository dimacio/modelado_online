// Compuerta 3 de la P.D. 2, lado «inyectar» — «La pantalla lleva a la vista el commit del
// código que la generó. Lo inyecta el build, nunca la mano.»
//
// Esta aplicación no se compila: es un HTML suelto que se sirve tal cual. El «build», acá,
// es este script: se corre antes de publicar y escribe alfa/version.json. La pantalla lo
// lee y lo muestra. Nadie escribe ese archivo a mano; si alguien lo hiciera, c9-sello.mjs
// lo encuentra, porque el sello lleva el SHA-256 de cada archivo que describe.
//
// Uso: node docs/validacion/arnes/c9-sellar.mjs        (desde la raíz del repositorio)
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'fs';
import { createHash } from 'crypto';
import { execFileSync } from 'child_process';

const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim();
const sha = (f) => createHash('sha256').update(readFileSync(f)).digest('hex');

const SELLADOS = ['alfa/index.html'];   // el campana-ciega7lbr.json salio del repositorio el 2026-12-30: era resultado sin publicar (issue #5)
for (const f of SELLADOS) if (!existsSync(f)) { console.error(`ABORTA: falta ${f}`); process.exit(4); }

const sucio = git('status', '--porcelain', '--', 'alfa', ':(exclude)alfa/version.json') !== '';
const sello = {
  esquema: 'chetool-sello/1',
  commit: git('rev-parse', '--short', 'HEAD'),
  commit_largo: git('rev-parse', 'HEAD'),
  rama: git('rev-parse', '--abbrev-ref', 'HEAD'),
  fecha_del_commit: git('log', '-1', '--format=%cI'),
  sellado_en: new Date().toISOString(),
  arbol_sucio: sucio,
  // Con el árbol sucio el commit MIENTE sobre lo que está en pantalla. No se calla: se dice.
  aviso: sucio ? 'había cambios sin commitear en alfa/ cuando se selló: lo que se ve en pantalla NO es lo que hay en este commit' : null,
  archivos: SELLADOS.map((f) => ({ archivo: f, sha256: sha(f), bytes: readFileSync(f).length })),
};
writeFileSync('alfa/version.json', JSON.stringify(sello, null, 1) + '\n');
console.log(`sellado ${sello.commit}${sucio ? ' (ÁRBOL SUCIO)' : ''} · ${sello.archivos.length} archivos · alfa/version.json`);
