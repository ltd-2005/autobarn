import { NodeIO } from '@gltf-transform/core';
const io = new NodeIO();
const doc = await io.read(process.argv[2]);
for (const mesh of doc.getRoot().listMeshes()) {
  for (const prim of mesh.listPrimitives()) {
    const pos = prim.getAttribute('POSITION'); const idx = prim.getIndices();
    const n = pos.getCount(); const parent = new Int32Array(n).map((_, i) => i);
    const find = (a) => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
    // weld by position too
    const key = new Map(); const p=[0,0,0];
    for (let i=0;i<n;i++){ pos.getElement(i,p); const k=p.map(v=>v.toFixed(3)).join(','); if(key.has(k)) parent[find(i)]=find(key.get(k)); else key.set(k,i);}
    const ic = idx ? idx.getCount() : n;
    for (let t = 0; t < ic; t += 3) { const a=find(idx.getScalar(t)),b=find(idx.getScalar(t+1)),c=find(idx.getScalar(t+2)); parent[b]=a; parent[find(c)]=a; }
    const comps = new Map();
    for (let i=0;i<n;i++){ const r=find(i); pos.getElement(i,p); let c=comps.get(r); if(!c){c={n:0,min:[...p],max:[...p]};comps.set(r,c);} c.n++; for(let k=0;k<3;k++){c.min[k]=Math.min(c.min[k],p[k]);c.max[k]=Math.max(c.max[k],p[k]);} }
    console.log(mesh.getName(), 'verts', n, 'tris', ic/3, 'components', comps.size, 'material', prim.getMaterial()?.getName());
    [...comps.values()].sort((a,b)=>b.n-a.n).forEach(c=>console.log('  ',c.n, c.min.map(v=>v.toFixed(1)).join(','),' | ',c.max.map(v=>v.toFixed(1)).join(',')));
  }
}
for (const m of doc.getRoot().listMaterials()) console.log(m.getName(), m.getAlphaMode(), m.getBaseColorTexture()?.getURI?.(), m.getBaseColorTexture()?.getSize(), m.getNormalTexture()?.getSize(), m.getMetallicRoughnessTexture()?.getSize(), m.getEmissiveTexture()?.getSize(), m.getOcclusionTexture()?.getSize());
for (const t of doc.getRoot().listTextures()) console.log('tex', t.getName(), t.getMimeType(), t.getSize(), t.getImage().byteLength);
