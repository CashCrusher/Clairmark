import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

const root = process.cwd();
const entry = `
import { HELP_ARTICLES } from './src/content/help';
import { LEGAL_DOCS } from './src/content/legal';
import { BLOG_ARTICLES, GUIDES, CHANGELOG } from './src/content/resources';
console.log(JSON.stringify({ help: HELP_ARTICLES, legal: LEGAL_DOCS, blog: BLOG_ARTICLES, guides: GUIDES, changelog: CHANGELOG }));
`;
const outfile = '/tmp/content-entry.mjs';
await build({
  stdin: { contents: entry, resolveDir: root, loader: 'ts' },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile,
  logLevel: 'error',
});
const { execFileSync } = await import('node:child_process');
const json = execFileSync('node', [outfile], { encoding: 'utf8' });
fs.writeFileSync('/tmp/content-fr.json', json);
console.log('content chars', json.length, Object.keys(JSON.parse(json)));
