import * as THREE from 'three';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = (x) => 1 - Math.pow(1 - clamp(x), 3);
export const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };

export function rng(seed) {
  let h = seed | 0;
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

export function breakLines(text, widest = 17) {
  if (text.length <= widest || !text.includes(' ')) return [text];
  const words = text.split(' ');
  let best = [text];
  let score = Infinity;
  for (let i = 1; i < words.length; i++) {
    const pair = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
    const s = Math.abs(pair[0].length - pair[1].length);
    if (s < score) [best, score] = [pair, s];
  }
  return best;
}

export function textBlock(font, text, { width, height, depth = 0.3, bevel = 0.02, leading = 1.16, tracking = 0, maxSize = 1.5, segments = 6, widest = 17 }) {
  const parts = breakLines(text, widest).map((line) => {
    if (!tracking) return new TextGeometry(line, { font, size: 1, depth, curveSegments: segments, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.7, bevelSegments: 2 });
    const letters = [];
    let x = 0;
    for (const ch of line) {
      const adv = (font.data.glyphs[ch]?.ha ?? 300) / font.data.resolution;
      if (ch !== ' ') {
        const g = new TextGeometry(ch, { font, size: 1, depth, curveSegments: segments, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.7, bevelSegments: 2 });
        g.translate(x, 0, 0);
        letters.push(g);
      }
      x += adv + tracking;
    }
    return mergeGeometries(letters);
  });
  parts.forEach((g, i) => {
    g.computeBoundingBox();
    const b = g.boundingBox;
    g.translate(-(b.min.x + b.max.x) / 2, -i * leading * 1.08, -depth / 2);
  });
  const all = parts.length > 1 ? mergeGeometries(parts, true) : parts[0];
  all.computeBoundingBox();
  const b = all.boundingBox;
  const w = b.max.x - b.min.x;
  const h = b.max.y - b.min.y;
  const s = Math.min(width / w, height / h, maxSize);
  all.translate(0, -(b.min.y + b.max.y) / 2, 0);
  all.scale(s, s, Math.min(s, 1));
  all.computeBoundingBox();
  if (parts.length > 1) {
    const flat = mergeGeometries(parts, false);
    flat.translate(0, -(b.min.y + b.max.y) / 2, 0);
    flat.scale(s, s, Math.min(s, 1));
    flat.computeBoundingBox();
    return flat;
  }
  return all;
}

export function noiseTexture(size, seed, octaves = 5, contrast = 1) {
  const r = rng(seed);
  const data = new Float32Array(size * size);
  let amp = 1;
  let total = 0;
  for (let o = 0; o < octaves; o++) {
    const cells = 4 << o;
    const grid = Float32Array.from({ length: cells * cells }, r);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const u = (x / size) * cells, v = (y / size) * cells;
        const x0 = u | 0, y0 = v | 0, fx = smooth(u - x0), fy = smooth(v - y0);
        const at = (i, j) => grid[(j % cells) * cells + (i % cells)];
        const top = at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx;
        const low = at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx;
        data[y * size + x] += amp * (top * (1 - fy) + low * fy);
      }
    total += amp;
    amp *= 0.55;
  }
  const px = new Uint8Array(size * size * 4);
  for (let i = 0; i < data.length; i++) {
    const v = clamp((data[i] / total - 0.5) * contrast + 0.5) * 255;
    px.set([v, v, v, 255], i * 4);
  }
  const t = new THREE.DataTexture(px, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

export function puffTexture(size = 128) {
  const px = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - size / 2, y - size / 2) / (size / 2);
      px.set([255, 255, 255, 255 * Math.pow(clamp(1 - d), 2)], (y * size + x) * 4);
    }
  const t = new THREE.DataTexture(px, size, size);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

export function cards(film, make) {
  const made = new Map();
  let current;
  const show = (clip, scene) => {
    if (current === clip) return made.get(clip);
    if (current) made.get(current).visible = false;
    if (!made.has(clip)) {
      const m = make(clip);
      made.set(clip, m);
      scene.add(m);
    }
    current = clip;
    made.get(clip).visible = true;
    return made.get(clip);
  };
  show.clear = () => {
    for (const m of made.values()) {
      m.removeFromParent();
      m.traverse((o) => o.geometry?.dispose());
    }
    made.clear();
    current = undefined;
  };
  return show;
}
