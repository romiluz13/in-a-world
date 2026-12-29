import { LINES, FRAMES } from './lines.mjs';

export const GENRES = Object.keys(LINES);
const WIDEST = 34;

function dice(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

// The film's letters are plain Latin ones, so accents are dropped and other scripts stay off screen.
const drawable = (text) => {
  const plain = text.normalize('NFKD').replace(/\p{M}/gu, '');
  return /^[\x20-\x7e]+$/.test(plain) ? plain : null;
};

export function writeScript({ name, id, head, branch, facts, notes }, { genre = 'blockbuster', seed = 0, discreet = false } = {}) {
  if (!LINES[genre]) throw new Error(`There is no "${genre}" genre. Pick one of: ${GENRES.join(', ')}.`);
  const roll = dice(`${id}/${genre}/${seed}`);
  const fill = (card, f) =>
    card.replace(/\{(\w+)\}/g, (_, k) => {
      const v = k === 'n' ? f.value : f[k];
      if (k === 'file') return drawable(v);
      return typeof v === 'number' && k !== 'year' ? v.toLocaleString('en-US') : v;
    });

  const options = (role) =>
    LINES[genre][role]
      .filter(([id, applies, , cards]) => facts[id] && applies(facts[id].value, facts[id], facts) && !((discreet || !drawable(facts[id].file || '-')) && cards.some((c) => c.includes('{file}'))))
      .map(([id, , drama, cards]) => ({ role, fact: id, drama: drama + roll() * 3, cards: cards.map((c) => fill(c, facts[id])), command: discreet && facts[id].path ? facts[id].command.replace(facts[id].path, 'FILE') : facts[id].command, value: facts[id].value }))
      .filter((b) => b.cards.every((c) => c.length <= WIDEST))
      .sort((a, b) => b.drama - a.drama)
      .filter((b, i, all) => all.findIndex((x) => x.fact === b.fact) === i);

  const sting = options('sting')[0];
  const setup = options('setup').find((b) => b.fact !== sting.fact) ?? options('setup')[0];
  const middle = options('line').filter((b) => b.fact !== sting.fact && b.fact !== setup.fact).slice(0, 4).reverse();
  if (middle.length) middle.at(-1).role = 'turn';

  const title = discreet ? null : drawable(name);
  if (!discreet && !title) notes = [...notes, 'The film can only draw Latin letters, so the repo name stays off the screen.'];
  return {
    genre, seed, discreet, ...(!discreet && { head }), notes,
    open: FRAMES[genre].open,
    title: title ?? 'Untitled repo',
    end: FRAMES[genre].end(branch),
    beats: [setup, ...middle, sting].map(({ drama, ...b }) => b),
  };
}
