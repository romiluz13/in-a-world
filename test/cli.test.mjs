import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import { existsSync, readdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { makeRepo, lines } from './repo.mjs';

const BIN = path.resolve('bin/in-a-world.mjs');
const run = (args, cwd, env = {}) => spawnSync(process.execPath, [BIN, ...args], { cwd, encoding: 'utf8', env: { ...process.env, ...env } });
let repo;

before(() => {
  repo = makeRepo('lighthouse');
  repo.commit('first light', { files: { 'lamp.js': lines(120) } });
  repo.commit('fix the lamp', { at: '2026-03-01T02:10:00+0200', files: { 'lamp.js': lines(90) } });
});

test('--script prints the words and renders nothing', () => {
  const r = run(['--script', '--genre', 'horror'], repo.dir);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /lighthouse/);
  assert.equal(readdirSync(repo.dir).filter((f) => f.endsWith('.mp4')).length, 0);
});

test('--script shows the git fact behind each line', () => {
  assert.match(run(['--script'], repo.dir).stdout, /git (log|ls-files|rev-list)/);
});

test('--json gives the script, facts and commands as data', () => {
  const out = JSON.parse(run(['--json', '--seed', '4'], repo.dir).stdout);
  assert.equal(out.title, 'lighthouse');
  assert.equal(out.seed, 4);
  assert.ok(out.beats.every((b) => b.cards.length && b.command));
});

test('--discreet keeps the repo name and its files out of the words', () => {
  for (const genre of ['blockbuster', 'horror', 'nature']) {
    const { stdout } = run(['--json', '--discreet', '--genre', genre], repo.dir);
    const s = JSON.parse(stdout);
    const words = [s.open, s.title, s.end, ...s.beats.flatMap((b) => b.cards)].join(' ');
    assert.doesNotMatch(words, /lighthouse|lamp/i);
  }
});

test('an unknown genre names the ones that exist', () => {
  const r = run(['--genre', 'romcom'], repo.dir);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /blockbuster, horror, nature/);
});

test('outside a repo it says so without a stack trace', () => {
  const r = run([], mkdtempSync(path.join(tmpdir(), 'iaw-none-')));
  assert.equal(r.status, 2);
  assert.match(r.stderr, /not inside a git repo/);
  assert.doesNotMatch(r.stderr, /at .*\.mjs:/);
});

test('without ffmpeg it says what to install before it spends any time', () => {
  const git = path.dirname(execFileSync('which', ['git'], { encoding: 'utf8' }).trim());
  const r = run([], repo.dir, { PATH: git, FFMPEG_PATH: '/nowhere/ffmpeg' });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /ffmpeg/);
});

test('it renders a playable film with sound, at the length it promised', () => {
  const r = run(['--width', '320', '--out', 'film.mp4'], repo.dir);
  assert.equal(r.status, 0, r.stderr);
  const file = path.join(repo.dir, 'film.mp4');
  assert.ok(existsSync(file));
  const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file], { encoding: 'utf8' }));
  const video = probe.streams.find((s) => s.codec_type === 'video');
  assert.equal(video.codec_name, 'h264');
  assert.equal(video.pix_fmt, 'yuv420p');
  assert.equal(`${video.width}x${video.height}`, '320x180');
  assert.equal(probe.streams.find((s) => s.codec_type === 'audio').codec_name, 'aac');
  const promised = Number(r.stdout.match(/([\d.]+) seconds/)[1]);
  assert.ok(Math.abs(Number(probe.format.duration) - promised) < 0.15);
});

for (const genre of ['blockbuster', 'horror', 'nature']) {
  test(`no frame of a ${genre} film is blank`, () => {
    const file = path.join(repo.dir, `frames-${genre}.mp4`);
    const r = run(['--width', '320', '--genre', genre, '--out', file], repo.dir);
    assert.equal(r.status, 0, r.stderr);
    const stats = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-vf', 'signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-', '-f', 'null', '-'], { encoding: 'utf8' });
    const luma = [...stats.matchAll(/YAVG=([\d.]+)/g)].map((m) => Number(m[1]));
    assert.ok(luma.length > (Number(r.stdout.match(/([\d.]+) seconds/)[1]) - 0.2) * 24, 'every frame measured');
    const blank = luma.flatMap((y, i) => (y < 20 ? [`${(i / 24).toFixed(2)}s`] : []));
    assert.deepEqual(blank, []);
  });
}
