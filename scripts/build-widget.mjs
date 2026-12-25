import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Minifie le widget public : src/widget/widget.js → public/widget.js.
 * Aucune dépendance à l'exécution, aucune transformation exotique.
 */
const root = process.cwd();
const entry = path.join(root, 'src/widget/widget.js');
const outfile = path.join(root, 'public/widget.js');

const result = await build({
  entryPoints: [entry],
  outfile,
  bundle: false,
  minify: true,
  target: ['es2017'],
  legalComments: 'none',
  charset: 'utf8',
  write: false,
});

const code = result.outputFiles[0].text;
fs.writeFileSync(outfile, code, 'utf8');
console.log(`widget.js minifié : ${Buffer.byteLength(code, 'utf8')} octets`);
