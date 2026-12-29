#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { readFacts } from '../lib/facts.mjs';
import { writeScript, GENRES } from '../lib/script.mjs';
import { timeline, wordsOnScreen } from '../lib/timeline.mjs';

const HELP = `in-a-world: your repo, as a movie trailer. Every line is true.

  npx in-a-world                    film the repo you are in
  npx in-a-world --genre horror     ${GENRES.join(', ')}
  npx in-a-world --script           read the script, render nothing

  --genre <name>   which kind of film (blockbuster)
  --seed <number>  another cut of the same repo (0)
  --discreet       leave out the repo name, file names and commit
  --out <file>     where the film goes (<repo>-<genre>.mp4)
  --width <pixels> film width, 320 to 1920 (1280)
  --json           the script, facts and git commands as data
  --help, --version

Runs on this computer. Nothing is uploaded.`;

const stop = (message) => {
  console.error(`in-a-world: ${message}`);
  process.exit(2);
};

let options, positionals;
try {
  ({ values: options, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      genre: { type: 'string', default: 'blockbuster' },
      seed: { type: 'string', default: '0' },
      out: { type: 'string' },
      width: { type: 'string', default: '1280' },
      script: { type: 'boolean' },
      json: { type: 'boolean' },
      discreet: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
      version: { type: 'boolean', short: 'v' },
    },
  }));
} catch (e) {
  stop(`${e.message} Try --help.`);
}

if (options.help) {
  console.log(HELP);
  process.exit(0);
}
if (options.version) {
  console.log(JSON.parse(readFileSync(new URL('../package.json', import.meta.url))).version);
  process.exit(0);
}
if (!GENRES.includes(options.genre)) stop(`there is no "${options.genre}" genre. Pick one of: ${GENRES.join(', ')}.`);
if (!/^\d{1,9}$/.test(options.seed)) stop('--seed takes a whole number.');
const width = Number(options.width);
if (!Number.isInteger(width) || width < 320 || width > 1920 || width % 2) stop('--width takes an even number from 320 to 1920.');

let script;
try {
  script = writeScript(readFacts(path.resolve(positionals[0] || '.')), { genre: options.genre, seed: Number(options.seed), discreet: options.discreet });
} catch (e) {
  stop(e.message);
}

if (options.json) {
  console.log(JSON.stringify(script, null, 2));
  process.exit(0);
}

const film = { ...timeline(script), genre: script.genre, seed: script.seed };
const wide = Math.max(...script.beats.map((b) => b.cards.join(' / ').length));
console.log(`\n  ${script.open}\n`);
for (const b of script.beats) {
  if (b.role === 'sting') console.log(`\n  ${script.title}\n`);
  console.log(`  ${b.cards.join(' / ').padEnd(wide)}   ${b.command}`);
}
console.log(`\n  ${script.end}\n`);
for (const n of script.notes) console.log(`  Note: ${n}`);
if (options.script) process.exit(0);

const { findCrew, render } = await import('../lib/render.mjs');
const free = (base) => {
  for (let i = 1; ; i++) {
    const f = `${base}${i > 1 ? `-${i}` : ''}.mp4`;
    if (!existsSync(f)) return f;
  }
};
const out = options.out || free(`${options.discreet ? 'untitled' : script.title.replace(/[^\w.-]+/g, '-').replace(/^[.-]+/, '')}-${script.genre}`);
const began = Date.now();
try {
  const crew = findCrew();
  const live = process.stderr.isTTY;
  await render(film, out, { crew, width, onFrame: (i, n) => live && (i % 12 === 0 || i === n) && process.stderr.write(`\r  Filming ${Math.round((i / n) * 100)}%`) });
  if (live) process.stderr.write('\r              \r');
} catch (e) {
  stop(e.message);
}
console.log(`  ${out}: ${film.duration.toFixed(1)} seconds long, filmed in ${((Date.now() - began) / 1000).toFixed(0)} s`);
console.log('\n  Every word on screen, to read before you post:');
console.log(`  ${[...new Set(wordsOnScreen(film))].join(' | ')}\n`);
