// Prepares the source GLB for the hero: removes the baked shadow plane, splits the
// four wheels into their own nodes pivoted at the hub, converts to Y-up metres with
// the car facing +Z and its wheels resting on y=0, and compresses textures to WebP.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, textureCompress } from '@gltf-transform/functions';
import sharp from 'sharp';

const [src, out] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(src);
const root = doc.getRoot();
const buffer = root.listBuffers()[0];
const S = 1 / 54; // model units -> metres (≈5.2 m long, a 1950s sedan)
const toWorld = ([x, y, z]) => [x * S, z * S, -y * S]; // rotX(-90°) as baked by the node chain

const meshes = root.listMeshes();
const body = meshes.find(m => m.getName().startsWith('Object001'));
const glass = meshes.find(m => m.getName().startsWith('Object002'));
const plane = meshes.find(m => m.getName().startsWith('Plane001'));

function components(prim) {
  const pos = prim.getAttribute('POSITION'), idx = prim.getIndices(), n = pos.getCount();
  const parent = Int32Array.from({ length: n }, (_, i) => i);
  const find = a => { while (parent[a] !== a) a = parent[a] = parent[parent[a]]; return a; };
  const seen = new Map(), p = [0, 0, 0];
  for (let i = 0; i < n; i++) { pos.getElement(i, p); const k = p.map(v => v.toFixed(3)).join(); seen.has(k) ? (parent[find(i)] = find(seen.get(k))) : seen.set(k, i); }
  for (let t = 0; t < idx.getCount(); t += 3) { const a = find(idx.getScalar(t)); parent[find(idx.getScalar(t + 1))] = a; parent[find(idx.getScalar(t + 2))] = a; }
  return Array.from({ length: n }, (_, i) => find(i));
}

// Build a new primitive from a triangle subset, with positions/normals transformed and offset.
function subPrim(prim, triFilter, offset) {
  const idx = prim.getIndices(); const remap = new Map(); const tris = [];
  for (let t = 0; t < idx.getCount(); t += 3) {
    const v = [idx.getScalar(t), idx.getScalar(t + 1), idx.getScalar(t + 2)];
    if (!triFilter(v)) continue;
    for (const i of v) { if (!remap.has(i)) remap.set(i, remap.size); tris.push(remap.get(i)); }
  }
  const np = doc.createPrimitive().setMaterial(prim.getMaterial());
  for (const sem of prim.listSemantics()) {
    const a = prim.getAttribute(sem), size = a.getElementSize();
    const arr = new Float32Array(remap.size * size), e = [];
    for (const [o, i] of remap) {
      a.getElement(o, e);
      let v = e;
      if (sem === 'POSITION') v = toWorld(e).map((c, k) => c - offset[k]);
      else if (sem === 'NORMAL') v = [e[0], e[2], -e[1]];
      else if (sem === 'TANGENT') v = [e[0], e[2], -e[1], e[3]];
      arr.set(v, i * size);
    }
    np.setAttribute(sem, doc.createAccessor().setType(a.getType()).setArray(arr).setBuffer(buffer));
  }
  np.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(tris)).setBuffer(buffer));
  return np;
}

const bprim = body.listPrimitives()[0];
const comp = components(bprim);
const pos = bprim.getAttribute('POSITION');
const groups = new Map(); const p = [0, 0, 0];
for (let i = 0; i < comp.length; i++) { pos.getElement(i, p); const g = groups.get(comp[i]) || { ids: [], min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] }; g.ids.push(i); p.forEach((v, k) => { g.min[k] = Math.min(g.min[k], v); g.max[k] = Math.max(g.max[k], v); }); groups.set(comp[i], g); }
// Wheels: the components touching the ground (lowest z) that are roughly as tall as they are long.
const wheels = [...groups.entries()].filter(([, g]) => g.min[2] < 5 && g.max[2] - g.min[2] > 25).map(([r, g]) => ({ root: r, ...g }));
if (wheels.length !== 4) throw new Error('expected 4 wheels, got ' + wheels.length);

// Ground and centre: wheels rest on y=0, origin centred between the axles.
const wb = wheels.map(w => { const c = [(w.min[0] + w.max[0]) / 2, (w.min[1] + w.max[1]) / 2, (w.min[2] + w.max[2]) / 2]; return { ...w, hub: toWorld(c), radius: ((w.max[1] - w.min[1]) / 2) * S }; });
const groundY = Math.min(...wb.map(w => toWorld([0, 0, w.min[2]])[1]));
const cz = wb.reduce((s, w) => s + w.hub[2], 0) / 4;
const origin = [0, groundY, cz];

const scene = root.listScenes()[0];
for (const n of root.listNodes()) n.dispose();
const car = doc.createNode('Car');
scene.addChild(car);

const wheelRoots = new Set(wb.map(w => w.root));
const bodyMesh = doc.createMesh('Body');
bodyMesh.addPrimitive(subPrim(bprim, v => !wheelRoots.has(comp[v[0]]), origin));
for (const gp of glass.listPrimitives()) bodyMesh.addPrimitive(subPrim(gp, () => true, origin));
car.addChild(doc.createNode('Body').setMesh(bodyMesh));

const info = [];
for (const w of wb) {
  const hub = w.hub.map((c, k) => c - origin[k]);
  const name = 'Wheel_' + (hub[2] > 0 ? 'F' : 'R') + (hub[0] > 0 ? 'L' : 'R');
  const m = doc.createMesh(name);
  m.addPrimitive(subPrim(bprim, v => comp[v[0]] === w.root, w.hub));
  car.addChild(doc.createNode(name).setMesh(m).setTranslation(hub));
  info.push({ name, hub: hub.map(v => +v.toFixed(4)), radius: +w.radius.toFixed(4) });
}
body.dispose(); glass.dispose(); plane.dispose();

await doc.transform(
  prune(), dedup(),
  textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 82, resize: [2048, 2048] }),
);
// Metallic-roughness and occlusion don't need 2K on screen.
for (const t of root.listTextures()) {
  const used = root.listMaterials().some(m => m.getMetallicRoughnessTexture() === t);
  if (used) t.setImage(await sharp(Buffer.from(t.getImage())).resize(1024, 1024).webp({ quality: 80 }).toBuffer());
}
await io.write(out, doc);
console.log(JSON.stringify(info, null, 1));
