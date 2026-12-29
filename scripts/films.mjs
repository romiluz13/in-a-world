// Films the three public repos on the site: node scripts/films.mjs CLONES_FOLDER [--words]
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';

const SHOWS = [
  { repo: 'bigskysoftware/htmx', genre: 'blockbuster', seed: 0, still: 'blockbuster.jpg' },
  { repo: 'antirez/kilo', genre: 'horror', seed: 2, still: 'horror.jpg' },
  { repo: 'left-pad/left-pad', genre: 'nature', seed: 0, still: 'nature.jpg' },
];
const [clones, wordsOnly] = process.argv.slice(2);
const bin = path.resolve('bin/in-a-world.mjs');
const git = (dir, ...a) => execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8' }).trim();

const films = SHOWS.map(({ repo, genre, seed, still }) => {
  const dir = path.join(clones, repo.split('/')[1]);
  // Other people's working hours are nobody's business, so take the first cut that leaves them out.
  let args, s;
  do {
    args = [bin, dir, '--genre', genre, '--seed', String(seed++)];
    s = JSON.parse(execFileSync('node', [...args, '--json'], { encoding: 'utf8' }));
  } while (s.beats.some((b) => b.fact === 'night'));
  const file = `${s.title}-${genre}.mp4`;
  if (!wordsOnly) execFileSync('node', [...args, '--out', path.resolve('site/films', file)], { stdio: 'inherit' });
  return { repo, genre, still, file, title: s.title, head: s.head, date: git(dir, 'log', '-1', '--format=%cs'), seed: s.seed, open: s.open, end: s.end, lines: s.beats.map(({ cards, command }) => ({ cards, command })) };
});
writeFileSync('site/films/films.json', `${JSON.stringify(films, null, 2)}\n`);
