// Copies freshly generated photos into photos/, ready for make-photos.mjs:
//  - matches each file to its slot by name ("12-a-small-honda-fit-hatchback-in-the-lot.jpg", leading number optional)
//  - trims any plain white frame the generator left around the picture
//  - crops away the generator's sparkle mark in the bottom-right corner, keeping the slot's aspect ratio and
//    cutting whichever edge (right or bottom) loses the least picture
//  - saves a high-quality JPEG named exactly as in docs/image-prompts.md
// usage: node scripts/import-photos.mjs <folder of generated photos> [--mark 116]
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { PHOTOS, NUMBERS, slugify } from '../src/photos.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DEST = path.join(ROOT, 'photos');
const args = process.argv.slice(2);
const dir = args.find((a) => !a.startsWith('--'));
if (!dir) { console.error('usage: node scripts/import-photos.mjs <folder> [--mark px]'); process.exit(1); }
const mi = args.indexOf('--mark');
// the mark sits 72-108 px in from the right and bottom edges; cut a little past it
const MARK = mi >= 0 ? Number(args[mi + 1]) : 116;

const bySlug = new Map();
for (const [slot, p] of Object.entries(PHOTOS)) { bySlug.set(slot, slot); bySlug.set(slugify(p.caption), slot); }

// rows/columns along each edge that are almost entirely white
async function whiteFrame(file) {
  const { data, info } = await sharp(file).rotate().greyscale().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  const row = (y) => { let c = 0; for (let x = 0; x < W; x++) c += data[y * W + x] > 235; return c / W > 0.9; };
  const col = (x) => { let c = 0; for (let y = 0; y < H; y++) c += data[y * W + x] > 235; return c / H > 0.9; };
  let t = 0, b = 0, l = 0, r = 0;
  while (t < H / 4 && row(t)) t++;
  while (b < H / 4 && row(H - 1 - b)) b++;
  while (l < W / 4 && col(l)) l++;
  while (r < W / 4 && col(W - 1 - r)) r++;
  // the white frame fades into the picture over a few pixels: shave 3 more where there was one
  const pad = (n) => (n ? n + 3 : 0);
  return { W, H, t: pad(t), b: pad(b), l: pad(l), r: pad(r) };
}

// largest window of ratio R inside the box, centred
function fit(x0, y0, x1, y1, R) {
  const bw = x1 - x0, bh = y1 - y0;
  let w = bw, h = Math.round(bw / R);
  if (h > bh) { h = bh; w = Math.round(bh * R); }
  return { left: x0 + Math.floor((bw - w) / 2), top: y0 + Math.floor((bh - h) / 2), width: w, height: h };
}

fs.mkdirSync(DEST, { recursive: true });
const seen = new Map(), skipped = [];
for (const file of fs.readdirSync(dir).sort((a, b) => parseInt(a) - parseInt(b))) {
  const m = file.match(/^(?:\d+-)?(.+)\.(jpe?g|png|webp|avif|tiff?)$/i);
  const slot = m && bySlug.get(slugify(m[1]));
  if (!slot) { skipped.push(file); continue; }
  if (seen.has(slot)) { console.warn(`two files for slot ${slot}: ${seen.get(slot)} and ${file}; keeping the first`); continue; }
  seen.set(slot, file);
  const src = path.join(dir, file);
  const f = await whiteFrame(src);
  const [rw, rh] = PHOTOS[slot].ratio.split(':').map(Number), R = rw / rh;
  // keep clear of the mark by cutting the right edge, or the bottom edge: whichever leaves the bigger window
  const right = fit(f.l, f.t, f.W - Math.max(f.r, MARK), f.H - f.b, R);
  const bottom = fit(f.l, f.t, f.W - f.r, f.H - Math.max(f.b, MARK), R);
  const box = right.width * right.height >= bottom.width * bottom.height ? right : bottom;
  const out = path.join(DEST, NUMBERS[slot].file);
  await sharp(src).rotate().extract(box).jpeg({ quality: 95, chromaSubsampling: '4:4:4', mozjpeg: true }).toFile(out);
  const lost = 100 - (100 * box.width * box.height) / (f.W * f.H);
  console.log(`${NUMBERS[slot].file}  ${f.W}x${f.H} -> ${box.width}x${box.height} (${box === right ? 'right' : 'bottom'} edge cut, ${lost.toFixed(1)}% trimmed${f.t + f.b + f.l + f.r ? ', white frame removed' : ''})`);
}
const missing = Object.keys(PHOTOS).filter((s) => !seen.has(s));
console.log(`\n${seen.size} of ${Object.keys(PHOTOS).length} slots filled`);
if (missing.length) console.log('missing:', missing.map((s) => NUMBERS[s].file).join(', '));
if (skipped.length) console.log('not matched to a slot:', skipped.join(', '));
