import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import opentype from 'opentype.js';

const KEEP = ' !"#$%&\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]^_`abcdefghijklmnopqrstuvwxyz{|}~';
const FONTS = {
  blockbuster: ['cinzel', 'cinzel-latin-700-normal'],
  horror: ['im-fell-double-pica-sc', 'im-fell-double-pica-sc-latin-400-normal'],
  nature: ['cormorant-garamond', 'cormorant-garamond-latin-700-normal'],
  credits: ['league-gothic', 'league-gothic-latin-400-normal'],
};

mkdirSync('stage/fonts', { recursive: true });
for (const [name, [pkg, file]] of Object.entries(FONTS)) {
  const buf = readFileSync(`node_modules/@fontsource/${pkg}/files/${file}.woff`);
  const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  const scale = 1000 / font.unitsPerEm;
  const r = (v) => Math.round(v * scale);
  const glyphs = {};
  for (const ch of KEEP) {
    const g = font.charToGlyph(ch);
    if (!g || g.index === 0) continue;
    let o = '';
    for (const c of g.path.commands) {
      if (c.type === 'M') o += `m ${r(c.x)} ${r(c.y)} `;
      if (c.type === 'L') o += `l ${r(c.x)} ${r(c.y)} `;
      if (c.type === 'Q') o += `q ${r(c.x)} ${r(c.y)} ${r(c.x1)} ${r(c.y1)} `;
      if (c.type === 'C') o += `b ${r(c.x)} ${r(c.y)} ${r(c.x1)} ${r(c.y1)} ${r(c.x2)} ${r(c.y2)} `;
    }
    glyphs[ch] = { ha: r(g.advanceWidth), x_min: 0, x_max: r(g.advanceWidth), o };
  }
  const json = {
    glyphs, familyName: pkg, ascender: r(font.ascender), descender: r(font.descender), underlinePosition: -100, underlineThickness: 50,
    boundingBox: { yMin: r(font.tables.head.yMin), xMin: 0, yMax: r(font.tables.head.yMax), xMax: 1000 }, resolution: 1000,
  };
  writeFileSync(`stage/fonts/${name}.json`, JSON.stringify(json));
  writeFileSync(`stage/fonts/${name}.LICENSE.txt`, readFileSync(`node_modules/@fontsource/${pkg}/LICENSE`));
}
