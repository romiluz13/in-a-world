import * as THREE from 'three';
import { textBlock } from './kit.js';

const COLORS = { blockbuster: ['#1f6b3a', '#ffffff'], horror: ['#8f1414', '#f7e9dc'], nature: ['#e9dfb8', '#2c3a22'] };

export function flatCard({ film, font, credits }) {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-8, 8, 4.5, -4.5, -10, 10);
  const [ground, ink] = COLORS[film.genre];
  const groups = new Map();
  const line = (f, text, y, height, width, color, opts = {}) => {
    const m = new THREE.Mesh(textBlock(f, text, { width, height, depth: 0.01, bevel: 0, maxSize: 3, widest: 26, ...opts }), new THREE.MeshBasicMaterial({ color }));
    m.position.y = y;
    return m;
  };
  return {
    scene,
    camera,
    show(clip) {
      for (const g of groups.values()) g.visible = false;
      if (!groups.has(clip)) {
        const g = new THREE.Group();
        if (clip.kind === 'open') g.add(line(font, clip.text, 0, 2.1, 12.4, ink));
        else {
          g.add(line(font, clip.text, 1.05, 1.5, 11.5, '#f4efe4', { widest: 40 }));
          g.add(line(credits, clip.small[0], -1.1, 0.95, 9, ground === '#e9dfb8' ? '#e9dfb8' : ground === '#1f6b3a' ? '#ffb54a' : '#ff4a3a', { widest: 40 }));
          g.add(line(credits, clip.small[1].toUpperCase(), -2.55, 0.42, 9, '#a49d90', { widest: 60, tracking: 0.05 }));
        }
        groups.set(clip, g);
        scene.add(g);
      }
      scene.background = new THREE.Color(clip.kind === 'open' ? ground : '#050505');
      groups.get(clip).visible = true;
    },
  };
}
