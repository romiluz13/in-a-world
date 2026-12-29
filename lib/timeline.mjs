export const FPS = 24;

const reading = (text) => Math.min(1.75, Math.max(1.05, 0.62 + text.length * 0.034));

export function timeline(script) {
  const clips = [];
  let t = 0;
  const put = (kind, text, seconds, gap = 0, more = {}) => {
    clips.push({ kind, text, start: t, end: t + seconds, ...more });
    t += seconds + gap;
  };
  put('open', script.open, 2, 0.35);
  for (const beat of script.beats) {
    if (beat.role === 'sting') {
      t += 0.2;
      put('title', script.title, 3, 0.7);
      beat.cards.forEach((c, i) => put('sting', c, 1.5, i === beat.cards.length - 1 ? 0.5 : 0.12, { beat: clips.length }));
    } else {
      beat.cards.forEach((c, i) => put(beat.role, c, reading(c), i === beat.cards.length - 1 ? 0.22 : 0.04, { first: i === 0, last: i === beat.cards.length - 1 }));
    }
  }
  put('end', script.end, 2.8, 0, { small: ['npx in-a-world', `Based on a true repo${script.discreet ? '' : `, read at ${script.head}`}`] });
  return { clips, duration: Math.round(t * FPS) / FPS, fps: FPS };
}

export function wordsOnScreen(film) {
  return film.clips.flatMap((c) => [c.text, ...(c.small || [])]);
}
