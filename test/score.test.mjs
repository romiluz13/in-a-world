import { test } from 'node:test';
import assert from 'node:assert/strict';
import { score, RATE } from '../lib/score.mjs';
import { GENRES } from '../lib/script.mjs';

const film = (genre) => ({
  genre, seed: 3, fps: 24, duration: 10,
  clips: [
    { kind: 'open', text: 'a', start: 0, end: 2 },
    { kind: 'setup', text: 'b', start: 2.4, end: 3.6, first: true, last: false },
    { kind: 'turn', text: 'c', start: 3.7, end: 4.9, first: false, last: true },
    { kind: 'title', text: 'd', start: 5.2, end: 7.4 },
    { kind: 'sting', text: 'e', start: 7.9, end: 8.9 },
    { kind: 'end', text: 'f', start: 9, end: 10 },
  ],
});
const samples = (wav) => new Int16Array(wav.buffer.slice(wav.byteOffset + 44, wav.byteOffset + wav.length));
const loud = (s, from, to) => {
  const part = s.subarray(from * RATE * 2, to * RATE * 2);
  return Math.sqrt(part.reduce((a, v) => a + v * v, 0) / part.length) / 32768;
};

for (const genre of GENRES) {
  test(`${genre}: as long as the film, never clipped, never silent under a card`, () => {
    const wav = score(film(genre));
    assert.equal(wav.toString('latin1', 0, 4), 'RIFF');
    const s = samples(wav);
    assert.equal(s.length, 10 * RATE * 2);
    assert.ok(s.every((v) => Math.abs(v) < 32700));
    for (const [a, b] of [[2.4, 3.6], [3.7, 4.9], [5.2, 7]]) assert.ok(loud(s, a, b) > 0.01, `${genre} ${a} ${loud(s, a, b)}`);
  });

  test(`${genre}: the title is the loudest moment and the sting is quiet`, () => {
    const s = samples(score(film(genre)));
    const title = loud(s, 5.2, 6.4);
    assert.ok(title > loud(s, 2.4, 3.6));
    assert.ok(loud(s, 7.9, 8.9) < title / 2);
  });

  test(`${genre}: the same film always sounds the same`, () => {
    assert.ok(score(film(genre)).equals(score(film(genre))));
  });
}
