/**
 * Lanceur du nettoyage des comptes de test : compile scripts/cleanup-test-accounts.ts
 * avec esbuild puis l'exécute. Usage : node scripts/cleanup-test-accounts.mjs [motif …]
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import esbuild from 'esbuild';

const out = path.resolve('node_modules/.cache/clairmark-cleanup-test.mjs');
await fs.mkdir(path.dirname(out), { recursive: true });
await esbuild.build({
  entryPoints: [path.resolve('scripts/cleanup-test-accounts.ts')],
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
