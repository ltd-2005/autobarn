// Repaints the rusty car's texture atlas as factory new, for the footer's restored car:
// glossy two-tone paint (red body, cream roof), mirror chrome, clean tinted glass, flat normals
// where the rust bumps were. Reads public/models/car.glb, writes three webp files next to it:
//   car-new.webp    base colour (2048)
//   car-new-mr.webp R = clearcoat mask, G = roughness, B = metalness (glTF layout plus clearcoat)
//   car-new-n.webp  normal map
// usage: node scripts/make-new-car.mjs
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read('public/models/car.glb');
const m = doc.getRoot().listMaterials()[0];
const raw = async (t, S) => (await sharp(Buffer.from(t.getImage())).resize(S, S).removeAlpha().raw().toBuffer());
const S = 2048;
const base = await raw(m.getBaseColorTexture(), S), mr = await raw(m.getMetallicRoughnessTexture(), S), nrm = await raw(m.getNormalTexture(), S);

const RED = [128, 10, 18], CREAM = [236, 230, 214], CHROME = [222, 224, 226], GLASS = [92, 128, 132];
// the roof panel in the atlas (2048 px): painted cream, the rest of the body red
const inRoof = (x, y) => x > 640 && x < 1232 && y > 28 && y < 592;
// the two side panels: dark blotches there are rust and grime on the sills, not parts, so they get paint
const inSides = (x, y) => x < 1800 && y > 580 && y < 1160;
const outB = Buffer.alloc(S * S * 3), outM = Buffer.alloc(S * S * 3), outN = Buffer.alloc(S * S * 3);
// 1. masks: chrome (metallic), glass (smooth or blue), dark (tyres, gaps, panel lines: kept as they are)
const N = S * S, chrome = new Uint8Array(N), glass = new Uint8Array(N), dark = new Uint8Array(N);
for (let p = 0; p < N; p++) {
  const i = p * 3, r = base[i] / 255, g = base[i + 1] / 255, b = base[i + 2] / 255;
  const v = Math.max(r, g, b), rough = mr[i + 1] / 255, metal = mr[i + 2] / 255;
  chrome[p] = metal > 0.45; glass[p] = !chrome[p] && (rough < 0.3 || (b > r + 0.04 && b > 0.32)); dark[p] = v < 0.16;
}
// 2. close the chrome and glass masks (dilate, then erode) so rust patches on a bumper or dirt on
//    a window don't leave red holes; lone dark specks (rust pits) are dropped
function integral(m) { const I = new Uint32Array((S + 1) * (S + 1)); for (let y = 0; y < S; y++) { let row = 0; for (let x = 0; x < S; x++) { row += m[y * S + x]; I[(y + 1) * (S + 1) + x + 1] = I[y * (S + 1) + x + 1] + row; } } return I; }
function boxSum(I, x, y, R) { const x0 = Math.max(0, x - R), y0 = Math.max(0, y - R), x1 = Math.min(S, x + R + 1), y1 = Math.min(S, y + R + 1); return [I[y1 * (S + 1) + x1] - I[y0 * (S + 1) + x1] - I[y1 * (S + 1) + x0] + I[y0 * (S + 1) + x0], (x1 - x0) * (y1 - y0)]; }
function close(m, R) {
  let I = integral(m); const d = new Uint8Array(N);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) d[y * S + x] = boxSum(I, x, y, R)[0] > 0;
  I = integral(d); const e = new Uint8Array(N);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const [s, a] = boxSum(I, x, y, R); e[y * S + x] = s === a; }
  return e;
}
const chromeC = close(chrome, 6), glassC = close(glass, 14), darkI = integral(dark);
const fixed = new Uint8Array(N); // 0 dark, 1 paint, 2 chrome, 3 glass
for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
  const p = y * S + x;
  const dn = dark[p] ? boxSum(darkI, x, y, 3)[0] : 0;
  fixed[p] = chromeC[p] || chrome[p] ? 2 : glassC[p] && !inRoof(x, y) ? 3 : dn > 12 && !(inSides(x, y) && dn > 30) ? 0 : 1;
}
// 2b. paint islands left inside chrome (old rust on a bumper) or inside glass (dirt on a window)
//     take the surrounding material, judged over a wider 25 x 25 window
{
  const isC = new Uint8Array(N), isG = new Uint8Array(N);
  for (let p = 0; p < N; p++) { isC[p] = fixed[p] === 2; isG[p] = fixed[p] === 3; }
  const IC = integral(isC), IG = integral(isG);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const p = y * S + x;
    if (fixed[p] !== 1 || inRoof(x, y)) continue;
    const [c, a] = boxSum(IC, x, y, 12), [g] = boxSum(IG, x, y, 12);
    if (g > a * 0.42) fixed[p] = 3; else if (c > a * 0.55 && !inSides(x, y)) fixed[p] = 2;
  }
}
// 2c. side windows and windscreen: fill the dirt holes in each pane. Along every row and column,
//     a run of non-glass between two glass pixels becomes glass unless it crosses chrome (a frame)
// one box per pane (x0, x1, y0, y1 in the 2048 atlas) so a fill never bridges two panes
const ZONES = [[60, 358, 1190, 1305], [366, 640, 1190, 1305], [646, 725, 1190, 1305], [74, 156, 1335, 1445],
  [160, 434, 1335, 1445], [436, 715, 1335, 1445], [0, 528, 1450, 1645], [1200, 1420, 30, 600]];
{
  const run = (idx) => { // idx: the pixel indices of one row or column, in order
    let last = -1;
    for (let k = 0; k < idx.length; k++) {
      const c = fixed[idx[k]];
      if (c === 2) last = -1;
      else if (c === 3) { if (last >= 0 && k - last > 1 && k - last < 240) for (let j = last + 1; j < k; j++) fixed[idx[j]] = 3; last = k; }
    }
  };
  for (const [x0, x1, y0, y1] of ZONES) for (let pass = 0; pass < 2; pass++) {
    for (let y = y0; y < y1; y++) run(Array.from({ length: x1 - x0 }, (_, k) => y * S + x0 + k));
    for (let x = x0; x < x1; x++) run(Array.from({ length: y1 - y0 }, (_, k) => (y0 + k) * S + x));
  }
}
// 2d. side panels: rust edges came out as dark wiggles along the sills. Only the door gaps are kept
//     there (dark pixels with a mostly vertical run around them); the grey rocker band under the
//     rear doors and quarters becomes body paint so the lower body is one clean colour
{
  for (let y = 580; y < 1160; y++) for (let x = 0; x < 1800; x++) {
    const p = y * S + x;
    if (fixed[p] === 0) { let run = 0; for (let d = -8; d <= 8; d++) for (let e = -1; e <= 1; e++) run += fixed[(y + d) * S + x + e] === 0; if (run < 14) fixed[p] = 1; }
    else if (fixed[p] === 2 && y > 890 && y < 940 && x > 540) fixed[p] = 1;
  }
  // grey blobs on the side panels (wheel-arch lips, scuffed sills) read as white patches on the
  // lower body; boxes in the 2048 atlas (x0, x1, y0, y1) where chrome becomes paint
  const BLOBS = [[240, 360, 747, 807], [0, 100, 840, 900], [407, 553, 1113, 1170], [1460, 1647, 1013, 1087], [1240, 1507, 855, 895]];
  for (const [x0, x1, y0, y1] of BLOBS) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (fixed[y * S + x] === 2) fixed[y * S + x] = 1;
}
// 3. repaint
for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
  const p = y * S + x, i = p * 3, c = fixed[p];
  const r = base[i] / 255, g = base[i + 1] / 255, b = base[i + 2] / 255;
  const v = Math.max(r, g, b), mn = Math.min(r, g, b), sat = v ? (v - mn) / v : 0, lum = 0.3 * r + 0.59 * g + 0.11 * b;
  let col, Ro = mr[i + 1] / 255, M = mr[i + 2] / 255, cc = 0, flat = true;
  if (c === 2) { const k = 0.84 + 0.16 * Math.min(1, lum * 1.4); col = CHROME.map((q) => q * k); Ro = 0.035; M = 1; }
  else if (c === 3) { col = GLASS; Ro = 0.03; M = 0; cc = 1; }
  else if (c === 1 && !inRoof(x, y) && !inSides(x, y) && sat < 0.2 && v < 0.5) { col = [base[i] * 0.8, base[i + 1] * 0.8, base[i + 2] * 0.8]; flat = false; }
  else if (c === 0) { col = [base[i] * 0.85, base[i + 1] * 0.85, base[i + 2] * 0.85]; flat = false; }
  else if (inRoof(x, y) || (sat < 0.1 && v > 0.66)) { col = CREAM; Ro = 0.12; M = 0; cc = 1; }
  else { col = RED; Ro = 0.14; M = 0; cc = 1; }
  outB[i] = col[0]; outB[i + 1] = col[1]; outB[i + 2] = col[2];
  outM[i] = cc * 255; outM[i + 1] = Ro * 255; outM[i + 2] = M * 255;
  if (flat) { outN[i] = 128; outN[i + 1] = 128; outN[i + 2] = 255; } else { outN[i] = nrm[i]; outN[i + 1] = nrm[i + 1]; outN[i + 2] = nrm[i + 2]; }
}
const img = (buf) => sharp(buf, { raw: { width: S, height: S, channels: 3 } });
await img(outB).webp({ quality: 90 }).toFile('public/models/car-new.webp');
await img(outM).resize(1024, 1024).webp({ lossless: true }).toFile('public/models/car-new-mr.webp');
await img(outN).resize(1024, 1024).webp({ quality: 92 }).toFile('public/models/car-new-n.webp');
console.log('wrote public/models/car-new*.webp');
