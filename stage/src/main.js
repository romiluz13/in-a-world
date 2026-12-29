import { openTheatre } from './theatre.js';

let theatre;

window.stage = {
  load(film, { width = 1280, height = 720 } = {}) {
    theatre = openTheatre({ width, height });
    theatre.load(film);
    document.body.append(theatre.renderer.domElement);
    const gl = theatre.renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    return { gpu: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown' };
  },

  async frame(t) {
    theatre.seek(t);
    const blob = await new Promise((ok) => theatre.renderer.domElement.toBlob(ok, 'image/jpeg', 0.94));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let s = '';
    for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return btoa(s);
  },
};
