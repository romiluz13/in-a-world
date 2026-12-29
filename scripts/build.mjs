import { build } from 'esbuild';
import { cpSync } from 'node:fs';

await build({ entryPoints: ['stage/src/main.js'], bundle: true, minify: true, format: 'iife', outfile: 'stage/stage.bundle.js', legalComments: 'eof' });
cpSync('node_modules/three/LICENSE', 'stage/three.LICENSE.txt');
