/**
 * Lanceur du seed de démonstration : compile scripts/seed-demo.ts avec esbuild
 * (déjà présent via Vitest) puis l'exécute dans le processus Node.
 * Usage : npm run seed:demo   (ou CLAIRMARK_SEED_DEMO=1 en production)
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import esbuild from 'esbuild';

const out = path.resolve('node_modules/.cache/clairmark-seed-demo.mjs');
await fs.mkdir(path.dirname(out), { recursive: true });
await esbuild.build({
  entryPoints: [path.resolve('scripts/seed-demo.ts')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  outfile: out,
  tsconfig: path.resolve('tsconfig.json'),
  banner: {
    js: "import { createRequire as __clairmarkCreateRequire } from 'node:module'; const require = __clairmarkCreateRequire(import.meta.url);",
  },
  logLevel: 'warning',
});
try {
  await import(`${pathToFileURL(out).href}?t=${Date.now()}`);
} finally {
  await fs.rm(out, { force: true }).catch(() => undefined);
}
