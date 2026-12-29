import { test } from 'node:test';
import assert from 'node:assert/strict';
import { timeline, wordsOnScreen } from '../lib/timeline.mjs';

const script = {
  genre: 'blockbuster', head: 'abc1234', open: 'Rated R for rebase', title: 'tiny', end: 'Coming soon to main',
  beats: [
    { role: 'setup', fact: 'age', cards: ['In 2020', 'there was a first commit'] },
    { role: 'turn', fact: 'fixes', cards: ['Not one commit says fix', 'Suspicious'] },
    { role: 'sting', fact: 'tests', cards: ['Tests sold separately'] },
  ],
};

test('cards play in script order and never overlap', () => {
  const { clips, duration } = timeline(script);
  assert.deepEqual(clips.map((c) => c.text), ['Rated R for rebase', 'In 2020', 'there was a first commit', 'Not one commit says fix', 'Suspicious', 'tiny', 'Tests sold separately', 'Coming soon to main']);
  for (let i = 1; i < clips.length; i++) assert.ok(clips[i].start >= clips[i - 1].end);
  assert.ok(Math.abs(duration - clips.at(-1).end) < 0.05);
});

test('the first joke card is on screen within two and a half seconds', () => {
  assert.ok(timeline(script).clips[1].start <= 2.5);
});

test('every card stays at least a second', () => {
  for (const c of timeline(script).clips) assert.ok(c.end - c.start >= 1);
});

test('every word on screen can be listed, small print included', () => {
  const words = wordsOnScreen(timeline(script));
  assert.ok(words.includes('Suspicious'));
  assert.ok(words.includes('Based on a true repo, read at abc1234'));
});

test('a discreet film does not show the commit', () => {
  assert.ok(!wordsOnScreen(timeline({ ...script, discreet: true })).some((w) => w.includes('abc1234')));
});
