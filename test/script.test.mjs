import test from 'node:test';
import assert from 'node:assert/strict';
import { writeScript, GENRES } from '../lib/script.mjs';

const fact = (value, more = {}) => ({ value, command: 'git log', ...more });
const tiny = {
  name: 'door', head: 'abc1234', notes: [],
  facts: {
    source: fact(2, { lines: 41 }), todo: fact(1), tests: fact(0), longest: fact(30, { file: 'door.js' }), commits: fact(9), age: fact(4, { year: 2026 }),
    authors: fact(1, { names: 1 }), night: fact(0), fixes: fact(0, { of: 9 }), reverts: fact(0, { twice: 0 }), shortest: fact(3), silence: fact(1), deletion: fact(4), hot: fact(3, { file: 'door.js' }),
  },
};
const huge = {
  name: 'cathedral', head: 'def5678', notes: [],
  facts: {
    source: fact(900, { lines: 210000 }), todo: fact(214), tests: fact(300), longest: fact(9120, { file: 'nave.c' }), commits: fact(18234), age: fact(7000, { year: 2007 }),
    authors: fact(640), night: fact(1204), fixes: fact(4100, { of: 17000 }), reverts: fact(88, { twice: 2 }), shortest: fact(1), silence: fact(412), deletion: fact(6030049), hot: fact(706, { file: 'nave.c' }),
  },
};
const words = (s) => s.beats.flatMap((b) => b.cards).join(' ');

for (const genre of GENRES) {
  for (const repo of [tiny, huge]) {
    test(`${genre}: ${repo.name} gets a setup, 3 to 5 lines and a sting, each tied to a fact`, () => {
      const s = writeScript(repo, { genre });
      assert.equal(s.beats[0].role, 'setup');
      assert.equal(s.beats.at(-1).role, 'sting');
      assert.ok(s.beats.length >= 5 && s.beats.length <= 7, `${s.beats.length} beats`);
      const used = s.beats.map((b) => b.fact);
      assert.equal(new Set(used).size, used.length, 'no fact twice');
      for (const b of s.beats) {
        assert.ok(repo.facts[b.fact], b.fact);
        assert.equal(b.command, 'git log');
        for (const c of b.cards) assert.ok(c.length <= 34 && !/undefined|NaN|\{|\}/.test(c), c);
      }
    });
    test(`${genre}: every number on screen for ${repo.name} is one of its facts`, () => {
      const known = new Set(Object.values(repo.facts).flatMap((f) => [f.value, f.lines, f.year, f.twice, Math.floor(repo.facts.age.value / 365), Math.round(f.of / f.value)]));
      for (let seed = 0; seed < 25; seed++)
        for (const n of words(writeScript(repo, { genre, seed })).match(/\d[\d,]*/g) || [])
          assert.ok(known.has(+n.replaceAll(',', '')), `${n} is not a fact`);
    });
  }
}

test('the same repo and seed give the same script, another seed can differ', () => {
  const one = writeScript(huge, { genre: 'horror', seed: 1 });
  assert.deepEqual(one, writeScript(huge, { genre: 'horror', seed: 1 }));
  assert.ok([2, 3, 4, 5].some((seed) => words(writeScript(huge, { genre: 'horror', seed })) !== words(one)));
});

test('discreet hides the repo name and every file name', () => {
  for (const genre of GENRES)
    for (let seed = 0; seed < 25; seed++) {
      const s = writeScript(huge, { genre, seed, discreet: true });
      assert.doesNotMatch(JSON.stringify([s.title, s.beats.map((b) => b.cards)]), /cathedral|nave/i);
    }
});

test('a shallow clone still gets a film from its files alone', () => {
  const { source, todo, tests, longest } = tiny.facts;
  const s = writeScript({ ...tiny, facts: { source, todo, tests, longest } }, { genre: 'blockbuster' });
  assert.ok(s.beats.length >= 3);
});

test('an unknown genre says which ones exist', () => {
  assert.throws(() => writeScript(tiny, { genre: 'musical' }), /blockbuster, horror, nature/);
});
