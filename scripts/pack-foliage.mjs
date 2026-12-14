// Packs the three foliage downloads into one small file for the hero: public/models/foliage.glb.
// Each kept plant becomes one node named after its kind, baked to unit height, centred on x/z,
// standing on y = 0, so the scene can scale and scatter it freely. Only the base colour (with alpha)
// is kept, at 512 px WebP; normal and roughness maps are dropped, they don't read at hero distance.
// Geometry is meshopt-compressed. Credits go into asset.extras (all three are CC BY 4.0).
// usage: node scripts/pack-foliage.mjs <some_foliage.glb> <florida_foliage.glb> <stylized_foliage.glb>
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRMaterialsUnlit } from '@gltf-transform/extensions';
import { dedup, prune, weld, textureCompress, meshopt, metalRough, transformMesh, getBounds, mergeDocuments, unpartition, simplify } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

const [some, florida, stylized] = process.argv.slice(2);
const OUT = 'public/models/foliage.glb';
await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

// source file -> { new name: node name prefix in the download }
const PICK = [
  [some, {
    dead_bush_1: 'SM_DeadBush_01_', dead_bush_2: 'SM_DeadBush_02_',
    fern_a: 'SM_Fern_01_', fern_b: 'SM_Fern_02_',
    grass_1: 'SM_Grass_01_', grass_2: 'SM_Grass_02_', grass_3: 'SM_Grass_03_', grass_4: 'SM_Grass_04_', grass_5: 'SM_Grass_05_', grass_6: 'SM_Grass_06_',
  }],
  [florida, { fern_c: 'mat:fern', fern_d: 'mat:fern1' }], // the palms are left out: wrong place for Vermont
  [stylized, {
    flower_a_1: 'FlowerA_01_Flowers_01', flower_a_3: 'FlowerA_02.002_Flowers_03', flower_b_2: 'FlowerB_01.001_Flowers_02',
    flower_b_4: 'FlowerB_02.003_Flowers_04', flower_c_1: 'FlowerC_01_Flowers_01', flower_c_3: 'FlowerC_03.002_Flowers_03',
  }],
];

const credits = [];
let out = null;
for (const [file, pick] of PICK) {
  const doc = await io.read(file);
  const root = doc.getRoot();
  credits.push(root.getAsset().extras);
  if (root.listExtensionsUsed().some((e) => e.extensionName === 'KHR_materials_pbrSpecularGlossiness')) await doc.transform(metalRough()); // the Florida set uses spec-gloss; converts it to a plain base colour
  const scene = doc.createScene('foliage');
  const keep = new Set();
  for (const [name, prefix] of Object.entries(pick)) {
    const src = root.listNodes().find((n) => n.getMesh() && (prefix.startsWith('mat:') ? n.getMesh().listPrimitives()[0].getMaterial()?.getName() === prefix.slice(4) : n.getName().startsWith(prefix)));
    if (!src) throw new Error(`no node ${prefix} in ${file}`);
    const mesh = src.getMesh().clone().setName(name);
    transformMesh(mesh, src.getWorldMatrix());
    const tmp = doc.createNode('tmp').setMesh(mesh);
    const b = getBounds(tmp);
    const h = b.max[1] - b.min[1], cx = (b.max[0] + b.min[0]) / 2, cz = (b.max[2] + b.min[2]) / 2, s = 1 / h;
    transformMesh(mesh, [s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, -cx * s, -b.min[1] * s, -cz * s, 1]);
    tmp.dispose();
    for (const p of mesh.listPrimitives()) {
      const m = p.getMaterial().clone().setName(name);
      m.setNormalTexture(null).setMetallicRoughnessTexture(null).setOcclusionTexture(null).setEmissiveTexture(null);
      m.setAlphaMode('MASK').setAlphaCutoff(0.5).setDoubleSided(true).setMetallicFactor(0).setRoughnessFactor(1);
      m.listExtensions().forEach((e) => m.setExtension(e.extensionName, null));
      p.setMaterial(m);
      ['TANGENT', 'COLOR_0', 'TEXCOORD_1', 'NORMAL'].forEach((a) => a !== 'NORMAL' && p.setAttribute(a, null));
    }
    scene.addChild(doc.createNode(name).setMesh(mesh));
    keep.add(name);
  }
  root.listScenes().forEach((s) => s !== scene && s.dispose());
  root.listNodes().forEach((n) => { if (!keep.has(n.getName()) || n.getParentNode()) n.dispose(); });
  root.listExtensionsUsed().forEach((e) => e.dispose());
  await doc.transform(prune());
  if (!out) out = doc; else mergeDocuments(out, doc);
}

const root = out.getRoot();
const scenes = root.listScenes();
scenes.slice(1).forEach((s) => { s.listChildren().forEach((n) => scenes[0].addChild(n)); s.dispose(); });
root.setDefaultScene(scenes[0]);
root.getAsset().extras = {
  title: 'Hillside Garage foliage (packed)',
  license: 'CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)',
  sources: credits,
};
await out.transform(
  unpartition(),
  weld(),
  simplify({ simplifier: MeshoptSimplifier, ratio: 0.6, error: 0.004 }),
  dedup(),
  prune(),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], quality: 82 }),
  meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
);
await io.write(OUT, out);
const fs = await import('node:fs');
console.log('wrote', OUT, (fs.statSync(OUT).size / 1024).toFixed(0), 'KB;', root.listMeshes().length, 'meshes,', root.listTextures().length, 'textures');
