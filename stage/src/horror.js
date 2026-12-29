import * as THREE from 'three';
import { textBlock, cards, clamp, smooth, noiseTexture, rng } from './kit.js';

export function horror({ film, font, camera, renderer }) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#010101');
  scene.fog = new THREE.FogExp2('#020303', 0.035);

  const stain = noiseTexture(512, 5, 7, 2.1);
  const grit = noiseTexture(512, 9, 7, 1.4);
  stain.repeat.set(1.3, 0.8);
  grit.repeat.set(4, 2.4);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(44, 20), new THREE.MeshStandardMaterial({ color: '#4d524d', map: stain, bumpMap: grit, bumpScale: 3.5, roughness: 0.92 }));
  wall.position.z = -0.7;
  wall.receiveShadow = true;
  scene.add(wall);

  const torch = new THREE.SpotLight('#ffe9c4', 330, 40, 0.36, 0.55, 1.7);
  torch.castShadow = true;
  torch.shadow.mapSize.set(2048, 2048);
  torch.shadow.bias = -0.0004;
  torch.shadow.radius = 9;
  scene.add(torch, torch.target);
  const alarm = new THREE.PointLight('#ff1408', 0, 30, 1.6);
  alarm.position.set(-5, 4, 3.5);
  scene.add(alarm);
  scene.add(new THREE.AmbientLight('#20303a', 0.5));

  const unseen = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const passer = new THREE.Group();
  for (const [r, l, x, y, tilt, wide] of [[0.27, 0.12, 0, 1.52, 0, 0.82], [0.13, 0.2, 0, 1.15, 0, 1], [0.42, 0.75, 0, 0.35, 0, 1.12], [0.13, 1.25, -0.6, 0.1, -0.1, 1], [0.13, 1.25, 0.6, 0.1, 0.1, 1], [0.21, 1.6, -0.24, -1.3, 0.05, 1], [0.21, 1.6, 0.24, -1.3, -0.05, 1]]) {
    const part = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 6, 20), unseen);
    part.position.set(x, y, 0);
    part.rotation.z = tilt;
    part.scale.x = wide;
    part.castShadow = true;
    passer.add(part);
  }
  scene.add(passer);

  const roll = rng(3);
  const N = 260;
  const base = Float32Array.from({ length: N * 3 }, roll);
  const pos = new Float32Array(N * 3);
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), new THREE.PointsMaterial({ size: 0.018, color: '#c9b99a', transparent: true, opacity: 0.5, depthWrite: false }));
  dust.frustumCulled = false;
  scene.add(dust);

  const bone = new THREE.MeshStandardMaterial({ color: '#e9dfcd', roughness: 0.75, bumpMap: grit, bumpScale: 0.8 });
  const blood = new THREE.MeshStandardMaterial({ color: '#b3100a', roughness: 0.32, bumpMap: grit, bumpScale: 0.6 });
  const card = cards(film, (clip) => {
    const title = clip.kind === 'title';
    const small = clip.kind === 'sting';
    const g = textBlock(font, clip.text, { width: title ? 8.6 : small ? 6 : 8, height: title ? 3 : 2.6, maxSize: title ? 2.4 : small ? 0.8 : 1.3, depth: 0.16, bevel: 0.012, tracking: title ? 0.05 : 0.02, segments: 3, widest: title ? 12 : small ? 40 : 18 });
    const m = new THREE.Mesh(g, title ? blood : bone);
    m.castShadow = m.receiveShadow = true;
    m.position.z = -0.28;
    return m;
  });
  const flick = (t) => {
    const k = Math.sin(t * 47) * Math.sin(t * 23.7) * Math.sin(t * 11.3);
    return k > 0.42 ? 0.45 : 1;
  };

  return {
    scene,
    clear: card.clear,
    bloom: [0.28, 0.6, 0.85],
    show(clip, s, t) {
      const mesh = card(clip, scene);
      const life = clip.end - clip.start;
      const title = clip.kind === 'title';
      const push = s / life;
      const hand = (k, a) => (Math.sin(t * k) + Math.sin(t * k * 1.73 + 1)) * a;
      camera.position.set(hand(1.3, 0.09), hand(1.7, 0.06), 10.6 - push * (title ? 0.9 : 0.35));
      camera.rotation.set(0, 0, hand(0.9, 0.006));
      camera.fov = 35;
      const side = Math.round(clip.start * 10) % 2 ? 1 : -1;
      const arrive = smooth(s / 0.34);
      torch.position.set(side * 2.6 + hand(1.1, 0.3), 1.9 + hand(1.4, 0.2), 9.4);
      torch.target.position.set(side * 4 * (1 - arrive) + hand(2.1, 0.13), hand(1.9, 0.1), -0.5);
      torch.angle = title ? 0.5 : 0.37 + 0.06 * arrive;
      torch.intensity = (title ? 190 : 330) * flick(t);
      alarm.intensity = title ? 230 * (0.55 + 0.45 * Math.sin(s * 7)) : 0;
      const crossing = clip.kind === 'turn' && clip.last;
      const w = clamp((s - 0.45) / 0.5);
      passer.visible = crossing && w > 0 && w < 1;
      passer.position.set(side * (5.2 - w * 10.4), -0.35 + Math.abs(Math.sin(w * 9)) * 0.06, 2.6);
      mesh.position.x = title && s < 0.25 ? Math.sin(s * 160) * 0.06 : 0;
      for (let i = 0; i < N; i++) {
        pos[i * 3] = (base[i * 3] - 0.5) * 12 + Math.sin(t * 0.3 + i) * 0.4;
        pos[i * 3 + 1] = ((base[i * 3 + 1] + t * 0.012) % 1) * 8 - 4;
        pos[i * 3 + 2] = base[i * 3 + 2] * 7;
      }
      dust.geometry.attributes.position.needsUpdate = true;
      return { dim: Math.min(1, (clip.end - clip.start - s) * (title ? 3 : 14)), grain: 0.09, vignette: 1.5, flash: title ? Math.exp(-s * 20) * 0.4 : 0 };
    },
  };
}
