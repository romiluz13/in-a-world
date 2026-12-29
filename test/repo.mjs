import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const git = (dir, args, env = {}) =>
  execFileSync('git', ['-C', dir, ...args], { env: { ...process.env, ...env }, stdio: 'pipe', encoding: 'utf8' });

export function makeRepo(name = 'tiny') {
  const dir = path.join(mkdtempSync(path.join(tmpdir(), 'iaw-')), name);
  mkdirSync(dir);
  git(dir, ['init', '-q', '-b', 'main']);
  return {
    dir,
    git: (...args) => git(dir, args),
    commit(message, { at = '2026-01-10T12:00:00+0200', who = 'ada', files = {}, remove = [] } = {}) {
      for (const [f, text] of Object.entries(files)) {
        mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
        writeFileSync(path.join(dir, f), text);
      }
      for (const f of remove) rmSync(path.join(dir, f));
      git(dir, ['add', '-A']);
      const id = { GIT_AUTHOR_NAME: who, GIT_AUTHOR_EMAIL: `${who}@example.test`, GIT_AUTHOR_DATE: at };
      git(dir, ['commit', '-q', '--allow-empty', '--allow-empty-message', '-m', message], {
        ...id,
        GIT_COMMITTER_NAME: who,
        GIT_COMMITTER_EMAIL: `${who}@example.test`,
        GIT_COMMITTER_DATE: at,
      });
    },
  };
}

export const lines = (n, text = 'x') => Array.from({ length: n }, () => text).join('\n') + '\n';
