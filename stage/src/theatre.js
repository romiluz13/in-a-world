import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Font } from 'three/addons/loaders/FontLoader.js';
import { blockbuster } from './blockbuster.js';
import { horror } from './horror.js';
import { nature } from './nature.js';
import { flatCard } from './flat.js';
import blockbusterFont from '../fonts/blockbuster.json';
import horrorFont from '../fonts/horror.json';
import natureFont from '../fonts/nature.json';
import creditsFont from '../fonts/credits.json';

const SETS = { blockbuster, horror, nature };
const fonts = { blockbuster: new Font(blockbusterFont), horror: new Font(horrorFont), nature: new Font(natureFont), credits: new Font(creditsFont) };

const DIP = 0.5;

const Film = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, grain: { value: 0.06 }, dim: { value: 1 }, flash: { value: 0 }, vignette: { value: 0.9 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time,grain,dim,flash,vignette; varying vec2 vUv;
    float h(vec2 p){ p=fract(p*vec2(443.897,441.423)); p+=dot(p,p.yx+19.19); return fract((p.x+p.y)*p.x); }
    void main(){ vec3 c=texture2D(tDiffuse,vUv).rgb; vec2 d=vUv-.5;
      c*=1.-vignette*dot(d,d)*1.5; c+=(h(vUv+fract(time))-.5)*grain*(.35+c); c=mix(c,vec3(1.),flash);
      gl_FragColor=vec4(c*dim,1.); }`,
};

export function openTheatre({ width, height, canvas }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: !canvas, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  const cameras = {};
  const sets = {};
  const target = new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  const renderPass = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
  const bloom = new UnrealBloomPass(new THREE.Vector2(width / 2, height / 2), 0, 0, 0);
  const look = new ShaderPass(Film);
  for (const p of [renderPass, bloom, new OutputPass(), look]) composer.addPass(p);
  let film, set, flat, camera;

  return {
    renderer,
    load(f) {
      set?.clear();
      film = f;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      cameras[f.genre] ??= new THREE.PerspectiveCamera(35, width / height, 0.1, 400);
      camera = cameras[f.genre];
      set = sets[f.genre] ??= SETS[f.genre]({ film, font: fonts[f.genre], renderer, camera });
      flat = flatCard({ film, font: fonts[f.genre], credits: fonts.credits });
      [bloom.strength, bloom.radius, bloom.threshold] = set.bloom;
    },
    resize(w, h) {
      renderer.setSize(w, h, false);
      composer.setSize(w, h);
      for (const c of Object.values(cameras)) {
        c.aspect = w / h;
        c.updateProjectionMatrix();
      }
      width = w;
      height = h;
    },
    seek(t) {
      const clip = film.clips.findLast((c) => t >= c.start);
      // The last card stays up through the pause after it, so a cut dips and never goes black.
      const s = Math.min(t - clip.start, clip.end - clip.start);
      const u = look.uniforms;
      u.time.value = t;
      u.dim.value = 1;
      u.flash.value = 0;
      if (clip.kind === 'open' || clip.kind === 'end') {
        flat.show(clip);
        renderPass.scene = flat.scene;
        renderPass.camera = flat.camera;
        bloom.enabled = false;
        u.grain.value = 0.02;
        u.vignette.value = 0;
        renderer.toneMapping = THREE.NoToneMapping;
        if (clip.kind === 'end') u.dim.value = Math.min(1, DIP + s * 3);
      } else {
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        const look2 = set.show(clip, s, t) || {};
        renderPass.scene = set.scene;
        renderPass.camera = camera;
        bloom.enabled = true;
        u.grain.value = look2.grain ?? 0.07;
        u.vignette.value = look2.vignette ?? 1.1;
        u.dim.value = Math.max(DIP, look2.dim ?? 1);
        u.flash.value = look2.flash ?? 0;
      }
      composer.render();
    },
  };
}
