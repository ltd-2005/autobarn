// Lighter copies of the car for phones and other low-power devices: the same model with every texture at
// most 1024 square, and the restored car's repaint at 1024 (colour) and 512 (masks, normals).
// On a phone the car is a few hundred CSS pixels wide, so the 2048 textures were mostly download and GPU memory.
// usage: node scripts/make-lite.mjs   (after pack-car.mjs / make-new-car.mjs)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';

const M = 'public/models/';
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(M + 'car.glb');
const root = doc.getRoot();
const normals = new Set(root.listMaterials().map((m) => m.getNormalTexture()).filter(Boolean));
for (const t of root.listTextures()) {
  const src = Buffer.from(t.getImage());
  const { width } = await sharp(src).metadata();
  const n = normals.has(t), w = Math.min(width, 1024);
  if (w === width) { console.log(t.getName() || 'texture', width, 'kept'); continue; }
  const out = await sharp(src).resize(w, w, { kernel: 'lanczos3' }).webp(n ? { quality: 92 } : { quality: 90, smartSubsample: true }).toBuffer();
  t.setImage(new Uint8Array(out)).setMimeType('image/webp');
  console.log(t.getName() || 'texture', width, '->', w, Math.round(out.length / 1024) + 'KB');
}
await io.write(M + 'car-lite.glb', doc);
console.log('car-lite.glb', Math.round((await sharp.cache(false), (await import('node:fs')).statSync(M + 'car-lite.glb').size) / 1024) + 'KB');

const lite = (name, w, opts) => sharp(M + name + '.webp').resize(w, w, { kernel: 'lanczos3' }).webp(opts).toFile(M + name + '-lite.webp');
await lite('car-new', 1024, { quality: 90 });
await lite('car-new-mr', 512, { lossless: true });
await lite('car-new-n', 512, { quality: 92 });
console.log('wrote car-new*-lite.webp');
