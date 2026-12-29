export const RATE = 44100;

function random(seed) {
  let h = (seed + 1) * 2654435761;
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 31 - 1;
  };
}

function desk(seconds, seed) {
  const n = Math.round(seconds * RATE);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const send = new Float32Array(n);
  const noise = random(seed);
  const add = (at, length, wave, { gain = 1, pan = 0, wet = 0.2 } = {}) => {
    const from = Math.round(at * RATE);
    const count = Math.round(length * RATE);
    const l = gain * Math.cos(((pan + 1) * Math.PI) / 4) * 1.2;
    const r = gain * Math.sin(((pan + 1) * Math.PI) / 4) * 1.2;
    for (let i = 0; i < count; i++) {
      const k = from + i;
      if (k < 0 || k >= n) continue;
      const v = wave(i / RATE, i / count);
      L[k] += v * l;
      R[k] += v * r;
      send[k] += v * gain * wet;
    }
  };
  const softNoise = (cut) => {
    let y = 0;
    return (c = cut) => (y += c * (noise() - y));
  };
  return { n, L, R, send, add, noise, softNoise };
}

function hall({ n, L, R, send }, decay) {
  const comb = (ms, out, sign) => {
    const d = Math.round((ms / 1000) * RATE);
    const line = new Float32Array(d);
    const g = Math.pow(0.001, ms / 1000 / decay);
    let low = 0;
    for (let i = 0, p = 0; i < n; i++, p = (p + 1) % d) {
      const o = line[p];
      low += 0.35 * (o - low);
      line[p] = send[i] + low * g;
      out[i] += o * 0.2 * sign;
    }
  };
  for (const ms of [47.3, 61.7, 73.1, 89.9]) comb(ms, L, 1);
  for (const ms of [51.1, 58.3, 79.7, 97.3]) comb(ms, R, 1);
}

const TAU = Math.PI * 2;
const sine = (f, t) => Math.sin(TAU * f * t);
const saw = (f, t) => 2 * ((f * t) % 1) - 1;
const fade = (x, a = 0.02, b = 0.1) => Math.min(1, x / a, (1 - x) / b);

function drum(d, at, { gain = 1, pitch = 52, length = 1.4, pan = 0, wet = 0.45, slap = 0.5 }) {
  const skin = d.softNoise(0.25);
  let phase = 0;
  d.add(at, length, (t) => {
    phase += (TAU * (pitch + pitch * 2.2 * Math.exp(-t * 32))) / RATE;
    return Math.tanh((Math.sin(phase) * Math.exp(-t * 3.6) + skin() * slap * Math.exp(-t * 38)) * 1.6);
  }, { gain, pan, wet });
}

function brass(d, at, { gain, root, length }) {
  const lp = [0, 0, 0, 0, 0, 0];
  const voices = [1, 1.006, 0.994, 2, 1.498, 0.5];
  d.add(at, length, (t, x) => {
    const open = 0.02 + 0.11 * Math.min(1, t * 7) * Math.exp(-t * 0.9);
    let v = 0;
    voices.forEach((k, i) => {
      lp[i] += open * (saw(root * k, t) - lp[i]);
      v += lp[i];
    });
    return Math.tanh(v * 1.1) * fade(x, 0.015, 0.45);
  }, { gain, wet: 0.4 });
}

function riser(d, from, to, gain) {
  const n = d.softNoise(0.05);
  d.add(from, to - from, (t, x) => (n(0.02 + x * x * 0.5) * 1.5 + sine(110 + 330 * x * x, t) * 0.14) * x * x * x, { gain, wet: 0.3 });
}

function blockbuster(d, film, title, end) {
  const start = film.clips[1].start;
  let a = 0, b = 0;
  d.add(start, title.start - start, (t, x) => {
    a += 0.02 * (saw(36.7, t) - a);
    b += 0.025 * (saw(55.2, t) - b);
    return (a + b * 0.8 + sine(36.7, t) * 0.3) * fade(x, 0.05, 0.01) * (0.5 + 0.7 * x);
  }, { gain: 0.42, wet: 0.2 });
  const step = 0.25;
  for (let t = start; t < title.start - 0.35; t += step) {
    const k = Math.round((t - start) / step);
    const heat = (t - start) / (title.start - start);
    if (k % 8 !== 0 && (heat > 0.35 || k % 4 === 2)) drum(d, t, { gain: 0.05 + 0.1 * heat * (k % 2 ? 0.6 : 1), pitch: 92, length: 0.3, slap: 0.8, pan: k % 2 ? 0.5 : -0.5, wet: 0.15 });
  }
  for (const c of film.clips.filter((c) => c.kind === 'setup' || c.kind === 'turn')) {
    drum(d, c.start, { gain: c.last ? 0.62 : 0.42, pitch: 46 });
    if (c.last) brass(d, c.start, { gain: 0.13, root: c.kind === 'turn' ? 73.4 : 55, length: 1.3 });
  }
  riser(d, title.start - 2.4, title.start - 0.12, 0.7);
  drum(d, title.start, { gain: 1.1, pitch: 34, length: 3.4, wet: 0.8 });
  brass(d, title.start, { gain: 0.4, root: 36.7, length: 3.4 });
  brass(d, title.start + 0.02, { gain: 0.2, root: 73.4, length: 3 });
  for (const c of film.clips.filter((c) => c.kind === 'sting')) drum(d, c.start, { gain: 0.2, pitch: 60, length: 0.6, wet: 0.2 });
  drum(d, end.start, { gain: 0.6, pitch: 40, length: 2.6, wet: 0.7 });
}

function horror(d, film, title, end) {
  const start = film.clips[1].start;
  const breath = d.softNoise(0.012);
  d.add(start, title.start - start, (t, x) => (sine(41, t) * 0.34 + sine(43.3, t) * 0.3 + breath() * 1.5 * (0.6 + 0.4 * sine(0.23, t))) * fade(x, 0.06, 0.01) * (0.6 + 0.5 * x), { gain: 0.4, wet: 0.5 });
  for (let t = start + 0.4, gap = 1.15; t < title.start - 0.5; t += gap, gap = Math.max(0.5, gap * 0.95)) {
    drum(d, t, { gain: 0.3, pitch: 38, length: 0.35, slap: 0.05, wet: 0.05 });
    drum(d, t + 0.17, { gain: 0.2, pitch: 34, length: 0.35, slap: 0.05, wet: 0.05 });
  }
  film.clips.filter((c) => c.kind === 'setup' || c.kind === 'turn').forEach((c, i) => {
    const note = [220, 233.1, 207.7, 311.1][i % 4] * (c.last ? 0.5 : 1);
    d.add(c.start, 2.2, (t) => (sine(note, t) + 0.5 * sine(note * 2.01, t) * Math.exp(-t * 3) + 0.25 * sine(note * 5.4, t) * Math.exp(-t * 9)) * Math.exp(-t * 2.1) * Math.min(1, t * 300), { gain: 0.15, pan: i % 2 ? 0.6 : -0.6, wet: 0.9 });
    const click = d.softNoise(0.6);
    d.add(c.start, 0.05, (t) => click() * Math.exp(-t * 130), { gain: 0.35, wet: 0.5 });
  });
  riser(d, title.start - 1.7, title.start - 0.18, 0.55);
  const cluster = [622, 659, 698, 740, 784, 831, 1245];
  const phases = cluster.map(() => 0);
  d.add(title.start, 2.9, (t, x) => {
    let v = 0;
    cluster.forEach((f, i) => {
      phases[i] += (f * (1 + 0.012 * sine(5 + i * 0.7, t) + 0.03 * Math.exp(-t * 5))) / RATE;
      v += 2 * (phases[i] % 1) - 1;
    });
    return Math.tanh(v * 0.5) * fade(x, 0.004, 0.55) * (0.72 + 0.28 * sine(13, t));
  }, { gain: 0.24, wet: 0.5 });
  drum(d, title.start, { gain: 1.1, pitch: 31, length: 3, wet: 0.8 });
  for (const c of film.clips.filter((c) => c.kind === 'sting')) d.add(c.start, 0.9, (t) => sine(880, t) * Math.exp(-t * 5) * Math.min(1, t * 200), { gain: 0.09, wet: 0.9 });
  d.add(end.start, 2.6, (t, x) => (sine(41, t) + sine(43.3, t)) * fade(x, 0.02, 0.8), { gain: 0.22, wet: 0.4 });
}

function nature(d, film, title, end) {
  const start = film.clips[1].start;
  const wind = d.softNoise(0.02);
  d.add(start, end.start - start, (t, x) => wind(0.012 + 0.01 * (1 + sine(0.13, t))) * fade(x, 0.05, 0.1), { gain: 0.42, wet: 0.1 });
  const chord = (at, length, notes, gain) => notes.forEach((f, i) => d.add(at, length, (t, x) => (sine(f, t) + 0.4 * sine(f * 2, t) + 0.25 * sine(f * 1.004, t)) * fade(x, 0.3, 0.35), { gain, pan: (i / notes.length) * 1.2 - 0.6, wet: 0.6 }));
  const chords = [[146.8, 220, 293.7, 370], [123.5, 185, 293.7, 440], [98, 196, 246.9, 370], [110, 220, 277.2, 329.6]];
  const span = (title.start - start) / 4;
  chords.forEach((c, i) => chord(start + i * span - 0.3, span + 1.3, c, 0.042 + i * 0.006));
  const wood = (at, f, gain, pan) => d.add(at, 1.1, (t) => (sine(f, t) * Math.exp(-t * 6) + 0.35 * sine(f * 3.93, t) * Math.exp(-t * 20)) * Math.min(1, t * 700), { gain, pan, wet: 0.55 });
  const scale = [587.3, 659.3, 740, 880, 987.8, 1174.7];
  film.clips.filter((c) => c.kind === 'setup' || c.kind === 'turn').forEach((c, i) => {
    [0, 2, c.last ? 5 : 3].forEach((s, k) => wood(c.start + k * 0.15, scale[(i + s) % 6], 0.15, k * 0.4 - 0.4));
  });
  const chirp = (at, f, pan) => {
    let phase = 0;
    d.add(at, 0.09, (t, x) => {
      phase += (TAU * (f + 900 * Math.sin(x * Math.PI))) / RATE;
      return Math.sin(phase) * Math.sin(x * Math.PI);
    }, { gain: 0.045, pan, wet: 0.9 });
  };
  for (let t = start + 0.5; t < end.start; t += 1.7 + d.noise() * 0.7) {
    const f = 3300 + d.noise() * 700;
    const pan = d.noise() * 0.8;
    for (let k = 0; k < 3; k++) chirp(t + k * 0.13, f, pan);
  }
  drum(d, title.start, { gain: 0.5, pitch: 44, length: 2.4, slap: 0.12, wet: 0.7 });
  chord(title.start - 0.12, 3.6, [73.4, 146.8, 220, 293.7, 370, 587.3], 0.12);
  for (const c of film.clips.filter((c) => c.kind === 'sting')) wood(c.start, 440, 0.14, 0);
  chord(end.start, 2.7, [146.8, 220, 370], 0.05);
}

const SCORES = { blockbuster, horror, nature };
const HALL = { blockbuster: 2.2, horror: 3.4, nature: 2.6 };

export function score(film) {
  const d = desk(film.duration, film.seed);
  const title = film.clips.find((c) => c.kind === 'title');
  const end = film.clips.find((c) => c.kind === 'end');
  SCORES[film.genre](d, film, title, end);
  hall(d, HALL[film.genre]);

  let peak = 0;
  for (let i = 0; i < d.n; i++) peak = Math.max(peak, Math.abs(d.L[i]), Math.abs(d.R[i]));
  const lift = 2.2 / peak;
  const wav = Buffer.alloc(44 + d.n * 4);
  wav.write('RIFF', 0, 'latin1');
  wav.writeUInt32LE(36 + d.n * 4, 4);
  wav.write('WAVEfmt ', 8, 'latin1');
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(2, 22);
  wav.writeUInt32LE(RATE, 24);
  wav.writeUInt32LE(RATE * 4, 28);
  wav.writeUInt16LE(4, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36, 'latin1');
  wav.writeUInt32LE(d.n * 4, 40);
  const tail = RATE * 0.4;
  for (let i = 0; i < d.n; i++) {
    const out = Math.min(1, (d.n - i) / tail);
    wav.writeInt16LE(Math.round(Math.tanh(d.L[i] * lift) * 0.82 * out * 32767), 44 + i * 4);
    wav.writeInt16LE(Math.round(Math.tanh(d.R[i] * lift) * 0.82 * out * 32767), 46 + i * 4);
  }
  return wav;
}
