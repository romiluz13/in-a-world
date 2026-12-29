const $ = (s) => document.querySelector(s);
const screen = $('.screen');
const form = $('.marquee');
const hold = $('.hold');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const LONG = 14;

const name = () => form.repo.value.replace(/[^ -~]/g, '').trim() || 'your repo';
const command = () => `npx in-a-world --genre ${form.genre.value}`;

form.addEventListener('submit', (e) => e.preventDefault());
form.addEventListener('input', () => ($('.command code').textContent = command()));
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-copy]');
  if (!b) return;
  const was = (b.dataset.says ??= b.textContent);
  try {
    await navigator.clipboard.writeText(command());
    b.textContent = 'Copied';
  } catch {
    b.textContent = 'Copy blocked';
  }
  clearTimeout(b.back);
  b.back = setTimeout(() => (b.textContent = was), 1600);
});

async function roll() {
  const { openTheatre } = await import('../../stage/src/theatre.js');
  const canvas = $('.view canvas');
  const size = () => {
    const w = Math.min(1280, Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2)));
    return [w, Math.round((w * 9) / 16)];
  };
  const [width, height] = size();
  const theatre = openTheatre({ canvas, width, height });
  let t = 0;
  let held = false;
  const load = () => {
    theatre.load({ genre: form.genre.value, seed: 0, duration: LONG, clips: [{ kind: 'title', text: name(), start: 0, end: LONG }] });
    t = calm.matches || held ? 2 : 0;
    theatre.seek(t);
  };
  load();
  screen.classList.add('rolling');

  let typing;
  form.addEventListener('input', () => {
    clearTimeout(typing);
    typing = setTimeout(load, 320);
  });
  addEventListener('resize', () => (theatre.resize(...size()), theatre.seek(t)));

  let seen = true;
  let running = false;
  let last = 0;
  const frame = (now) => {
    if (!running) return;
    t = (t + Math.min(0.05, Math.max(0, now - last) / 1000)) % LONG;
    last = now;
    theatre.seek(t);
    next = requestAnimationFrame(frame);
  };
  let next;
  const wake = () => {
    const should = seen && !held && !document.hidden && !calm.matches;
    if (should && !running) {
      last = performance.now();
      cancelAnimationFrame(next);
      next = requestAnimationFrame(frame);
    }
    running = should;
  };
  hold.hidden = calm.matches;
  hold.addEventListener('click', () => {
    held = !held;
    hold.setAttribute('aria-pressed', held);
    hold.textContent = held ? 'Play' : 'Pause';
    wake();
  });
  new IntersectionObserver(([e]) => ((seen = e.isIntersecting), wake())).observe(canvas);
  document.addEventListener('visibilitychange', wake);
  calm.addEventListener('change', () => ((hold.hidden = calm.matches), wake()));
  wake();
}
roll().catch((e) => console.warn('The live screen could not start, so the page keeps the picture.', e.message));
