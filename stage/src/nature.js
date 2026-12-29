import * as THREE from 'three';
import { textBlock, cards, clamp, smooth, rng, noiseTexture, puffTexture } from './kit.js';

export function nature({ film, font, camera, renderer }) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#f3c98b', 14, 62);
  const sunAt = new THREE.Vector3(-18.5, 7.4, -48);

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(150, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { sun: { value: sunAt.clone().normalize() } },
      vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform vec3 sun; varying vec3 d; void main(){ float h=clamp(d.y*2.6+.03,0.,1.); vec3 c=mix(vec3(.86,.34,.09),vec3(.44,.3,.24),smoothstep(0.,.5,h)); c=mix(c,vec3(.09,.17,.27),smoothstep(.35,1.,h));
        float s=max(dot(normalize(d),sun),0.); c+=vec3(1.,.72,.36)*pow(s,40.)*.32+vec3(1.,.8,.5)*smoothstep(.99885,.9991,s)*2.2; gl_FragColor=vec4(c,1.); }`,
    }),
  );
  scene.add(sky);

  const hill = (z, h, color, seed) => {
    const r = rng(seed);
    const shape = new THREE.Shape();
    const p = [r() * 6, r() * 6, r() * 6];
    shape.moveTo(-70, -6);
    for (let x = -70; x <= 70; x += 1) shape.lineTo(x, h + Math.sin(x * 0.07 + p[0]) * h * 0.5 + Math.sin(x * 0.19 + p[1]) * h * 0.2 + Math.sin(x * 1.7 + p[2]) * 0.06);
    shape.lineTo(70, -6);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color, fog: false }));
    m.position.set(0, -1.6, z);
    scene.add(m);
  };
  hill(-46, 4.6, '#a8602c', 4);
  hill(-38, 2.9, '#6f431f', 8);
  hill(-30, 1.5, '#3b2c14', 15);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 60), new THREE.MeshStandardMaterial({ color: '#4d4a1c', roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -1.62, -10);
  ground.receiveShadow = true;
  scene.add(ground);

  const blade = new THREE.PlaneGeometry(0.05, 1, 1, 5);
  blade.translate(0, 0.5, 0);
  const COUNT = 46000;
  const wind = { value: 0 };
  const grassMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.75, side: THREE.DoubleSide });
  grassMat.onBeforeCompile = (sh) => {
    sh.uniforms.wind = wind;
    sh.uniforms.gust = { value: noiseTexture(256, 12, 4, 1.8) };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float wind; uniform sampler2D gust; varying float tip;')
      .replace('#include <begin_vertex>', `vec3 transformed=vec3(position); tip=position.y; transformed.x*=1.-tip*.85;
        vec2 at=instanceMatrix[3].xz; float g=texture2D(gust,at*.03+vec2(wind*.05,wind*.015)).r; float sway=(g-.35)*1.1+sin(wind*2.2+at.x*1.7+at.y)*.07;
        transformed.x+=sway*tip*tip*.8; transformed.y-=sway*sway*tip*tip*.25;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float tip;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=mix(vec3(.05,.07,.02),vec3(.8,.6,.24),tip*tip);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vec3(1.,.62,.2)*pow(tip,3.)*.22*vColor.rgb;');
  };
  const grass = new THREE.InstancedMesh(blade, grassMat, COUNT);
  const r = rng(99);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const tint = new THREE.Color();
  for (let i = 0; i < COUNT; i++) {
    const z = 7 - Math.pow(r(), 1.5) * 34;
    const spread = 7 + (8 - z) * 0.62;
    const x = (r() - 0.5) * 2 * spread;
    const nearText = z > -1.4 && z < 3;
    const h = (0.38 + r() * 0.62) * (z > 3 ? 1.05 : nearText ? 0.7 : 1.15);
    m.compose(new THREE.Vector3(x, -1.65, z), q.setFromAxisAngle(up, (r() - 0.5) * 1.6), new THREE.Vector3(0.8 + r() * 0.9, h, 1));
    grass.setMatrixAt(i, m);
    grass.setColorAt(i, tint.setHSL(0.13 + r() * 0.06, 0.55, 0.42 + r() * 0.2));
  }
  grass.receiveShadow = true;
  grass.frustumCulled = false;
  scene.add(grass);

  const sun = new THREE.DirectionalLight('#ffb765', 4.6);
  sun.position.copy(sunAt).multiplyScalar(0.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 7, bottom: -5, near: 1, far: 60 });
  scene.add(sun, new THREE.HemisphereLight('#bcd3dc', '#8a6a30', 1.5));
  const fill = new THREE.DirectionalLight('#fff0d8', 1.5);
  fill.position.set(2, 3, 9);
  scene.add(fill);

  const N = 220;
  const base = Float32Array.from({ length: N * 3 }, r);
  const pos = new Float32Array(N * 3);
  const pollen = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), new THREE.PointsMaterial({ size: 0.075, map: puffTexture(64), color: '#ffe2a6', transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  pollen.frustumCulled = false;
  scene.add(pollen);

  const birds = new THREE.Group();
  const wing = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0.12, 0, 0, -0.12, 0.6, 0, 0]), 3));
  const ink = new THREE.MeshBasicMaterial({ color: '#4b3420', side: THREE.DoubleSide, fog: false });
  for (let i = 0; i < 7; i++) {
    const b = new THREE.Group();
    const left = new THREE.Mesh(wing, ink);
    const right = left.clone();
    right.scale.x = -1;
    b.add(left, right);
    b.userData = { i, dx: Math.abs(i - 3) * 1.3, dy: (i - 3) * 0.95 };
    birds.add(b);
  }
  scene.add(birds);

  const paper = new THREE.MeshStandardMaterial({ color: '#fff6e2', roughness: 0.6, emissive: '#ffe6bd', emissiveIntensity: 0.55 });
  const card = cards(film, (clip) => {
    const title = clip.kind === 'title';
    const small = clip.kind === 'sting';
    const g = textBlock(font, clip.text, { width: title ? 8.4 : small ? 6.4 : 8.2, height: title ? 2.7 : 2.5, maxSize: title ? 2.4 : small ? 0.95 : 1.4, depth: 0.2, bevel: 0.015, widest: title ? 12 : small ? 40 : 19 });
    const mesh = new THREE.Mesh(g, paper);
    mesh.castShadow = true;
    mesh.position.set(0, -0.98 - g.boundingBox.min.y, 0);
    return mesh;
  });

  return {
    scene,
    clear: card.clear,
    bloom: [0.22, 0.5, 1.0],
    show(clip, s, t) {
      const mesh = card(clip, scene);
      const total = film.duration;
      wind.value = t;
      const drift = (t / total - 0.5) * 3.2;
      camera.position.set(drift, 0.32 + Math.sin(t * 0.35) * 0.08, 10.8 - (clip.kind === 'title' ? smooth(s / 3) * 1.2 : 0));
      camera.lookAt(drift * 0.12, 0.42, 0);
      mesh.rotation.y = drift * 0.03;
      for (let i = 0; i < N; i++) {
        pos[i * 3] = ((base[i * 3] + t * 0.018) % 1) * 18 - 9;
        pos[i * 3 + 1] = base[i * 3 + 1] * 4.5 - 1.3 + Math.sin(t * 0.7 + i) * 0.25;
        pos[i * 3 + 2] = base[i * 3 + 2] * 11 - 4;
      }
      pollen.geometry.attributes.position.needsUpdate = true;
      birds.children.forEach((b) => {
        const { i, dx, dy } = b.userData;
        b.position.set(-22 + t * 1.5 - dx, 9 + dy * 0.45 + Math.sin(t + i) * 0.2, -26);
        const flap = Math.sin(t * 7 + i * 1.3) * 0.55;
        b.children[0].rotation.z = flap;
        b.children[1].rotation.z = -flap;
      });
      const life = clip.end - clip.start;
      return { dim: Math.min(1, clip.first === false ? 1 : 0.55 + s * 3, 0.5 + (life - s) * 5), grain: 0.035, vignette: 0.75 };
    },
  };
}
