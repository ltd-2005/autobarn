// Thins public/models/foliage.glb in place: meshopt-simplifies every plant to a fraction of its
// triangles. The plants are alpha-cut cards, so the leaf outlines come from the texture; the
// simplifier only merges the bends inside each card. Run once after scripts/pack-foliage.mjs.
// usage: node scripts/thin-foliage.mjs [ratio=0.4] [error=0.02]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplify, dedup, prune, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';

const [ratio = '0.4', error = '0.02'] = process.argv.slice(2);
const FILE = 'public/models/foliage.glb';
await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(FILE);
const tris = () => Object.fromEntries(doc.getRoot().listMeshes().map((m) => [m.getName(), m.listPrimitives().reduce((a, p) => a + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0)]));
// the dry bushes are never planted (the hills stay green), so they leave the file
doc.getRoot().listNodes().filter((n) => n.getName().startsWith('dead_bush')).forEach((n) => n.dispose());
await doc.transform(prune());
const before = tris();
await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: +ratio, error: +error }), dedup(), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
const after = tris();
for (const k of Object.keys(before)) console.log(k.padEnd(12), String(before[k]).padStart(6), '->', after[k]);
await io.write(FILE, doc);
const fs = await import('node:fs');
console.log('wrote', FILE, (fs.statSync(FILE).size / 1024).toFixed(0), 'KB');
