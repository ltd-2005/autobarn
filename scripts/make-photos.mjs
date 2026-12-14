// Builds the site's photos from the originals in photos/.
// Name each original as in docs/image-prompts.md ("7-hands-draining-old-oil-into-a-pan-under-the-car.jpg");
// the leading number is ignored, so "hands-draining-old-oil-into-a-pan-under-the-car.jpg" or the slot name ("oil-change.jpg") work too.
// For each photo: crop to the slot's shape, export AVIF + WebP at several widths, and pick each file's quality
// as the lowest that still scores SSIM >= 0.96 against the resized original. Runs before every build.
// usage: node scripts/make-photos.mjs [--force]
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { PHOTOS, slugify } from '../src/photos.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SRC = path.join(ROOT, 'photos'), OUT = path.join(ROOT, 'public', 'images'), MANIFEST = path.join(ROOT, 'src', 'photos.manifest.json');
const force = process.argv.includes('--force');
const QUALITY = { avif: [46, 50, 54, 58, 62, 66, 70, 74, 78, 82, 86, 90], webp: [72, 75, 78, 81, 84, 87, 90, 93, 95] };
const STEPS = [480, 800, 1200, 1600, 2400];

const bySlug = new Map();
for (const [slot, p] of Object.entries(PHOTOS)) { bySlug.set(slot, slot); bySlug.set(slugify(p.caption), slot); }

function ssim(a, b, w, h) { // luminance, 8x8 blocks
  let sum = 0, n = 0;
  for (let by = 0; by + 8 <= h; by += 8) for (let bx = 0; bx + 8 <= w; bx += 8) {
    let ma = 0, mb = 0, va = 0, vb = 0, cv = 0;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const i = (by + y) * w + bx + x; ma += a[i]; mb += b[i]; }
    ma /= 64; mb /= 64;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const i = (by + y) * w + bx + x, da = a[i] - ma, db = b[i] - mb; va += da * da; vb += db * db; cv += da * db; }
    va /= 63; vb /= 63; cv /= 63;
    sum += ((2 * ma * mb + 6.5025) * (2 * cv + 58.5225)) / ((ma * ma + mb * mb + 6.5025) * (va + vb + 58.5225)); n++;
  }
  return n ? sum / n : 1;
}

async function encode(ref, ext, w, h) {
  const lum = await sharp(ref).greyscale().raw().toBuffer();
  let last;
  for (const q of QUALITY[ext]) {
    const data = await sharp(ref)[ext](ext === 'avif' ? { quality: q, effort: 5 } : { quality: q, effort: 6 }).toBuffer();
    const back = await sharp(data).greyscale().raw().toBuffer();
    last = { data, q };
    if (ssim(lum, back, w, h) >= 0.96) break;
  }
  return last;
}

const manifest = {};
fs.mkdirSync(OUT, { recursive: true });
const files = fs.existsSync(SRC) ? fs.readdirSync(SRC) : [];
for (const file of files) {
  const m = file.match(/^(?:\d+-)?(.+)\.(jpe?g|png|webp|avif|tiff?)$/i);
  if (!m) continue;
  const slot = bySlug.get(slugify(m[1]));
  if (!slot) { console.warn(`skipped ${file}: no photo slot matches that name`); continue; }
  const info = PHOTOS[slot];
  const [rw, rh] = info.ratio.split(':').map(Number);
  const widths = [...new Set([...STEPS.filter((s) => s < info.width), info.width])];
  const src = path.join(SRC, file), mtime = fs.statSync(src).mtimeMs;
  for (const w of widths) {
    const h = Math.round((w * rh) / rw);
    const outs = ['avif', 'webp'].map((ext) => path.join(OUT, `${slot}-${w}.${ext}`));
    if (!force && outs.every((o) => fs.existsSync(o) && fs.statSync(o).mtimeMs > mtime)) continue;
    const ref = await sharp(src).rotate().resize({ width: w, height: h, fit: 'cover', position: sharp.strategy.attention, kernel: 'lanczos3' }).removeAlpha().png().toBuffer();
    for (const ext of ['avif', 'webp']) {
      const { data, q } = await encode(ref, ext, w, h);
      fs.writeFileSync(path.join(OUT, `${slot}-${w}.${ext}`), data);
      console.log(`${slot}-${w}.${ext}  q${q}  ${Math.round(data.length / 1024)} KB`);
    }
  }
  const tiny = await sharp(src).rotate().resize({ width: 24, height: Math.round((24 * rh) / rw), fit: 'cover', position: sharp.strategy.attention }).blur(1.2).webp({ quality: 40 }).toBuffer();
  const { dominant } = await sharp(src).stats();
  manifest[slot] = { w: widths, ratio: info.ratio, lqip: `data:image/webp;base64,${tiny.toString('base64')}`, color: `rgb(${dominant.r},${dominant.g},${dominant.b})` };
}
fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 1) + '\n');
console.log(`${Object.keys(manifest).length} of ${Object.keys(PHOTOS).length} photo slots have photos`);
