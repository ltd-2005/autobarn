// The far landscape behind the hill: three ranges of forested mountains, mid-distance
// hills with spruce lines and a barn, better trees and wildflowers on the verges.
// Everything is built once; nothing here animates, so it only costs frames while the
// car is moving. The ranges, their forests and the canopy textures are computed in a worker
// (world-data.js); this file wraps that data in meshes and textures.
import * as THREE from 'three';
import { height, roadX, roadDist, noise, ROAD_HALF } from './terrain.js';
import { mulberry } from './world-data.js';

export { mulberry };

// Canopy normal map and its shade map, from the worker's pixels.
function canopyTextures({ size: s, normal, shade }) {
  const tex = (data) => {
    const cv = document.createElement('canvas'); cv.width = cv.height = s;
    const ctx = cv.getContext('2d'), img = ctx.createImageData(s, s); img.data.set(data); ctx.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    return t;
  };
  const t = tex(normal), sh = tex(shade); sh.colorSpace = THREE.NoColorSpace;
  t.shade = sh;
  return t;
}

// Material for the ranges: lit normally, then mixed toward the CSS sky behind it by a
// per-vertex "air" amount. The mix happens in output (sRGB) space against the same
// gradient the .sky element paints, so the feet of the ranges melt into the real sky.
const sky = { uSkyTop: { value: new THREE.Color() }, uSkyMid: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() }, uH: { value: 900 } };
const srgb = (h) => new THREE.Color().setStyle(h, THREE.NoColorSpace);
function rangeMaterial(normalMap, uvScale) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, fog: false, normalMap, map: normalMap.shade, normalScale: new THREE.Vector2(1.4, 1.4) });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, sky);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float air;\nvarying float vAir;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>\nvNormalMapUv = vec2(position.x, position.y * 1.6 + position.z * 0.12) * ${uvScale.toFixed(5)};\nvMapUv = vNormalMapUv;\nvAir = air;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uSkyTop, uSkyMid, uHaze;\nuniform float uH;\nvarying float vAir;')
      .replace('#include <dithering_fragment>', `
        // .sky: inset -4%, gradient top 0%, mid 35%, haze 50%
        float t = clamp(((1.0 - gl_FragCoord.y / uH) + 0.04) / 1.08, 0.0, 1.0);
        vec3 bg = t < 0.35 ? mix(uSkyTop, uSkyMid, t / 0.35) : mix(uSkyMid, uHaze, clamp((t - 0.35) / 0.15, 0.0, 1.0));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, bg, vAir);
        #include <dithering_fragment>`);
  };
  return m;
}

// One range: the worker's heightfield strip as a mesh.
function rangeMesh(scene, r, normalMap) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(r.pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(r.col, 3));
  g.setAttribute('air', new THREE.BufferAttribute(r.air, 1));
  g.setIndex(new THREE.BufferAttribute(r.idx, 1));
  g.setAttribute('normal', new THREE.BufferAttribute(r.normal, 3));
  const mesh = new THREE.Mesh(g, rangeMaterial(normalMap, 1 / (r.D * 0.11)));
  mesh.matrixAutoUpdate = false; mesh.updateMatrix();
  scene.add(mesh);
}

// Forest on a range: instanced spruces and round crowns standing on its heightfield, so the
// slopes read as wooded hills up to the ridgelines. Trees are scaled with distance (each one
// covers roughly the same few dozen pixels) and take the same sky mix as the slope under them.
const treeShader = (m) => {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, sky);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float air;\nvarying float vAir;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAir = air;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uSkyTop, uSkyMid, uHaze;\nuniform float uH;\nvarying float vAir;')
      .replace('#include <dithering_fragment>', `
        float t = clamp(((1.0 - gl_FragCoord.y / uH) + 0.04) / 1.08, 0.0, 1.0);
        vec3 bg = t < 0.35 ? mix(uSkyTop, uSkyMid, t / 0.35) : mix(uSkyMid, uHaze, clamp((t - 0.35) / 0.15, 0.0, 1.0));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, bg, vAir);
        #include <dithering_fragment>`);
  };
  return m;
};
// Far trees are a few dozen pixels tall, so they are as cheap as a silhouette allows:
// a spruce is two stacked open cones (9 triangles), a crown a lumpy octahedron (8).
function farSpruce() {
  const parts = [];
  [[0.42, 0.7, 5, 0.38], [0.28, 0.6, 4, 0.82]].forEach(([r, h, seg, y]) => { const g = new THREE.ConeGeometry(r, h, seg, 1, true); g.translate(0, y, 0); parts.push(g); });
  return merge(parts);
}
function farCrown() {
  const g = new THREE.OctahedronGeometry(0.55, 0), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(0.85 + 0.3 * noise(v.x * 4 + 3, v.y * 4 + v.z * 3)); v.y = v.y * 0.8 + 0.42; p.setXYZ(i, v.x, v.y, v.z); }
  return g; // already non-indexed: faces stay flat
}
function forestMeshes(scene, kinds) {
  const geos = [farSpruce(), farCrown()];
  kinds.forEach(({ count, mats, cols, air }, kind) => {
    if (!count) return;
    const mesh = new THREE.InstancedMesh(geos[kind], treeShader(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, fog: false, flatShading: true })), count);
    mesh.instanceMatrix.array.set(mats);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(cols, 3);
    mesh.geometry = mesh.geometry.clone();
    mesh.geometry.setAttribute('air', new THREE.InstancedBufferAttribute(air, 1));
    mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
    scene.add(mesh);
  });
}

export function mountains(scene, { colors = {}, data } = {}) {
  sky.uSkyTop.value.copy(srgb(colors.top || '#93bdd2')); sky.uSkyMid.value.copy(srgb(colors.mid || '#cddde1')); sky.uHaze.value.copy(srgb(colors.haze || '#e9d8bf'));
  const canopy = canopyTextures(data.canopy);
  // far to near, so the nearer ranges draw over the farther ones; then every range's forest
  data.mountains.ranges.forEach((r) => rangeMesh(scene, r, canopy));
  data.mountains.forests.forEach((f) => forestMeshes(scene, f));
  // the shader needs the drawing-buffer height to find where each pixel sits on the sky
  return { setHeight(h) { sky.uH.value = h; } };
}

// Spruce: three stacked, slightly drooping open cones merged into one geometry (18 triangles).
// No trunk: the lowest skirt hides it at the 40 m and more these trees stand from the camera.
function spruceGeometry() {
  const parts = [];
  for (let k = 0; k < 3; k++) {
    const r = 0.95 - k * 0.24, h = 1.4 - k * 0.2, g = new THREE.ConeGeometry(r, h, 6, 1, true);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, p.getY(i) - 0.12 * Math.sin(i * 1.7)); // ragged skirt
    g.translate(0, 0.62 + k * 0.78, 0); parts.push(g);
  }
  return merge(parts);
}
function merge(geos) {
  let n = 0; geos.forEach((g) => { g = g.toNonIndexed ? g : g; n += (g.index ? g.index.count : g.attributes.position.count); });
  const pos = new Float32Array(n * 3); let o = 0;
  for (const g0 of geos) { const g = g0.index ? g0.toNonIndexed() : g0; pos.set(g.attributes.position.array, o); o += g.attributes.position.array.length; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.computeVertexNormals();
  return g;
}

// Lumpy deciduous crown: a subdivided sphere pushed in and out by noise (180 triangles, was 320).
function crownGeometry(seed) {
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = noise(v.x * 2.2 + seed, v.y * 2.2 + v.z * 1.3) * 0.5 + noise(v.x * 5.1, v.z * 5.1 + seed) * 0.25;
    v.multiplyScalar(0.7 + n * 0.75 + (Math.sin(i * 12.9898) * 0.5 + 0.5) * 0.12); v.y *= 0.82;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

// Mid-distance tree lines on the hills, near trees by the road, and a barn on the far field.
export function trees(scene, { lowPower = false } = {}) {
  const rnd = mulberry(5), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), tint = new THREE.Color();
  // spruce lines along the fields' far edges, thinning out into the haze
  const spruce = new THREE.InstancedMesh(spruceGeometry(), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true }), lowPower ? 1500 : 3400);
  let n = 0;
  const bands = [[-44, 70, 0.7], [-62, 100, 1], [-88, 140, 1], [-120, 180, 1], [-160, 230, 1], [-205, 280, 1]];
  for (const [zc, half, dens] of bands) {
    const count = Math.round(spruce.count / bands.length);
    for (let t = 0; t < count * 3 && n < spruce.count; t++) {
      const x = (rnd() - 0.5) * 2 * half, z = zc + (noise(x * 0.05, zc) - 0.5) * 16 + (rnd() - 0.5) * 14;
      if (Math.hypot(x + 46, z + 118) < 16) continue; // the barn yard stays open
      if (Math.abs(roadDist(x, z)) < ROAD_HALF + 6) continue;
      if (noise(x * 0.04 + zc, 3) < 0.22 || rnd() > dens) continue; // a few clearings between the stands
      const h = 4 + rnd() * 5 + (-zc - 60) * 0.03;
      p.set(x, height(x, z) - 0.3, z); q.setFromAxisAngle(up, rnd() * 6.28); s.set(h * 0.32 * (0.8 + rnd() * 0.4), h * 0.3, h * 0.32 * (0.8 + rnd() * 0.4));
      spruce.setMatrixAt(n, m.compose(p, q, s));
      spruce.setColorAt(n, tint.setHSL(0.3 + rnd() * 0.06, 0.3 + rnd() * 0.12, 0.1 + rnd() * 0.06));
      n++;
    }
  }
  spruce.count = n; spruce.castShadow = false; spruce.receiveShadow = true;
  spruce.instanceMatrix.needsUpdate = true;
  scene.add(spruce);

  // deciduous trees nearer the road: trunk plus 4-7 lumpy crowns, all in full summer green
  const crowns = [crownGeometry(1), crownGeometry(7)];
  const cmat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, flatShading: true });
  const CAP = lowPower ? 420 : 760;
  const blobs = crowns.map((g) => new THREE.InstancedMesh(g, cmat, CAP));
  const trunkGeo = new THREE.CylinderGeometry(0.1, 0.2, 1, 5, 1, true); trunkGeo.translate(0, 0.5, 0);
  const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: '#4d3c2f', roughness: 1 }), 220);
  const bn = [0, 0]; let tn = 0;
  const spots = [[-26, -40], [-31, -46], [-19, -52], [24, -42], [30, -48], [40, -38], [-44, -38], [16, -56], [48, -46], [-52, -50], [-8, -64], [56, -58], [-64, -56], [6, -70]];
  // more stands across the slopes, so no hillside is left bare
  for (let t = 0; t < 400 && spots.length < (lowPower ? 90 : 170); t++) {
    const x = (rnd() - 0.5) * 220, z = -32 - rnd() * 90;
    if (Math.abs(roadDist(x, z)) < ROAD_HALF + 7 || Math.hypot(x + 46, z + 118) < 18) continue;
    spots.push([x, z]);
  }
  const autumn = ['#3f6a2a', '#4f7d2e', '#2f5a24', '#5a8a34', '#46702a', '#38612a'];
  for (const [x, z] of spots) {
    const sc = 1.5 + rnd() * 1.1, y = height(x, z), lean = (rnd() - 0.5) * 0.12;
    trunks.setMatrixAt(tn++, m.compose(p.set(x, y - 0.2, z), q.setFromEuler(new THREE.Euler(lean, 0, lean)), s.set(sc * 0.55, sc * 1.6, sc * 0.55)));
    const leafCol = autumn[(rnd() * autumn.length) | 0], parts = 4 + ((rnd() * 4) | 0);
    for (let k = 0; k < parts; k++) {
      const a = rnd() * 6.28, r = sc * (0.2 + rnd() * 0.45), w = k % 2;
      if (bn[w] >= CAP) continue;
      p.set(x + Math.cos(a) * r, y + sc * (1.55 + rnd() * 0.75), z + Math.sin(a) * r);
      q.setFromEuler(new THREE.Euler(rnd() * 0.5, rnd() * 6.28, rnd() * 0.5));
      const cs = sc * (0.55 + rnd() * 0.35); s.set(cs, cs * (0.8 + rnd() * 0.3), cs);
      blobs[w].setMatrixAt(bn[w], m.compose(p, q, s));
      blobs[w].setColorAt(bn[w]++, tint.set(leafCol).offsetHSL((rnd() - 0.5) * 0.03, 0, (rnd() - 0.5) * 0.08));
    }
  }
  // these stand 30 m and more up the hill, well outside the sun's shadow box around the car,
  // so they skip the shadow pass (it used to draw all of them a second time for nothing)
  blobs.forEach((b, i) => { b.count = bn[i]; b.castShadow = false; b.receiveShadow = true; scene.add(b); });
  trunks.count = tn; trunks.castShadow = false; scene.add(trunks);

  barn(scene, -46, -118);
}

// A red barn with a grey roof and a silo, small on the far field.
function barn(scene, x, z) {
  const g = new THREE.Group(), y = height(x, z);
  const red = new THREE.MeshStandardMaterial({ color: '#8a3324', roughness: 0.9 }), roof = new THREE.MeshStandardMaterial({ color: '#5b5d5a', roughness: 0.7, metalness: 0.2 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(6, 3.2, 9), red); body.position.y = 1.6;
  const shape = new THREE.Shape(); shape.moveTo(-3.3, 0); shape.lineTo(-2.4, 1.3); shape.lineTo(0, 2.3); shape.lineTo(2.4, 1.3); shape.lineTo(3.3, 0); shape.lineTo(-3.3, 0);
  const rg = new THREE.ExtrudeGeometry(shape, { depth: 9.6, bevelEnabled: false }); rg.translate(0, 3.2, -4.8);
  const r = new THREE.Mesh(rg, roof);
  const door = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.4), new THREE.MeshStandardMaterial({ color: '#e7dcc8', roughness: 1 })); door.position.set(0, 1.2, 4.51);
  const silo = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 7.5, 16), new THREE.MeshStandardMaterial({ color: '#a9a69c', roughness: 0.8 })); silo.position.set(4.6, 3.75, -2);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(1.3, 16, 8, 0, 6.29, 0, 1.57), roof); cap.position.set(4.6, 7.5, -2);
  g.add(body, r, door, silo, cap);
  g.position.set(x, y - 0.2, z); g.rotation.y = 0.5;
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
  scene.add(g);
}

// Wildflowers on the verges: goldenrod spikes, asters and Queen Anne's lace, instanced.
export function flowers(scene, { density = 1 } = {}) {
  const rnd = mulberry(31), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), tint = new THREE.Color();
  const head = new THREE.IcosahedronGeometry(1, 0);
  const stem = new THREE.CylinderGeometry(0.006, 0.008, 1, 3, 1, true); stem.translate(0, 0.5, 0); // open: 6 triangles
  const N = Math.round(2600 * density);
  const heads = new THREE.InstancedMesh(head, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 }), N);
  const stems = new THREE.InstancedMesh(stem, new THREE.MeshStandardMaterial({ color: '#6a6f3a', roughness: 1 }), N);
  const kinds = [['#d9a92a', 0.035, 0.6, 2.4], ['#9a8bc4', 0.022, 0.45, 1], ['#efe9d8', 0.04, 0.55, 0.5], ['#c9a43a', 0.03, 0.4, 2]];
  let n = 0;
  for (let t = 0; t < N * 5 && n < N; t++) {
    const z = -28 + rnd() * 36, x = roadX(Math.min(z, 12)) + (rnd() - 0.5) * 34, d = Math.abs(roadDist(x, z));
    if (d < ROAD_HALF + 0.35) continue;
    if (noise(x * 0.3, z * 0.3) < 0.48) continue; // flowers grow in patches
    const [col, r, hgt, stretch] = kinds[(rnd() * kinds.length) | 0];
    const h = hgt * (0.7 + rnd() * 0.6), y = height(x, z) - 0.02;
    stems.setMatrixAt(n, m.compose(p.set(x, y, z), q.setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.25, 0, (rnd() - 0.5) * 0.25)), s.set(1, h, 1)));
    const tilt = new THREE.Euler((rnd() - 0.5) * 0.25, 0, (rnd() - 0.5) * 0.25);
    const tip = new THREE.Vector3(0, h, 0).applyEuler(tilt);
    heads.setMatrixAt(n, m.compose(p.set(x + tip.x, y + tip.y, z + tip.z), q.setFromEuler(tilt), s.set(r, r * stretch, r)));
    heads.setColorAt(n, tint.set(col).offsetHSL(0, 0, (rnd() - 0.5) * 0.1));
    n++;
  }
  heads.count = stems.count = n; heads.frustumCulled = stems.frustumCulled = false;
  heads.receiveShadow = stems.receiveShadow = true;
  scene.add(stems, heads);
}

// Real plant models on the verges (ferns, grass clumps and small flowers, from
// models/foliage.glb, see scripts/pack-foliage.mjs). Each kind is instanced; a tint per instance
// pulls the colours toward the green summer field. A shared uniform sways the tops a little while
// the scene is rendering anyway (the car moving, the pointer moving); nothing renders just for it.
export function foliage(scene, gltf, { lowPower = false } = {}) {
  const rnd = mulberry(53), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), tint = new THREE.Color();
  const time = { value: 0 };
  const parts = {};
  gltf.scene.traverse((o) => { if (o.isMesh) (parts[o.parent?.name && o.parent.name !== 'foliage' ? o.parent.name : o.name] ||= []).push(o); });
  const kinds = {
    fern_a: { h: [0.45, 0.8], n: 60, hue: [-0.01, 0.02], shadow: true },
    fern_b: { h: [0.4, 0.7], n: 60, hue: [-0.01, 0.02], shadow: true },
    fern_c: { h: [0.35, 0.55], n: 40, hue: [0, 0.03] },
    fern_d: { h: [0.3, 0.5], n: 18, hue: [0, 0.03] },
    grass_1: { h: [0.3, 0.5], n: 70, golden: true },
    grass_2: { h: [0.35, 0.7], n: 140, golden: true },
    grass_3: { h: [0.35, 0.7], n: 140, golden: true },
    grass_4: { h: [0.3, 0.6], n: 120, golden: true },
    grass_5: { h: [0.4, 0.75], n: 120, golden: true },
    grass_6: { h: [0.3, 0.55], n: 110, golden: true },
    flower_a_1: { h: [0.16, 0.26], n: 50, far: true }, flower_a_3: { h: [0.16, 0.26], n: 40, far: true },
    flower_b_2: { h: [0.08, 0.13], n: 30, far: true }, flower_b_4: { h: [0.08, 0.13], n: 30, far: true },
    flower_c_1: { h: [0.22, 0.34], n: 50, far: true }, flower_c_3: { h: [0.22, 0.34], n: 50, far: true },
  };
  const out = [];
  for (const [name, k] of Object.entries(kinds)) {
    const meshes = parts[name]; if (!meshes) continue;
    const N = Math.round(k.n * (lowPower ? 0.5 : 1));
    const mats = [];
    for (let i = 0; i < N * 6 && mats.length < N; i++) {
      // most plants hug the verges; a few wander into the field
      const z = -34 + rnd() ** 0.7 * 44, side = rnd() < 0.5 ? -1 : 1;
      const off = ROAD_HALF + 0.35 + (rnd() < 0.75 ? rnd() ** 1.6 * 4.5 : rnd() * 16);
      const x = roadX(Math.min(z, 12)) + side * off, d = Math.abs(roadDist(x, z));
      if (d < ROAD_HALF + 0.3) continue;
      const h = k.h[0] + rnd() * (k.h[1] - k.h[0]);
      // close to the lens only low plants, so nothing big walls off the car
      if ((z > 4 && h > 0.6) || (k.far && z > 1)) continue;
      if (noise(x * 0.22 + name.length, z * 0.22) < 0.38) continue; // clumps, not an even carpet
      p.set(x, height(x, z) - 0.03, z);
      q.setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.12, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.12));
      s.setScalar(h);
      mats.push(m.clone().compose(p, q, s));
    }
    for (const src of meshes) {
      const mat = src.material.clone();
      mat.alphaTest = 0.5; mat.transparent = false; mat.side = THREE.DoubleSide; mat.roughness = 1; mat.metalness = 0;
      if (mat.map) mat.map.anisotropy = 4;
      mat.onBeforeCompile = (sh) => {
        sh.uniforms.uTime = time;
        sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          vec4 wp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float sway = sin(uTime * 1.3 + wp.x * 0.7 + wp.z * 0.5) * 0.06 + sin(uTime * 2.9 + wp.z) * 0.02;
          transformed.x += sway * position.y * position.y;`);
      };
      const im = new THREE.InstancedMesh(src.geometry, mat, mats.length);
      mats.forEach((mm, i) => {
        im.setMatrixAt(i, mm);
        if (k.golden) im.setColorAt(i, tint.setHSL(0.26 + rnd() * 0.05, 0.6 + rnd() * 0.2, 0.56 + rnd() * 0.12));
        else if (k.hue) im.setColorAt(i, tint.setHSL(0.27 + k.hue[0] + rnd() * (k.hue[1] - k.hue[0]), 0.55, 0.62 + rnd() * 0.12)); // ferns pulled to a fresh green
        else im.setColorAt(i, tint.setRGB(1, 1, 1));
      });
      im.castShadow = !!k.shadow && !lowPower; im.receiveShadow = true; im.frustumCulled = false;
      scene.add(im); out.push(im);
    }
  }
  return { update(t) { time.value = t; }, count: out.reduce((a, b) => a + b.count, 0) };
}
