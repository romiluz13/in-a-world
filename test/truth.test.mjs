// One test per way a line on screen could be false.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { readFacts } from '../lib/facts.mjs';
import { writeScript, GENRES } from '../lib/script.mjs';
import { timeline, wordsOnScreen } from '../lib/timeline.mjs';
import { makeRepo, lines } from './repo.mjs';

const factsOf = (r) => readFacts(r.dir).facts;
const repo = (...commits) => {
  const r = makeRepo();
  for (const [message, more] of commits) r.commit(message, more);
  return r;
};
const everyCut = (r, options = {}) => GENRES.flatMap((genre) => Array.from({ length: 12 }, (_, seed) => writeScript(readFacts(r.dir), { genre, seed, ...options })));

test('tests are found in C#, Xcode, Julia and Java layouts', () => {
  for (const f of ['App.Tests/CartTests.cs', 'AppTests/Cart.swift', 'test/runtests.jl', 'src/CartTest.java', 'cypress/cart.spec.ts'])
    assert.equal(factsOf(repo(['start', { files: { 'src/cart.py': 'x\n', [f]: 'x\n' } }])).tests?.value, 1, f);
});

test('"no tests" is claimed only when nothing looks like a test', () => {
  assert.equal(factsOf(repo(['start', { files: { 'a.js': 'x\n' } }])).tests.value, 0);
  assert.equal(factsOf(repo(['start', { files: { 'src/lib.rs': '#[cfg(test)]\nmod t {}\n' } }])).tests, undefined);
  assert.equal(factsOf(repo(['start', { files: { 'a.js': 'x\n', 'run-tests.txt': 'x\n' } }])).tests, undefined);
});

test('without source we recognise, nothing is claimed about source, TODOs or tests', () => {
  const f = factsOf(repo(['start', { files: { 'README.md': 'hello\n' } }]));
  for (const id of ['source', 'todo', 'tests', 'longest', 'hot']) assert.equal(f[id], undefined, id);
});

test('FIXME is not a TODO, and it blocks "no TODOs"', () => {
  assert.equal(factsOf(repo(['s', { files: { 'a.js': '// TODO\n// FIXME\n' } }])).todo.value, 1);
  assert.equal(factsOf(repo(['s', { files: { 'a.js': '// FIXME\n' } }])).todo, undefined);
  assert.equal(factsOf(repo(['s', { files: { 'a.js': 'x\n', 'README.md': 'TODO\n' } }])).todo, undefined);
  assert.equal(factsOf(repo(['s', { files: { 'a.js': 'x\n' } }])).todo.value, 0);
});

test('files are read as they were committed, not as they are on disk', () => {
  const r = repo(['s', { files: { 'a.js': 'x\n' } }]);
  writeFileSync(path.join(r.dir, 'a.js'), '// TODO\n'.repeat(300));
  assert.equal(factsOf(r).todo.value, 0);
  assert.equal(factsOf(r).source.lines, 1);
});

test('a rename is not a deletion', () => {
  const r = repo(['s', { files: { 'a.js': lines(500) } }], ['move', { files: { 'b.js': lines(500) }, remove: ['a.js'] }]);
  assert.equal(factsOf(r).deletion.value, 0);
});

test('deleted lockfiles do not count, but nobody may say nothing was deleted', () => {
  const r = repo(['s', { files: { 'a.js': lines(5), 'package-lock.json': lines(9000) } }], ['x', { remove: ['package-lock.json'] }]);
  assert.equal(factsOf(r).deletion, undefined);
  const png = repo(['s', { files: { 'a.js': lines(5), 'logo.png': 'a\0b' } }], ['x', { remove: ['logo.png'] }]);
  assert.equal(factsOf(png).deletion, undefined);
});

test('one person with two emails, or two names on one email, is one author', () => {
  const r = repo(['a', { who: 'ada' }]);
  const other = `user.email=${['ada', 'elsewhere.test'].join('@')}`;
  r.git('-c', 'user.name=ada', '-c', other, 'commit', '-q', '--allow-empty', '-m', 'b');
  r.git('-c', 'user.name=Ada L', '-c', other, 'commit', '-q', '--allow-empty', '-m', 'c');
  assert.equal(factsOf(r).authors.value, 1);
  assert.ok(!everyCut(r).some((s) => /only ever gives one name/.test(JSON.stringify(s.beats))));
});

test('"no commit says fix" is dropped when any message comes close', () => {
  assert.equal(factsOf(repo(['add door'])).fixes.value, 0);
  for (const m of ['Fixed login', 'hot-fix for prod', 'crash\n\nthis is the fix']) assert.equal(factsOf(repo([m])).fixes, undefined, m);
});

test('the shortest message is the whole message', () => {
  assert.equal(factsOf(repo(['api\n\nA long story about the api.'], ['a longer subject'])).shortest.value, 16);
});

test('"no commits after midnight" counts bots and merges too', () => {
  assert.equal(factsOf(repo(['a'], ['bump', { who: 'dependabot[bot]', at: '2026-01-11T02:30:00+0000' }])).night, undefined);
});

test('the first year is the year on the author\'s own clock', () => {
  assert.equal(factsOf(repo(['a', { at: '2015-12-31T22:30:00-0500' }])).age.year, 2015);
});

test('the most changed file still exists, and being created is not a change', () => {
  const edits = (f, n) => Array.from({ length: n }, (_, i) => [`${f} ${i}`, { files: { [f]: lines(i + 1) } }]);
  const r = repo(...edits('old.js', 6), ...edits('kept.js', 4), ['bye', { remove: ['old.js'] }]);
  assert.deepEqual([factsOf(r).hot.file, factsOf(r).hot.value], ['kept.js', 3]);
  const [, ...rest] = factsOf(r).hot.command.split(' ');
  assert.equal(r.git(...rest).trim().split('\n').length, 3);
});

test('changes are followed through a rename, and any file name works', () => {
  const r = repo(['a', { files: { 'été.js': lines(50) } }], ['b', { files: { 'été.js': lines(51) } }], ['c', { files: { 'summer.js': lines(51) }, remove: ['été.js'] }], ['d', { files: { 'summer.js': lines(52) } }]);
  assert.deepEqual([factsOf(r).hot.file, factsOf(r).hot.value], ['summer.js', 2]);
});

test('odd bytes in a message break nothing', () => {
  assert.equal(factsOf(repo(['a\x01b\x02c'], ['d'])).commits.value, 2);
});

test('main is named only where there is a main', () => {
  const r = makeRepo();
  r.git('checkout', '-q', '-b', 'master');
  r.commit('a', { files: { 'a.js': 'x\n' } });
  r.commit('b', { who: 'bob' });
  assert.ok(everyCut(r).every((s) => !/\bmain\b/.test(JSON.stringify([s.end, s.beats.map((b) => b.cards)]))));
  assert.match(writeScript(readFacts(r.dir), {}).end, /master/);
});

test('"it only grew" needs a repo that never shrank', () => {
  const r = repo(['a', { at: '2026-01-01T12:00:00+0000', files: { 'a.js': lines(500) } }], ['b', { at: '2026-01-06T12:00:00+0000', files: { 'a.js': lines(10) } }]);
  assert.ok(!everyCut(r).some((s) => /only grew/.test(JSON.stringify(s.beats))));
});

test('every repo gets a film: only a README, nothing at all, or a shallow clone of either', () => {
  const docs = repo(['a', { at: '2025-01-01T12:00:00+0000', files: { 'README.md': 'x\n' } }], ['b', { at: '2025-06-01T12:00:00+0000', files: { 'README.md': 'y\n' } }]);
  const shallow = path.join(mkdtempSync(path.join(tmpdir(), 'iaw-')), 'shallow');
  execFileSync('git', ['clone', '-q', '--depth', '1', `file://${docs.dir}`, shallow], { stdio: 'pipe' });
  for (const r of [docs, repo(['only', { files: { 'README.md': 'x\n' } }]), repo(['empty']), { dir: shallow }])
    for (const s of everyCut(r)) {
      assert.ok(s.beats.length >= 2);
      assert.doesNotMatch(JSON.stringify(s.beats), /undefined|NaN|\{\w+\}/);
    }
});

test('discreet keeps the commit, the repo and every path out of the film and the data', () => {
  const r = repo(['a', { files: { 'src/acme-billing.js': lines(30) } }], ['b', { files: { 'src/acme-billing.js': lines(31) } }], ['c', { files: { 'src/acme-billing.js': lines(32) } }]);
  const { head } = readFacts(r.dir);
  for (const s of everyCut(r, { discreet: true })) {
    assert.doesNotMatch(JSON.stringify(s), new RegExp(`${head}|acme|tiny`));
    assert.ok(wordsOnScreen(timeline(s)).includes('Based on a true repo'));
  }
});

test('the same repo in another folder gives the same lines', () => {
  const r = repo(['a', { files: { 'a.js': lines(30) } }], ['b', { files: { 'a.js': lines(31) } }]);
  const to = path.join(mkdtempSync(path.join(tmpdir(), 'iaw-')), 'copy');
  cpSync(r.dir, to, { recursive: true });
  for (const genre of GENRES) assert.deepEqual(writeScript(readFacts(to), { genre }).beats, writeScript(readFacts(r.dir), { genre }).beats);
});

test('letters the film cannot draw never reach the screen', () => {
  const at = (name) => {
    const r = makeRepo(name);
    r.commit('a', { files: { 'שלום.js': lines(30) } });
    return readFacts(r.dir);
  };
  assert.equal(writeScript(at('café')).title, 'cafe');
  assert.equal(writeScript(at('שלום')).title, 'Untitled repo');
  for (const genre of GENRES) assert.doesNotMatch(JSON.stringify(writeScript(at('door'), { genre }).beats.map((b) => b.cards)), /[^\x20-\x7e]/);
});

test('a long test file is not the star of the film', () => {
  const f = factsOf(repo(['s', { files: { 'a.js': lines(20), 'test/lib.js': lines(900) } }]));
  assert.deepEqual([f.longest.file, f.longest.value], ['a.js', 20]);
});
