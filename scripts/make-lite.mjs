// Lighter copies of the car, from the full one:
//   -lite (phones and other low-power devices, "1/10"): car textures at most 1024 square, the restored car's
//         repaint at 1024 (colour) and 512 (masks, normals). On a phone the car is a few hundred CSS pixels wide.
//   -mid  (the laptop/desktop default, "7.5/10", three quarters of the way from lite to full): car textures at
//         most 1536, repaint at 1536 (colour) and 896 (masks, normals).
// The full car (2048 textures) still loads with ?quality=3.
// usage: node scripts/make-lite.mjs   (after pack-car.mjs / make-new-car.mjs)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import { statSync } from 'node:fs';

const M = 'public/models/';
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

const TIERS = [
  { name: 'lite', car: 1024, base: 1024, masks: 512 },
  { name: 'mid', car: 1536, base: 1536, masks: 896 },
];

for (const tier of TIERS) {
  const doc = await io.read(M + 'car.glb');
  const root = doc.getRoot();
  const normals = new Set(root.listMaterials().map((m) => m.getNormalTexture()).filter(Boolean));
  for (const t of root.listTextures()) {
    const src = Buffer.from(t.getImage());
    const { width } = await sharp(src).metadata();
    const n = normals.has(t), w = Math.min(width, tier.car);
    if (w === width) { console.log(tier.name, t.getName() || 'texture', width, 'kept'); continue; }
    const out = await sharp(src).resize(w, w, { kernel: 'lanczos3' }).webp(n ? { quality: 92 } : { quality: 90, smartSubsample: true }).toBuffer();
    t.setImage(new Uint8Array(out)).setMimeType('image/webp');
    console.log(tier.name, t.getName() || 'texture', width, '->', w, Math.round(out.length / 1024) + 'KB');
  }
  const file = `car-${tier.name}.glb`;
  await io.write(M + file, doc);
  console.log(file, Math.round(statSync(M + file).size / 1024) + 'KB');

  const small = (name, w, opts) => sharp(M + name + '.webp').resize(w, w, { kernel: 'lanczos3' }).webp(opts).toFile(M + `${name}-${tier.name}.webp`);
  await small('car-new', tier.base, { quality: 90 });
  await small('car-new-mr', tier.masks, { lossless: true });
  await small('car-new-n', tier.masks, { quality: 92 });
  console.log(`wrote car-new*-${tier.name}.webp`);
}
