import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { readFacts } from '../lib/facts.mjs';
import { makeRepo, lines } from './repo.mjs';

test('counts commits, age and authors, leaving bots and merges out of authors', () => {
  const r = makeRepo();
  r.commit('one', { at: '2026-01-01T12:00:00+0000', who: 'ada' });
  r.commit('two', { at: '2026-01-03T12:00:00+0000', who: 'bob' });
  r.commit('bump', { at: '2026-01-11T12:00:00+0000', who: 'dependabot[bot]' });
  const f = readFacts(r.dir);
  assert.equal(f.name, 'tiny');
  assert.equal(f.facts.commits.value, 3);
  assert.equal(f.facts.age.value, 10);
  assert.equal(f.facts.authors.value, 2);
});

test('midnight is read in the timezone each commit was made in', () => {
  const r = makeRepo();
  r.commit('late', { at: '2026-01-02T02:30:00+0900' });
  r.commit('noon for them, night in UTC', { at: '2026-01-02T12:30:00+0900' });
  r.commit('five is morning', { at: '2026-01-03T05:00:00+0000' });
  assert.equal(readFacts(r.dir).facts.night.value, 1);
});

test('fix counts the whole word in the subject only', () => {
  const r = makeRepo();
  r.commit('Fix the door');
  r.commit('add prefix table');
  r.commit('bugfix-free release');
  r.commit('docs\n\nthis body says fix');
  assert.equal(readFacts(r.dir).facts.fixes.value, 1);
});

test('longest and most changed files ignore lockfiles, data, generated and vendored code', () => {
  const r = makeRepo();
  r.commit('start', {
    files: {
      'package-lock.json': lines(900), 'data/big.json': lines(800), 'vendor/lib.js': lines(700),
      'dist/app.js': lines(650), 'src/app.min.js': lines(600), 'src/door.js': lines(40), 'src/key.py': lines(12),
    },
  });
  r.commit('a', { files: { 'package-lock.json': lines(901), 'src/key.py': lines(13) } });
  r.commit('b', { files: { 'package-lock.json': lines(902), 'src/key.py': lines(14) } });
  const { facts } = readFacts(r.dir);
  assert.deepEqual([facts.longest.file, facts.longest.value], ['door.js', 40]);
  assert.deepEqual([facts.hot.file, facts.hot.value], ['key.py', 2]);
  assert.equal(facts.source.value, 2);
});

test('counts TODO marks in source and test files by name', () => {
  const r = makeRepo();
  r.commit('start', { files: { 'a.js': '// TODO one\n// FIXME two\nconst TODOS = 1\n', 'README.md': 'TODO\n', 'test/a.test.js': 'x\n' } });
  const { facts } = readFacts(r.dir);
  assert.equal(facts.todo.value, 1);
  assert.equal(facts.tests.value, 1);
});

test('finds the biggest deletion, the longest silence, the shortest message and reverts', () => {
  const r = makeRepo();
  r.commit('start here', { at: '2026-01-01T12:00:00+0000', files: { 'a.js': lines(50), 'b.js': lines(5) } });
  r.commit('.', { at: '2026-01-02T12:00:00+0000', remove: ['a.js'] });
  r.commit('Revert "Revert "door""', { at: '2026-02-11T12:00:00+0000' });
  const { facts } = readFacts(r.dir);
  assert.equal(facts.deletion.value, 50);
  assert.equal(facts.silence.value, 40);
  assert.equal(facts.shortest.value, 1);
  assert.equal(facts.reverts.value, 1);
  assert.equal(facts.reverts.twice, 1);
});

test('a shallow clone loses every history fact and says so', () => {
  const r = makeRepo();
  r.commit('one', { files: { 'a.js': 'x\n' } });
  r.commit('two', { files: { 'a.js': 'y\n' } });
  const to = path.join(mkdtempSync(path.join(tmpdir(), 'iaw-')), 'shallow');
  execFileSync('git', ['clone', '-q', '--depth', '1', `file://${r.dir}`, to], { stdio: 'pipe' });
  const f = readFacts(to);
  assert.match(f.notes[0], /shallow/);
  assert.deepEqual(Object.keys(f.facts).sort(), ['files', 'longest', 'source', 'tests', 'todo']);
});

test('every fact names the command it came from', () => {
  const r = makeRepo();
  r.commit('one', { files: { 'a.js': 'x\n' } });
  for (const [id, fact] of Object.entries(readFacts(r.dir).facts)) assert.match(fact.command, /^git /, id);
});

test('refuses a folder that is not a repo, and a repo with no commits', () => {
  assert.throws(() => readFacts(mkdtempSync(path.join(tmpdir(), 'iaw-'))), /not inside a git repo/);
  assert.throws(() => readFacts(makeRepo().dir), /no commits yet/);
});
