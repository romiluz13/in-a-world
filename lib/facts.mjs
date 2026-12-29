import { execFileSync } from 'node:child_process';
import path from 'node:path';

// A fact is added only when every line written for it would be true. When a zero cannot be proved, the fact stays out.

const CODE = /\.([cm]?[jt]sx?|vue|svelte|astro|py|rb|go|rs|c|h|cc|cxx|cpp|hh|hxx|hpp|cs|fs|vb|java|kts?|swift|mm?|php|pl|pm|lua|exs?|erl|hs|ml|mli|scala|clj[sc]?|el|dart|zig|nim|cr|jl|r|gd|sol|tf|asm|s|f90|glsl|wgsl|vert|frag|sh|bash|zsh|ps1|sql|css|scss|sass|less|html)$/i;
const NOT_OURS = /(^|\/)(node_modules|vendor|vendors|third[-_]party|dist|build|out|generated|__generated__|fixtures?|testdata|snapshots?|__snapshots__)\/|\.min\.|\.generated\.|[-.]lock\.|bundle\.js$|\.d\.ts$/i;
const TEST = /(^|[/.])(tests?|specs?|__tests__|e2e)\/|[._-](test|spec)s?\.[a-z]+$|(^|\/)(test_[^/]+|tests?)\.[a-z]+$/i;
const TEST_CAMEL = /[a-z0-9](Tests?|Spec)(\/|\.[a-z]+$)/;
const LOOKS_TESTED = /test|spec/i;
const TESTS_INSIDE = /#\[(cfg\(test\)|test)\]|\bdoctest\b|\bunittest\b|import\.meta\.vitest/;
const BOT = /\[bot\]|\bbot@|^(dependabot|renovate|github-actions|greenkeeper|snyk-bot)/i;
const DAY = 86400;
const TOO_LONG_FOR_STATS = 25000;

const isCode = (f) => CODE.test(f) && !NOT_OURS.test(f);
const isTest = (f) => TEST.test(f) || TEST_CAMEL.test(f);
const quoted = (f) => (/^[\w./-]+$/.test(f) ? f : `'${f.replaceAll("'", "'\\''")}'`);

export function readFacts(dir) {
  let top = dir;
  const run = (args, more = {}) => execFileSync('git', ['-C', top, ...args], { maxBuffer: 2 ** 31 - 1, stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, GIT_NO_LAZY_FETCH: '1', LC_ALL: 'C' }, ...more });
  const git = (...args) => run(args).toString('utf8');
  const finds = (...args) => {
    try {
      return git(...args).trim() !== '';
    } catch {
      return false;
    }
  };
  try {
    top = git('rev-parse', '--show-toplevel').trim();
  } catch (e) {
    if (e.code === 'ENOENT') throw new Error('git is not installed, or not on your PATH.');
    const said = String(e.stderr || '').trim().split('\n')[0];
    if (said && !/not a git repository/.test(said)) throw new Error(`git would not open ${dir}. It said: ${said}`);
    throw new Error(`${dir} is not inside a git repo. Run this from a project that has one.`);
  }
  let head;
  try {
    head = git('rev-parse', '--short', 'HEAD').trim();
  } catch {
    throw new Error('This repo has no commits yet. Make one, then come back for the premiere.');
  }

  const facts = {};
  const notes = [];
  const add = (id, value, command, more = {}) => (facts[id] = { value, command, ...more });

  const branches = git('for-each-ref', '--format=%(refname)', 'refs/heads', 'refs/remotes').split('\n').map((r) => r.split('/').at(-1));
  const here = git('rev-parse', '--abbrev-ref', 'HEAD').trim();
  const branch = [here, 'main', 'master', 'trunk'].find((b) => ['main', 'master', 'trunk'].includes(b) && branches.includes(b));

  const files = git('ls-tree', '-r', '-z', 'HEAD').split('\0').filter(Boolean).map((l) => {
    const [, mode, kind, sha, f] = /^(\d+) (\w+) (\w+)\t(.*)$/s.exec(l);
    return { mode, kind, sha, f };
  });
  const tracked = files.map((x) => x.f);
  add('files', tracked.length, 'git ls-tree -r --name-only HEAD');
  const code = files.filter((x) => x.kind === 'blob' && x.mode !== '120000' && isCode(x.f));
  if (code.length) readSource({ code, tracked, run, finds, add });

  const shallow = git('rev-parse', '--is-shallow-repository').trim() === 'true';
  if (shallow) notes.push('This is a shallow clone, so its history is missing. The film uses only the files. Run git fetch --unshallow for the full story.');
  else readHistory({ git, add, notes, here: new Set(tracked) });
  const id = shallow ? head : git('rev-list', '--max-parents=0', 'HEAD').trim().split('\n').at(-1);
  return { name: path.basename(top), id, head, branch, facts, notes };
}

function readSource({ code, tracked, run, finds, add }) {
  const blobs = run(['cat-file', '--batch'], { input: code.map((x) => x.sha).join('\n') + '\n' });
  let at = 0;
  let todo = 0;
  let total = 0;
  let longest = null;
  let testsInside = false;
  for (const { f } of code) {
    const eol = blobs.indexOf(10, at);
    const size = Number(blobs.toString('latin1', at, eol).split(' ')[2]);
    at = eol + 1;
    if (!Number.isInteger(size)) continue;
    const text = blobs.toString('utf8', at, at + size);
    at += size + 1;
    const n = text === '' ? 0 : text.split('\n').length - (text.endsWith('\n') ? 1 : 0);
    total += n;
    todo += (text.match(/\bTODO\b/g) || []).length;
    testsInside ||= TESTS_INSIDE.test(text);
    if (!isTest(f) && (!longest || n > longest.n)) longest = { f, n };
  }
  add('source', code.length, 'git ls-files', { lines: total });
  if (todo || !finds('grep', '-lwi', '-e', 'TODO', '-e', 'FIXME', 'HEAD')) add('todo', todo, 'git grep -ow TODO HEAD');
  const tests = tracked.filter((f) => CODE.test(f) && isTest(f) && !/(^|\/)(node_modules|vendor)\//.test(f)).length;
  if (tests || (!testsInside && !tracked.some((f) => LOOKS_TESTED.test(f)))) add('tests', tests, 'git ls-files');
  if (longest) add('longest', longest.n, `git show HEAD:${quoted(longest.f)} | wc -l`, { file: path.basename(longest.f), path: quoted(longest.f) });
}

function readHistory({ git, add, notes, here }) {
  const FIELDS = ['at', 'iso', 'email', 'name', 'parents', 'message'];
  const cells = git('log', '--format=%at%x00%aI%x00%aE%x00%aN%x00%P%x00%B%x00').split('\0');
  const commits = [];
  for (let i = 0; i + FIELDS.length <= cells.length; i += FIELDS.length) {
    const c = Object.fromEntries(FIELDS.map((k, j) => [k, cells[i + j].trim()]));
    commits.push({ ...c, at: +c.at, hour: +c.iso.slice(11, 13), email: c.email.toLowerCase(), subject: c.message.split('\n')[0], bot: BOT.test(c.email) || BOT.test(c.name), merge: c.parents.includes(' ') });
  }
  const people = commits.filter((c) => !c.bot && !c.merge);
  const LOG = 'git log --no-merges --format';
  const byTime = [...commits].sort((a, b) => a.at - b.at);

  add('commits', commits.length, 'git rev-list --count HEAD');
  add('age', Math.floor((byTime.at(-1).at - byTime[0].at) / DAY), 'git log --format=%ad', { year: +byTime[0].iso.slice(0, 4) });
  if (people.length) {
    add('authors', countPeople(people), 'git shortlog -sn --no-merges HEAD', { names: new Set(commits.map((c) => c.name)).size });
    add('shortest', Math.min(...people.map((c) => [...c.message].length)), `${LOG}=%B`);
  }
  const night = people.filter((c) => c.hour < 5).length;
  if (night || !commits.some((c) => c.hour < 5)) add('night', night, `${LOG}=%aI`);
  const fixes = people.filter((c) => /(^|[^\w-])fix([^\w-]|$)/i.test(c.subject)).length;
  if (fixes || !commits.some((c) => /fix/i.test(c.message))) add('fixes', fixes, `${LOG}=%s`);
  add('reverts', people.filter((c) => /^revert\b/i.test(c.subject)).length, `${LOG}=%s`, {
    twice: people.filter((c) => /^revert\W+revert\b/i.test(c.subject)).length,
  });
  const gaps = byTime.slice(1).map((c, i) => c.at - byTime[i].at);
  if (gaps.length) add('silence', Math.floor(Math.max(...gaps) / DAY), 'git log --format=%ad');

  if (commits.length > TOO_LONG_FOR_STATS) {
    notes.push(`${commits.length} commits is an epic. The biggest deletion and the most changed file were skipped to keep this quick.`);
    return;
  }
  let changes;
  try {
    changes = git('log', '--no-merges', '-M', '--raw', '--numstat', '-z', '--format=%x01%H');
  } catch {
    notes.push('Some of the history is not on this computer, so the biggest deletion and the most changed file were left out.');
    return;
  }
  const { biggest, anything, touched } = readChanges(changes);
  if (biggest || !anything) add('deletion', biggest, 'git log --no-merges -M --numstat');
  const hot = [...touched].filter(([f]) => here.has(f) && isCode(f) && !isTest(f)).sort((a, b) => b[1] - a[1])[0];
  if (hot) add('hot', hot[1], `git log --no-merges --follow --diff-filter=M --format=%h -- ${quoted(hot[0])}`, { file: path.basename(hot[0]), path: quoted(hot[0]) });
}

// The same name or the same email is the same person, however many computers they own.
function countPeople(commits) {
  const boss = new Map();
  const top = (k) => {
    while (boss.has(k) && boss.get(k) !== k) k = boss.get(k);
    return k;
  };
  for (const c of commits) {
    const [a, b] = [top(`name ${c.name.toLowerCase()}`), top(`email ${c.email}`)];
    boss.set(a, a);
    boss.set(b, a);
  }
  return new Set([...boss.keys()].map(top)).size;
}

// Newest first, so an old name is carried forward to the name the file has now.
function readChanges(raw) {
  const cells = raw.split('\0');
  const now = new Map();
  const touched = new Map();
  let biggest = 0;
  let anything = false;
  let lost = 0;
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i].replace(/^\n/, '');
    if (cell.startsWith('\x01')) {
      lost = 0;
    } else if (cell.startsWith(':')) {
      const status = cell.split(' ').at(-1);
      const f = cells[++i];
      if (/^[RC]/.test(status)) {
        const to = cells[++i];
        if (status[0] === 'R') now.set(f, now.get(to) ?? to);
      } else if (status === 'M') {
        const name = now.get(f) ?? f;
        touched.set(name, (touched.get(name) || 0) + 1);
      } else if (status === 'D') anything = true;
    } else {
      const m = /^(\d+|-)\t(\d+|-)\t(.*)$/s.exec(cell);
      if (!m) continue;
      let f = m[3];
      if (f === '') {
        f = cells[i + 2];
        i += 2;
      }
      if (m[2] !== '0') anything = true;
      if (isCode(f)) biggest = Math.max(biggest, (lost += +m[2] || 0));
    }
  }
  return { biggest, anything, touched };
}
