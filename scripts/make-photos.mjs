// Builds the site's photos from the originals in photos/.
// Name each original as in docs/image-prompts.md ("7-hands-draining-old-oil-into-a-pan-under-the-car.jpg");
// the leading number is ignored, so "hands-draining-old-oil-into-a-pan-under-the-car.jpg" or the slot name ("oil-change.jpg") work too.
// For each photo: crop to the slot's shape, export AVIF + WebP (+ a JPEG fallback) at several widths, never wider
// than the original, at fixed high quality. Runs before every build, in parallel; a photo whose
// original and settings haven't changed (public/images/.stamps.json) is skipped, so CI can cache public/images.
// New photos from the generator: run scripts/import-photos.mjs first (it removes the corner mark).
// usage: node scripts/make-photos.mjs [--force]
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { PHOTOS, slugify } from '../src/photos.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SRC = path.join(ROOT, 'photos'), OUT = path.join(ROOT, 'public', 'images'), MANIFEST = path.join(ROOT, 'src', 'photos.manifest.json');
const force = process.argv.includes('--force');
// Fixed, deliberately generous qualities (AVIF 72 ~ JPEG 92 to the eye): photos must not look over-compressed.
// A per-file quality search was tried, but AVIF encodes are slow and the search added little.
const FORMATS = ['avif', 'webp', 'jpeg'], EXT = { avif: 'avif', webp: 'webp', jpeg: 'jpg' };
const ENC = {
  avif: { quality: 72, effort: 4, chromaSubsampling: '4:4:4' },
  webp: { quality: 88, effort: 6, smartSubsample: true },
  jpeg: { quality: 88, mozjpeg: true, progressive: true },
};
// bump when the settings above change, so every photo is rebuilt
const VERSION = 'v2:' + JSON.stringify(ENC);
const STEPS = [480, 800, 1200, 1600, 2400];

const bySlug = new Map();
for (const [slot, p] of Object.entries(PHOTOS)) { bySlug.set(slot, slot); bySlug.set(slugify(p.caption), slot); }

const manifest = {}, jobs = [];
fs.mkdirSync(OUT, { recursive: true });
const STAMPS = path.join(OUT, '.stamps.json');
const stamps = fs.existsSync(STAMPS) ? JSON.parse(fs.readFileSync(STAMPS, 'utf8')) : {};
const files = fs.existsSync(SRC) ? fs.readdirSync(SRC) : [];
for (const file of files) {
  const m = file.match(/^(?:\d+-)?(.+)\.(jpe?g|png|webp|avif|tiff?)$/i);
  if (!m) continue;
  const slot = bySlug.get(slugify(m[1]));
  if (!slot) { console.warn(`skipped ${file}: no photo slot matches that name`); continue; }
  const info = PHOTOS[slot];
  const [rw, rh] = info.ratio.split(':').map(Number);
  const src = path.join(SRC, file);
  const hash = crypto.createHash('sha1').update(VERSION).update(fs.readFileSync(src)).digest('hex');
  const meta = await sharp(src).rotate().metadata();
  const srcW = Math.min(meta.autoOrient?.width ?? meta.width, Math.floor(((meta.autoOrient?.height ?? meta.height) * rw) / rh));
  const top = Math.min(info.width, srcW); // never upscale
  const widths = [...new Set([...STEPS.filter((s) => s < top - 120), top])];
  for (const w of widths) {
    const h = Math.round((w * rh) / rw);
    const outs = FORMATS.map((f) => path.join(OUT, `${slot}-${w}.${EXT[f]}`));
    const key = `${slot}-${w}`;
    if (!force && stamps[key] === hash && outs.every((o) => fs.existsSync(o))) continue;
    jobs.push(async () => {
      const ref = await sharp(src).rotate().resize({ width: w, height: h, fit: 'cover', position: sharp.strategy.attention, kernel: 'lanczos3' }).removeAlpha().png().toBuffer();
      const line = [];
      for (const f of FORMATS) {
        const data = await sharp(ref)[f](ENC[f]).toBuffer();
        fs.writeFileSync(path.join(OUT, `${slot}-${w}.${EXT[f]}`), data);
        line.push(`${EXT[f]} ${Math.round(data.length / 1024)} KB`);
      }
      stamps[key] = hash;
      console.log(`${slot}-${w}  ${line.join('  ')}`);
    });
  }
  const tiny = await sharp(src).rotate().resize({ width: 24, height: Math.round((24 * rh) / rw), fit: 'cover', position: sharp.strategy.attention }).blur(1.2).webp({ quality: 40 }).toBuffer();
  const { dominant } = await sharp(src).stats();
  manifest[slot] = { w: widths, ratio: info.ratio, lqip: `data:image/webp;base64,${tiny.toString('base64')}`, color: `rgb(${dominant.r},${dominant.g},${dominant.b})` };
}
// each encode is single-threaded enough that running one per core is the fastest way through
sharp.concurrency(1);
const t0 = Date.now();
await Promise.all(Array.from({ length: Math.max(1, os.availableParallelism?.() ?? os.cpus().length) }, async () => { while (jobs.length) await jobs.shift()(); }));
fs.writeFileSync(STAMPS, JSON.stringify(stamps, null, 1) + '\n');
if (Date.now() - t0 > 1000) console.log(`encoded in ${Math.round((Date.now() - t0) / 1000)} s`);
fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 1) + '\n');
console.log(`${Object.keys(manifest).length} of ${Object.keys(PHOTOS).length} photo slots have photos`);
