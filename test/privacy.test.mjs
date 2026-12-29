import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { privateDetails } from './privacy.mjs';

const root = path.join(import.meta.dirname, '..');

test('home paths and email addresses are caught', () => {
  for (const text of [['', 'Users', 'someone', 'x'], ['', 'home', 'someone', 'x']].map((p) => p.join('/'))) {
    assert.equal(privateDetails(`see ${text}`).length, 1, text);
  }
  assert.equal(privateDetails(['C:', 'Users', 'someone'].join('\\')).length, 1);
  assert.equal(privateDetails(['some.one+x', 'example.co.uk'].join('@')).length, 1);
  assert.deepEqual(privateDetails('npm i @react-three/fiber three@0.188.0; plugin walk-in@walk-in-skill; https://x.com/home/status/1'), []);
});

test('no tracked file contains a home path or an email address', () => {
  const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean);
  assert.ok(tracked.includes('package.json'));
  const found = tracked.flatMap((file) => {
    let text;
    try { text = readFileSync(path.join(root, file), 'latin1'); } catch (error) {
      if (error.code === 'ENOENT') return [];
      throw error;
    }
    return privateDetails(text).map((hit) => `${file}: ${hit}`);
  });
  assert.deepEqual(found, []);
});
