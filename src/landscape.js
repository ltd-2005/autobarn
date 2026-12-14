// The far landscape behind the hill: three ranges of forested mountains, mid-distance
// hills with spruce lines and a barn, better trees and wildflowers on the verges.
// Everything is built once; nothing here animates, so it only costs frames while the
// car is moving.
import * as THREE from 'three';
import { height, roadX, roadDist, noise, ROAD_HALF } from './terrain.js';

export function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Ridged multifractal with a little domain warp: sharp crests, soft valleys.
function ridged(x, z, oct, seed) {
  const wx = x + 0.6 * (noise(x * 0.5 + seed, z * 0.5) - 0.5), wz = z + 0.6 * (noise(x * 0.5, z * 0.5 + seed) - 0.5);
  let sum = 0, amp = 1, f = 1, w = 1, norm = 0;
  for (let o = 0; o < oct; o++) {
    let n = 1 - Math.abs(2 * noise(wx * f + seed * 3.1 + o * 11.7, wz * f - o * 5.3) - 1);
    n *= n; n *= w; w = Math.min(1, n * 1.6);
    sum += n * amp; norm += amp; amp *= 0.52; f *= 2.03;
  }
  return sum / norm;
}

// Tree-crown bumps as a normal map: reads as forest canopy on the near range.
function canopyNormal() {
  const s = 256, h = new Float32Array(s * s), rnd = mulberry(21);
  for (let i = 0; i < 2600; i++) {
    const cx = rnd() * s, cy = rnd() * s, r = 3 + rnd() * 4;
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      const d = Math.hypot(x, y) / r; if (d > 1) continue;
      const px = (((cx + x) | 0) % s + s) % s, py = (((cy + y) | 0) % s + s) % s;
      h[py * s + px] = Math.max(h[py * s + px], r * 0.35 * Math.sqrt(1 - d * d));
    }
  }
  const cv = document.createElement('canvas'); cv.width = cv.height = s;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(s, s);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const l = h[y * s + ((x - 1 + s) % s)], r = h[y * s + ((x + 1) % s)];
    const u = h[((y - 1 + s) % s) * s + x], d = h[((y + 1) % s) * s + x];
    const nx = (l - r) * 0.9, ny = (u - d) * 0.9, n = Math.hypot(nx, ny, 1), i = (y * s + x) * 4;
    img.data[i] = (nx / n * 0.5 + 0.5) * 255; img.data[i + 1] = (ny / n * 0.5 + 0.5) * 255; img.data[i + 2] = (1 / n * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  // shade: deep gaps between crowns, crowns lit from above, so the slope reads as treetops
  const cv2 = document.createElement('canvas'); cv2.width = cv2.height = s;
  const ctx2 = cv2.getContext('2d'), img2 = ctx2.createImageData(s, s);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const v = h[y * s + x], up = h[((y - 1 + s) % s) * s + x], i = (y * s + x) * 4;
    const l = v <= 0 ? 0.42 : Math.min(1.12, 0.62 + v * 0.16 + (v - up) * 0.25);
    img2.data[i] = img2.data[i + 1] = img2.data[i + 2] = Math.min(255, l * 228); img2.data[i + 3] = 255;
  }
  ctx2.putImageData(img2, 0, 0);
  const sh = new THREE.CanvasTexture(cv2); sh.wrapS = sh.wrapT = THREE.RepeatWrapping; sh.anisotropy = 8; sh.colorSpace = THREE.NoColorSpace;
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
        // .sky: inset -4%, gradient top 0%, mid 42%, haze 70%
        float t = clamp(((1.0 - gl_FragCoord.y / uH) + 0.04) / 1.08, 0.0, 1.0);
        vec3 bg = t < 0.42 ? mix(uSkyTop, uSkyMid, t / 0.42) : mix(uSkyMid, uHaze, clamp((t - 0.42) / 0.28, 0.0, 1.0));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, bg, vAir);
        #include <dithering_fragment>`);
  };
  return m;
}

// One range: a heightfield strip centred at distance D, peaks reaching `peak` degrees above the eye.
function range(scene, { D, width, depth, peak, scale, seed, nx, nz, colors, air, mist, normalMap, autumn = 0 }) {
  const eye = 1.1, top = Math.tan((peak * Math.PI) / 180) * D, base = -0.035 * D;
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3), col = new Float32Array(pos.length), airA = new Float32Array((nx + 1) * (nz + 1));
  const c = new THREE.Color(), [forest, ridge, valley, rock] = colors.map((h) => new THREE.Color(h));
  const leaf = [new THREE.Color('#9a4a22'), new THREE.Color('#b8862e'), new THREE.Color('#7d2f1f')];
  let p = 0, k = 0;
  for (let j = 0; j <= nz; j++) {
    const v = j / nz, z = -D - depth * 0.35 + v * depth * 0.6; // back to front
    // the front rows slope down into the valley so the range has a foot, not a cliff
    const foot = Math.min(1, (1 - v) / 0.35);
    for (let i = 0; i <= nx; i++) {
      const x = (i / nx - 0.5) * width;
      const r = ridged(x / scale, z / scale, 7, seed);
      const massif = 0.55 + 0.45 * noise(x / (scale * 3.2) + seed, seed * 0.3);
      const hN = Math.min(1, r * massif * 1.25) * (0.25 + 0.75 * foot ** 0.7);
      const y = base + (top - base + eye) * hN;
      pos[p] = x; pos[p + 1] = y; pos[p + 2] = z;
      // colour: forest everywhere, lighter on crests, darker in the folds, a few bare ledges
      const fine = noise(x / (scale * 0.07), z / (scale * 0.07));
      c.copy(valley).lerp(forest, Math.min(1, hN * 1.8)).lerp(ridge, Math.max(0, hN - 0.62) * 1.6);
      if (r > 0.78 && fine > 0.66) c.lerp(rock, 0.3);
      if (autumn) { const a = noise(x / 22 + seed, z / 22); if (a > 0.58) c.lerp(leaf[(fine * 3) | 0 % 3] || leaf[0], autumn * (a - 0.58) * 2.4); }
      c.multiplyScalar(0.9 + fine * 0.2);
      col[p] = c.r; col[p + 1] = c.g; col[p + 2] = c.b; p += 3;
      // aerial perspective: base amount, plus valley mist that pools low
      airA[k++] = Math.min(0.97, air + mist * (1 - hN) ** 2.2);
    }
  }
  const idx = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, d = a + nx + 1, e = d + 1; idx.push(a, d, b, b, d, e); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('air', new THREE.BufferAttribute(airA, 1));
  g.setIndex(idx); g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, rangeMaterial(normalMap, 1 / (D * 0.11)));
  mesh.matrixAutoUpdate = false; mesh.updateMatrix();
  scene.add(mesh);
  return { pos, air: airA, nx, nz, D, base, top };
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
        vec3 bg = t < 0.42 ? mix(uSkyTop, uSkyMid, t / 0.42) : mix(uSkyMid, uHaze, clamp((t - 0.42) / 0.28, 0.0, 1.0));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, bg, vAir);
        #include <dithering_fragment>`);
  };
  return m;
};
function farSpruce() {
  const parts = [];
  for (let k = 0; k < 3; k++) { const g = new THREE.ConeGeometry(0.42 - k * 0.1, 0.55 - k * 0.05, 6, 1, true); g.translate(0, 0.3 + k * 0.3, 0); parts.push(g); }
  return merge(parts);
}
function farCrown() {
  const g = new THREE.IcosahedronGeometry(0.5, 0), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(0.85 + 0.3 * noise(v.x * 4 + 3, v.y * 4 + v.z * 3)); v.y = v.y * 0.8 + 0.42; p.setXYZ(i, v.x, v.y, v.z); }
  return g.toNonIndexed();
}
function rangeForest(scene, R, { count, size, seed, spruceShare, greens, xSpan }) {
  const rnd = mulberry(seed), { pos, air, nx, nz, D, base } = R;
  const geos = [farSpruce(), farCrown()], made = [[], []];
  const at = (i, j) => (j * (nx + 1) + i);
  for (let n = 0; n < count * 3 && made[0].length + made[1].length < count; n++) {
    const fx = 0.5 + (rnd() - 0.5) * xSpan, fz = 0.08 + rnd() * 0.9;
    const u = fx * nx, w = fz * nz, i = Math.min(nx - 1, u | 0), j = Math.min(nz - 1, w | 0), a = u - i, b = w - j;
    const k00 = at(i, j), k10 = at(i + 1, j), k01 = at(i, j + 1), k11 = at(i + 1, j + 1);
    const lerp4 = (arr, o, st) => (arr[k00 * st + o] * (1 - a) + arr[k10 * st + o] * a) * (1 - b) + (arr[k01 * st + o] * (1 - a) + arr[k11 * st + o] * a) * b;
    const x = lerp4(pos, 0, 3), y = lerp4(pos, 1, 3), z = lerp4(pos, 2, 3), ai = lerp4(air, 0, 1);
    if (y < base + (R.top - base) * 0.12 && rnd() < 0.7) continue;
    const kind = rnd() < spruceShare ? 0 : 1;
    made[kind].push([x, y - size * 0.08, z, size * (0.7 + rnd() * 0.6), rnd() * 6.28, ai, rnd()]);
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
  made.forEach((list, kind) => {
    if (!list.length) return;
    const mesh = new THREE.InstancedMesh(geos[kind], treeShader(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, fog: false, flatShading: true })), list.length);
    const airI = new Float32Array(list.length);
    list.forEach(([x, y, z, s, r, ai, h], k) => {
      e.set(0, r, 0); q.setFromEuler(e);
      m4.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s * (kind ? 1.1 : 1), s * (kind ? 0.9 : 1.15), s * (kind ? 1.1 : 1)));
      mesh.setMatrixAt(k, m4);
      c.set(greens[kind][(h * greens[kind].length) | 0]).multiplyScalar(0.88 + h * 0.24);
      mesh.setColorAt(k, c); airI[k] = ai;
    });
    mesh.geometry = mesh.geometry.clone();
    mesh.geometry.setAttribute('air', new THREE.InstancedBufferAttribute(airI, 1));
    mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
    scene.add(mesh);
  });
}

export function mountains(scene, { lowPower = false, colors = {} } = {}) {
  sky.uSkyTop.value.copy(srgb(colors.top || '#93bdd2')); sky.uSkyMid.value.copy(srgb(colors.mid || '#cddde1')); sky.uHaze.value.copy(srgb(colors.haze || '#e9d8bf'));
  const canopy = canopyNormal(), q = lowPower ? 0.6 : 1;
  const R = (n) => Math.round(n * q);
  // far to near, so the nearer ranges draw over the farther ones
  const far = range(scene, { D: 2600, width: 7600, depth: 1500, peak: 4.8, scale: 900, seed: 3, nx: R(420), nz: R(54),
    colors: ['#4d6b58', '#6f8c6e', '#3c5747', '#4d6b58'], air: 0.42, mist: 0.4, normalMap: canopy });
  const mid = range(scene, { D: 1250, width: 3800, depth: 760, peak: 3.0, scale: 430, seed: 9, nx: R(460), nz: R(70),
    colors: ['#36583a', '#5f8250', '#263f29', '#36583a'], air: 0.24, mist: 0.45, normalMap: canopy });
  const near = range(scene, { D: 520, width: 1700, depth: 340, peak: 2.0, scale: 190, seed: 17, nx: R(520), nz: R(84),
    colors: ['#2f5226', '#58803a', '#1f3a19', '#2f5226'], air: 0.1, mist: 0.5, normalMap: canopy });
  // every range is forested to the ridgelines: dark spruce with lighter round crowns between
  const spruce = ['#24401f', '#2c4a24', '#1f3a1c', '#33522a'], crown = ['#2f5524', '#3a6228', '#436c2c', '#355b26'];
  rangeForest(scene, far, { count: R(14000), size: 15, seed: 41, spruceShare: 0.6, greens: [spruce, crown], xSpan: 0.56 });
  rangeForest(scene, mid, { count: R(17000), size: 6.8, seed: 42, spruceShare: 0.62, greens: [spruce, crown], xSpan: 0.56 });
  rangeForest(scene, near, { count: R(22000), size: 3.3, seed: 43, spruceShare: 0.6, greens: [spruce, crown], xSpan: 0.5 });
  // the shader needs the drawing-buffer height to find where each pixel sits on the sky
  return { setHeight(h) { sky.uH.value = h; } };
}

// Spruce: three stacked, slightly drooping cones merged into one geometry.
function spruceGeometry() {
  const parts = [];
  for (let k = 0; k < 4; k++) {
    const r = 0.95 - k * 0.2, h = 1.25 - k * 0.15, g = new THREE.ConeGeometry(r, h, 7, 1, true);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, p.getY(i) - 0.12 * Math.sin(i * 1.7)); // ragged skirt
    g.translate(0, 0.55 + k * 0.62, 0); parts.push(g);
  }
  const trunk = new THREE.CylinderGeometry(0.07, 0.11, 0.8, 5); trunk.translate(0, 0.25, 0); parts.push(trunk);
  return merge(parts);
}
function merge(geos) {
  let n = 0; geos.forEach((g) => { g = g.toNonIndexed ? g : g; n += (g.index ? g.index.count : g.attributes.position.count); });
  const pos = new Float32Array(n * 3); let o = 0;
  for (const g0 of geos) { const g = g0.index ? g0.toNonIndexed() : g0; pos.set(g.attributes.position.array, o); o += g.attributes.position.array.length; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.computeVertexNormals();
  return g;
}

// Lumpy deciduous crown: a subdivided sphere pushed in and out by noise.
function crownGeometry(seed) {
  const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position, v = new THREE.Vector3();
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
  const trunkGeo = new THREE.CylinderGeometry(0.1, 0.2, 1, 6); trunkGeo.translate(0, 0.5, 0);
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
  blobs.forEach((b, i) => { b.count = bn[i]; b.castShadow = true; b.receiveShadow = true; scene.add(b); });
  trunks.count = tn; trunks.castShadow = true; scene.add(trunks);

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
  const stem = new THREE.CylinderGeometry(0.006, 0.008, 1, 3); stem.translate(0, 0.5, 0);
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
