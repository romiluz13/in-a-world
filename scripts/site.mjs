import { build } from 'esbuild';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { page } from '../site/page.mjs';

const out = 'site/dist';
rmSync(out, { recursive: true, force: true });
for (const d of ['fonts', 'films', 'stills']) mkdirSync(`${out}/${d}`, { recursive: true });
cpSync('node_modules/@fontsource/league-gothic/files/league-gothic-latin-400-normal.woff2', `${out}/fonts/league-gothic.woff2`);
cpSync('node_modules/@fontsource-variable/libre-franklin/files/libre-franklin-latin-wght-normal.woff2', `${out}/fonts/libre-franklin.woff2`);
cpSync('site/icon.svg', `${out}/icon.svg`);
cpSync('docs', `${out}/stills`, { recursive: true });
await build({ entryPoints: ['site/src/main.js', 'site/src/style.css'], outdir: out, bundle: true, splitting: true, format: 'esm', minify: true, external: ['fonts/*'], legalComments: 'none', logLevel: 'warning' });

const used = ['three', '@fontsource/league-gothic', '@fontsource/cinzel', '@fontsource/cormorant-garamond', '@fontsource/im-fell-double-pica-sc', '@fontsource-variable/libre-franklin'];
writeFileSync(`${out}/licenses.txt`, used.map((d) => `${d}\n\n${readFileSync(`node_modules/${d}/LICENSE`, 'utf8')}`).join('\n\n'));

const films = JSON.parse(readFileSync('site/films/films.json', 'utf8'));
const ready = (f) => existsSync(`site/films/${f}`);
for (const f of films) {
  if (ready(f.file)) cpSync(`site/films/${f.file}`, `${out}/films/${f.file}`);
  else console.warn(`${f.file} is not filmed yet, so the page shows a still`);
}
writeFileSync(`${out}/index.html`, page({ films, ready }));
console.log('site/dist is built');
