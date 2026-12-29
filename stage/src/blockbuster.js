import * as THREE from 'three';
import { textBlock, cards, rng, clamp, ease, noiseTexture, puffTexture } from './kit.js';

export function blockbuster({ film, font, renderer, camera }) {
  const scene = new THREE.Scene();
  const studio = new THREE.Scene();
  const strip = (color, power, x, y, z, w, h) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    studio.add(m);
  };
  studio.background = new THREE.Color('#05080d');
  strip('#9fc4ff', 7, 0, 9, 3, 16, 1.6);
  strip('#dfeaff', 5, -8, 2, 7, 1.2, 9);
  strip('#ff8a2b', 11, 9, -3, 3, 2.4, 9);
  strip('#ff5a10', 9, 0, -8, 2, 18, 2);
  strip('#4d7dbb', 2, 0, 1, 12, 14, 5);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(studio, 0.015).texture;

  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 50),
    new THREE.ShaderMaterial({
      uniforms: { n: { value: noiseTexture(256, 7, 6, 1.6) }, t: { value: 0 }, heat: { value: 1 } },
      vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform sampler2D n; uniform float t,heat; varying vec2 v;
        void main(){ float a=texture2D(n,v*vec2(1.6,1.)+vec2(t*.012,t*.004)).r; float b=texture2D(n,v*vec2(3.1,2.2)-vec2(t*.02,0.)).r;
          float smoke=smoothstep(.3,.85,a*.65+b*.35); float low=smoothstep(.62,.22,v.y);
          vec3 c=mix(vec3(.012,.022,.04),vec3(.06,.1,.16),smoke*(1.-low)); c+=low*smoke*vec3(1.,.32,.06)*.5*heat; c+=pow(low,3.)*vec3(.9,.25,.04)*.25*heat;
          gl_FragColor=vec4(c,1.); }`,
      depthWrite: false,
    }),
  );
  sky.position.z = -22;
  scene.add(sky);

  const roll = rng(11);
  const N = 900;
  const base = Float32Array.from({ length: N * 4 }, roll);
  const pos = new Float32Array(N * 3);
  const embers = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)),
    new THREE.PointsMaterial({ size: 0.055, map: puffTexture(64), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color('#ff9a3d').multiplyScalar(4) }),
  );
  embers.frustumCulled = false;
  scene.add(embers);

  const rust = noiseTexture(256, 21, 6, 1.9);
  rust.repeat.set(0.35, 0.35);
  const steel = new THREE.MeshStandardMaterial({ color: '#b9c3cd', metalness: 1, roughness: 0.55, roughnessMap: rust, bumpMap: rust, bumpScale: 0.6, envMapIntensity: 1.25 });
  const key = new THREE.DirectionalLight('#bcd4ff', 1.2);
  key.position.set(-3, 6, 6);
  scene.add(key);

  const card = cards(film, (clip) => {
    const title = clip.kind === 'title';
    const small = clip.kind === 'sting';
    const g = textBlock(font, clip.text.toUpperCase(), { width: title ? 8.6 : small ? 6.4 : 8.2, height: title ? 3 : 2.7, maxSize: title ? 2.2 : small ? 0.62 : 1.25, depth: title ? 0.55 : 0.34, bevel: 0.035, tracking: 0.03, widest: title ? 12 : small ? 40 : 17 });
    return new THREE.Mesh(g, steel);
  });

  return {
    scene,
    clear: card.clear,
    bloom: [0.45, 0.5, 0.9],
    show(clip, s, t) {
      const mesh = card(clip, scene);
      const life = clip.end - clip.start;
      const hit = Math.exp(-s * 7);
      const title = clip.kind === 'title';
      const quiet = clip.kind === 'sting';
      const push = s / life;
      camera.position.set(Math.sin(t * 31) * 0.05 * hit, Math.cos(t * 37) * 0.05 * hit, (title ? 11.4 : 10.4) - push * (title ? 1.5 : 0.75));
      camera.rotation.z = Math.sin(t * 29) * 0.006 * hit;
      mesh.scale.setScalar(1 + (title ? 0.55 : 0.16) * Math.exp(-s * 11));
      mesh.rotation.y = quiet ? 0 : (0.5 - push) * 0.16 * (clip.start * 7 % 2 > 1 ? 1 : -1);
      mesh.rotation.x = title ? -0.05 : 0;
      scene.environmentRotation.set(0.25, -1.1 + push * 2.1, 0);
      steel.envMapIntensity = quiet ? 1.05 : 1.25;
      sky.material.uniforms.t.value = t;
      sky.material.uniforms.heat.value = quiet ? 0.12 : title ? 1.7 : 0.7 + 0.8 * hit;
      const burst = title ? ease(s / 1.6) : 0;
      for (let i = 0; i < N; i++) {
        const [a, b, c, d] = base.subarray(i * 4, i * 4 + 4);
        const y = ((b + t * (0.05 + d * 0.12)) % 1) * 10 - 5;
        const push2 = 1 + burst * (0.6 + d);
        pos[i * 3] = ((a - 0.5) * 16 + Math.sin(t * (0.6 + d) + c * 20) * 0.5) * push2;
        pos[i * 3 + 1] = y * push2;
        pos[i * 3 + 2] = c * 11 - 5;
      }
      embers.geometry.attributes.position.needsUpdate = true;
      embers.material.opacity = quiet ? 0.12 : 0.9;
      const out = clamp((clip.end - s - clip.start) * (title ? 2.2 : 9));
      return { flash: title ? Math.exp(-s * 9) * 0.85 : quiet ? 0 : Math.exp(-s * 26) * 0.35, dim: quiet ? Math.min(clamp(s * 5), out) : out, grain: 0.07 };
    },
  };
}
