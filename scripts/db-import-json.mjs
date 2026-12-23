/**
 * Lanceur de l'import JSON → Postgres : compile scripts/db-import-json.ts avec
 * esbuild puis l'exécute. Usage : npm run db:import-json [-- fichier.json]
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import esbuild from 'esbuild';

const out = path.resolve('node_modules/.cache/clairmark-db-import.mjs');
await fs.mkdir(path.dirname(out), { recursive: true });
await esbuild.build({
  entryPoints: [path.resolve('scripts/db-import-json.ts')],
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
