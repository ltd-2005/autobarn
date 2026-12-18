// The hero: an underground concrete garage with a turntable lift in the middle of the floor.
// The car drives in, parks on the platform and is turned to the camera; scrolling sinks the
// platform into its pit and takes the car down with it.
//
// Lighting: one shadowed key spot over the platform, a dim cool hemisphere, and the wall lamps and
// ceiling tubes as a cheap analytic light term (fixtureLight below) shared by every room surface,
// so a dozen "lights" cost one short loop instead of a dozen real ones.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Drive, parkedDrive, HEADING } from './drive.js';
import { cameraFor } from './framing.js';
import { startGarage } from './garage-tex.js';

const STEP = 1 / 240;
const FOG = new THREE.Color('#1d2124');
const RH = 2.95, RP = 2.88; // pit and platform radius (m)
const DEPTH = 3.3;          // how far the platform sinks
const CEIL = 3.0;           // ceiling height
const yieldNow = () => (globalThis.scheduler?.yield ? scheduler.yield() : new Promise((r) => setTimeout(r, 0)));

// ---- room layout --------------------------------------------------------------------------------
// back wall in two steps (a recess on the right), a side wall on the left, a column, three beams
const WALLS = [
  { x0: -10, x1: -2.5, z: -9.5 },                     // back wall, left part
  { x0: -2.5, x1: 30, z: -10.8 },                     // back wall, recessed part
  { side: true, x: -2.5, z0: -10.8, z1: -9.5 },       // the return between them
  { side: true, x: -10, z0: -9.5, z1: 18 },           // left wall
];
const COLUMN = { x: 6.4, z: -5.4, r: 0.28 };
// wall lamps (w = 1) wash the wall below them; ceiling tubes (w = 0) only light what faces them
const FIXTURES = [
  [-7.4, 2.62, -9.38, 1], [-4.2, 2.62, -9.38, 1],
  [1.2, 2.62, -10.68, 1], [5.6, 2.62, -10.68, 1], [10.2, 2.62, -10.68, 1], [14.8, 2.62, -10.68, 1],
  [-5, 2.5, 1.0, 0], [4.6, 2.5, 1.0, 0], [12.5, 2.5, -5.5, 0],
];

const FIX_GLSL = /* glsl */`
uniform vec4 uFix[${FIXTURES.length}];
uniform vec3 uFixColor;
varying vec3 vFxP; varying vec3 vFxN;
vec3 fixtureLight(vec3 p, vec3 n) {
  float sum = 0.;
  for (int i = 0; i < ${FIXTURES.length}; i++) {
    vec3 f = uFix[i].xyz, d = f - p; float r2 = dot(d, d);
    float wallLamp = step(.5, uFix[i].w);
    // a wall lamp throws a cone of light down its own wall (with a little glow above it) and lights
    // everything else as a plain point light; a ceiling tube is only the point light, a bit weaker
    float onWall = wallLamp * step(abs(p.z - f.z), .2) * step(.5, n.z), below = f.y - p.y;
    float w = .2 + max(below, 0.) * .55;
    float lat = exp(-pow((p.x - f.x) / w, 2.));
    float vert = below > 0. ? exp(-below * .5) : exp(-pow(below * 4.5, 2.));
    sum += onWall * lat * vert * 2.6;
    sum += (1. - onWall) * max(dot(n, d * inversesqrt(r2)), 0.) * mix(1.1, 1.9, wallLamp) / (1. + r2 * .32);
  }
  return sum * uFixColor;
}`;
const fixUniforms = {
  uFix: { value: FIXTURES.map((f) => new THREE.Vector4(...f)) },
  uFixColor: { value: new THREE.Color('#dfe9f2').multiplyScalar(0.55) },
};

// Adds the fixture light (and optionally the floor grime sheet) to a standard material.
function lit(mat, { grime = null } = {}) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, fixUniforms);
    if (grime) sh.uniforms.uGrime = { value: grime };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFxP; varying vec3 vFxN;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n vFxP = (modelMatrix * vec4(transformed, 1.)).xyz; vFxN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FIX_GLSL + (grime ? '\nuniform sampler2D uGrime;' : ''))
      .replace('#include <map_fragment>', '#include <map_fragment>' + (grime ? '\n diffuseColor.rgb *= texture2D(uGrime, vFxP.xz / 42. + .5).r;' : ''))
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * fixtureLight(vFxP, normalize(vFxN));');
  };
  mat.customProgramCacheKey = () => (grime ? 'fx-grime' : 'fx');
  return mat;
}

function dataTex(data, w, h, { srgb = true, repeat = true } = {}) {
  const t = new THREE.DataTexture(data, w, h);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
function canvasTex(w, h, draw, { repeat = true } = {}) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
// diagonal stripes, used for the pit's hazard band and the column wraps
function stripes(ctx, w, h, a, b, n) {
  ctx.fillStyle = a; ctx.fillRect(0, 0, w, h); ctx.fillStyle = b;
  const p = w / n;
  for (let i = -2; i < n + 2; i++) { ctx.beginPath(); ctx.moveTo(i * p, h); ctx.lineTo(i * p + p / 2, h); ctx.lineTo(i * p + p / 2 + h, 0); ctx.lineTo(i * p + h, 0); ctx.fill(); }
}

// A flat ring with u running around it (RingGeometry's planar uv can't carry stripes).
function ringGeo(r0, r1, seg, uRep) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    pos.push(c * r0, 0, s * r0, c * r1, 0, s * r1); uv.push((i / seg) * uRep, 0, (i / seg) * uRep, 1);
    if (i < seg) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  if (g.attributes.normal.array[1] < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; g.setIndex(idx); g.computeVertexNormals(); }
  return g;
}

// The room's big textures, made once per garage bake: when the footer shares the hero's renderer, the
// same texture objects mean the GPU copies are reused instead of uploaded again.
const roomTex = new WeakMap();
function roomTextures(tex, lowPower) {
  if (roomTex.has(tex)) return roomTex.get(tex);
  const tile = lowPower ? 0.7 : 1.4; // metres per paver texture tile (the low-power bake is half size)
  const paver = dataTex(tex.paver.alb, tex.paver.S, tex.paver.S);
  const paverN = dataTex(tex.paver.nrm, tex.paver.S, tex.paver.S, { srgb: false });
  paver.repeat.set(1 / tile, 1 / tile); paverN.repeat.copy(paver.repeat);
  const grime = dataTex(tex.grime.d, tex.grime.S, tex.grime.S, { repeat: false });
  const wallT = dataTex(tex.wall.d, tex.wall.W, tex.wall.H);
  const ceilT = wallT.clone(); ceilT.repeat.set(1, 0.6); ceilT.needsUpdate = true;
  const t = { paver, paverN, grime, wallT, ceilT };
  roomTex.set(tex, t);
  return t;
}

function buildRoom(scene, tex, { lowPower }) {
  const { paver, paverN, grime, wallT, ceilT } = roomTextures(tex, lowPower);

  // floor with a round hole for the pit; shape (x, y) becomes world (x, -y)
  const shape = new THREE.Shape().moveTo(-10, -18).lineTo(30, -18).lineTo(30, 10.8).lineTo(-10, 10.8).closePath();
  shape.holes.push(new THREE.Path().absarc(0, 0, RH, 0, Math.PI * 2, true));
  const fg = new THREE.ShapeGeometry(shape, 48); fg.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(fg, lit(new THREE.MeshStandardMaterial({ map: paver, normalMap: paverN, normalScale: new THREE.Vector2(0.7, 0.7), roughness: 0.78, color: '#ffffff' }), { grime }));
  floor.receiveShadow = true; scene.add(floor);

  // white bay lines along the back walls (none cross the pit)
  const lineMat = lit(new THREE.MeshStandardMaterial({ color: '#d9dad5', roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }));
  const lines = [];
  const bay = (x, z0, z1) => { const g = new THREE.PlaneGeometry(0.12, z1 - z0); g.rotateX(-Math.PI / 2); g.translate(x, 0.003, (z0 + z1) / 2); lines.push(g); };
  const foot = (x0, x1, z) => { const g = new THREE.PlaneGeometry(x1 - x0, 0.12); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0.003, z); lines.push(g); };
  for (const x of [-9.6, -7.1, -4.6]) bay(x, -9.5, -4.6);
  foot(-4.6, -3.9, -4.6); foot(-10, -9.6, -4.6);
  for (const x of [-0.6, 2.0, 4.6, 8.2, 10.8, 13.4, 16]) bay(x, -10.8, -5.8);
  foot(-0.6, 0.2, -5.8); foot(16, 16.8, -5.8);
  // the lane line the car drives in on, stopping short of the pit
  foot(4.1, 13, 1.75); foot(4.1, 13, -1.75);
  const merged = mergeGeos(lines);
  const lineMesh = new THREE.Mesh(merged, lineMat); lineMesh.receiveShadow = true; scene.add(lineMesh);

  // concrete walls: one formwork panel per 3.2 m
  const wallMat = lit(new THREE.MeshStandardMaterial({ map: wallT, roughness: 0.92, color: '#ffffff' }));
  for (const w of WALLS) {
    const len = w.side ? w.z1 - w.z0 : w.x1 - w.x0;
    const g = new THREE.PlaneGeometry(len, CEIL);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * len / 3.2);
    if (w.side) { g.rotateY(Math.PI / 2); g.translate(w.x, CEIL / 2, (w.z0 + w.z1) / 2); }
    else g.translate((w.x0 + w.x1) / 2, CEIL / 2, w.z);
    const m = new THREE.Mesh(g, wallMat); m.receiveShadow = true; scene.add(m);
  }

  // ceiling slab and downstand beams, darker concrete
  const ceilMat = lit(new THREE.MeshStandardMaterial({ map: ceilT, roughness: 0.95, color: '#8c9196' }));
  const cg = new THREE.PlaneGeometry(40, 30); cg.rotateX(Math.PI / 2); cg.translate(10, CEIL, 3);
  const cuv = cg.attributes.uv; for (let i = 0; i < cuv.count; i++) cuv.setXY(i, cuv.getX(i) * 12, cuv.getY(i) * 9);
  scene.add(new THREE.Mesh(cg, ceilMat));
  const beamMat = lit(new THREE.MeshStandardMaterial({ map: wallT, roughness: 0.95, color: '#a2a7ab' }));
  const beam = (sx, sz, x, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.48, sz), beamMat); m.position.set(x, CEIL - 0.24, z); scene.add(m); };
  beam(40, 0.5, 10, -5.5); beam(40, 0.5, 10, 1.0); beam(0.5, 30, COLUMN.x, 3);

  // the column, with a red and white wrap at bumper height and a black and yellow band near the floor
  const colT = canvasTex(256, 512, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    const src = tex.wall.d, W = tex.wall.W, H = tex.wall.H;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const si = (((h - 1 - y) % H) * W + (x % W)) * 4, i = (y * w + x) * 4;
      img.data[i] = src[si]; img.data[i + 1] = src[si + 1]; img.data[i + 2] = src[si + 2]; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const band = (y0, y1, a, b, n) => { const c = document.createElement('canvas'); c.width = w; c.height = Math.round((y1 - y0) / CEIL * h); stripes(c.getContext('2d'), c.width, c.height, a, b, n); ctx.drawImage(c, 0, h - y1 / CEIL * h); };
    band(1.15, 1.75, '#e8e6e1', '#c4322b', 6);
    band(0.42, 0.52, '#1b1b1b', '#e9b416', 10);
  }, { repeat: false });
  const col = new THREE.Mesh(new THREE.CylinderGeometry(COLUMN.r, COLUMN.r, CEIL, 32, 1, true), lit(new THREE.MeshStandardMaterial({ map: colT, roughness: 0.85 })));
  col.position.set(COLUMN.x, CEIL / 2, COLUMN.z); col.castShadow = col.receiveShadow = true; scene.add(col);

  // light fittings: domed wall lamps and slim ceiling tubes, drawn as bright emissive shapes
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color('#f4f8ff').multiplyScalar(2.2), toneMapped: true, fog: false });
  const housing = new THREE.MeshStandardMaterial({ color: '#c9ccce', roughness: 0.5 });
  for (const [x, y, z, w] of FIXTURES) {
    if (w) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), glow);
      lamp.scale.set(0.3, 0.1, 0.13); lamp.rotation.x = Math.PI; lamp.position.set(x, y + 0.08, z); scene.add(lamp);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.05, 0.2), housing); cap.position.set(x, y + 0.1, z - 0.02); scene.add(cap);
    } else {
      const t = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.05, 0.1), glow); t.position.set(x, CEIL - 0.5, z); scene.add(t);
    }
  }
  return { floor, floorGeo: fg };
}

function mergeGeos(geos) {
  let n = 0; for (const g of geos) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = [];
  let o = 0;
  for (const g of geos) {
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); uv.set(g.attributes.uv.array, o * 2);
    for (const i of g.index.array) idx.push(i + o);
    o += g.attributes.position.count;
  }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); m.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  m.setIndex(idx); return m;
}

// The pit: a steel lip, a hazard-striped collar, dark shaft walls and the platform itself.
function buildLift(scene, studio) {
  const steel = new THREE.MeshStandardMaterial({ color: '#7d8287', metalness: 0.75, roughness: 0.38, envMap: studio, envMapIntensity: 0.3 });
  const lip = new THREE.Mesh(ringGeo(RH, RH + 0.1, 128, 1), steel); lip.position.y = 0.004; lip.receiveShadow = true; scene.add(lip);
  const hazard = canvasTex(512, 32, (ctx, w, h) => stripes(ctx, w, h, '#1a1a1a', '#e8b315', 16));
  hazard.repeat.set(5, 1);
  const paint = lit(new THREE.MeshStandardMaterial({ map: hazard, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 }));
  const ring = new THREE.Mesh(ringGeo(RH + 0.1, RH + 0.3, 160, 1), paint); ring.position.y = 0.003; ring.receiveShadow = true; scene.add(ring);

  const collarT = hazard.clone(); collarT.repeat.set(12, 1); collarT.needsUpdate = true;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(RH, RH, 0.32, 96, 1, true), new THREE.MeshStandardMaterial({ map: collarT, roughness: 0.6, side: THREE.BackSide }));
  collar.position.y = -0.16; collar.receiveShadow = true; scene.add(collar);
  // shaft: ribbed dark steel that falls off to black
  const shaftT = canvasTex(256, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5a5f63'); g.addColorStop(0.5, '#2a2d30'); g.addColorStop(1, '#0b0c0d');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(0,0,0,.45)'; for (let x = 0; x < w; x += 16) ctx.fillRect(x, 0, 2, h);
    ctx.fillStyle = 'rgba(255,255,255,.06)'; for (let x = 2; x < w; x += 16) ctx.fillRect(x, 0, 1, h);
  });
  shaftT.wrapT = THREE.ClampToEdgeWrapping; shaftT.repeat.set(6, 1);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(RH, RH, DEPTH + 0.8, 96, 1, true), new THREE.MeshStandardMaterial({ map: shaftT, roughness: 0.7, metalness: 0.3, side: THREE.BackSide }));
  shaft.position.y = -0.32 - (DEPTH + 0.8) / 2; shaft.receiveShadow = true; scene.add(shaft);
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(RH, 48), new THREE.MeshBasicMaterial({ color: '#050606' }));
  bottom.rotation.x = -Math.PI / 2; bottom.position.y = -DEPTH - 1.1; scene.add(bottom);

  // the platform: a tread-plate deck on a thick steel drum, with a warm light strip in the gap
  const platform = new THREE.Group(); scene.add(platform);
  const plateT = canvasTex(128, 128, (ctx, s) => {
    ctx.fillStyle = '#8a8e92'; ctx.fillRect(0, 0, s, s);
    const boss = (cx, cy, rot) => { ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.beginPath(); ctx.ellipse(1.5, 1.5, s * 0.18, s * 0.035, 0, 0, 7); ctx.fillStyle = '#5d6165'; ctx.fill(); ctx.beginPath(); ctx.ellipse(0, 0, s * 0.18, s * 0.035, 0, 0, 7); ctx.fillStyle = '#b4b8bb'; ctx.fill(); ctx.restore(); };
    boss(s * 0.25, s * 0.25, Math.PI / 4); boss(s * 0.75, s * 0.75, Math.PI / 4); boss(s * 0.75, s * 0.25, -Math.PI / 4); boss(s * 0.25, s * 0.75, -Math.PI / 4);
  });
  plateT.repeat.set(14, 14);
  const deckG = new THREE.CircleGeometry(RP, 96); deckG.rotateX(-Math.PI / 2);
  const deck = new THREE.Mesh(deckG, new THREE.MeshStandardMaterial({ map: plateT, bumpMap: plateT, bumpScale: 1.2, metalness: 0.7, roughness: 0.42, envMap: studio, envMapIntensity: 0.25 }));
  deck.receiveShadow = true; platform.add(deck);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(RP, RP, 0.5, 96, 1, true), new THREE.MeshStandardMaterial({ color: '#3b3f43', metalness: 0.6, roughness: 0.5 }));
  drum.position.y = -0.25; platform.add(drum);
  const strip = new THREE.Mesh(ringGeo(RP - 0.07, RP - 0.03, 128, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color('#f2a516').multiplyScalar(1.6) }));
  strip.position.y = 0.006; platform.add(strip);
  return { platform };
}

// Soft contact shadow under the car, so it sits on the floor even where the key light's shadow is thin.
function contactBlob() {
  const t = canvasTex(128, 256, (ctx) => {
    const g = ctx.createRadialGradient(64, 128, 4, 64, 128, 128);
    g.addColorStop(0, 'rgba(0,0,0,0.8)'); g.addColorStop(0.55, 'rgba(0,0,0,0.4)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.setTransform(1, 0, 0, 2, 0, -128); ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 256);
  }, { repeat: false });
  const g = new THREE.PlaneGeometry(2.4, 5.6); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
  m.position.y = 0.008; m.renderOrder = 1;
  return m;
}

// Loads a .glb (meshopt-packed), or a .json wrapper {"glb": base64} for hosts that won't serve binary model files.
// A dropped download is retried twice (after 1.5 s and 4 s) before the caller falls back to the poster.
async function loadOnce(url, onProgress) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  if (!url.endsWith('.json')) return loader.loadAsync(url, (e) => e.total && onProgress?.(e.loaded / e.total));
  const res = await fetch(url);
  if (!res.ok) throw new Error('model ' + res.status);
  const total = +res.headers.get('content-length') || 0, reader = res.body.getReader(), parts = [];
  let got = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; if (total) onProgress?.(got / total); }
  const { glb } = JSON.parse(await new Blob(parts).text());
  const bytes = Uint8Array.from(atob(glb), (c) => c.charCodeAt(0));
  return loader.parseAsync(bytes.buffer, '');
}
async function loadModel(url, onProgress) {
  for (const wait of [0, 1500, 4000]) {
    if (wait) await new Promise((r) => setTimeout(r, wait));
    try { return await loadOnce(url, onProgress); } catch (e) { if (wait === 4000) throw e; }
  }
}

// A showroom to reflect in the restored car: a dark box with long bright softbox strips overhead and
// tall panels at the sides, so the clear coat shows clean, sharp highlight lines.
function showroom() {
  const env = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(24, 10, 24), new THREE.MeshBasicMaterial({ color: '#3d4247', side: THREE.BackSide }));
  room.position.y = 4; env.add(room);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), new THREE.MeshBasicMaterial({ color: '#33373b' }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.9; env.add(floor);
  const glow = (k) => new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffffff').multiplyScalar(k), side: THREE.DoubleSide });
  for (const z of [-3, -1, 1, 3]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 0.45), glow(9)); m.rotation.x = Math.PI / 2; m.position.set(0, 8.5, z); env.add(m); }
  for (const x of [-11.5, 11.5]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 3.2), glow(5)); m.rotation.y = Math.PI / 2; m.position.set(x, 3, 0); env.add(m); }
  const back = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.2), glow(4)); back.position.set(0, 5, -11.5); env.add(back);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(14, 1.6), glow(3)); front.position.set(0, 4, 11.5); front.rotation.y = Math.PI; env.add(front);
  return env;
}

// Factory new: the same model with its atlas repainted (scripts/make-new-car.mjs) and a clear-coated
// physical material, so the paint is glossy, the chrome mirrors the studio and the glass is clean.
async function restore(car, { base, mr, n }, studio) {
  const L = new THREE.TextureLoader();
  const [map, mrT, nT] = await Promise.all([base, mr, n].map((u) => L.loadAsync(u)));
  for (const t of [map, mrT, nT]) { t.flipY = false; t.anisotropy = 8; }
  map.colorSpace = THREE.SRGBColorSpace;
  const made = new Map();
  car.traverse((o) => {
    if (!o.isMesh) return;
    const old = o.material;
    if (!made.has(old)) made.set(old, new THREE.MeshPhysicalMaterial({
      map, roughnessMap: mrT, metalnessMap: mrT, normalMap: nT, roughness: 1, metalness: 1,
      clearcoat: 1, clearcoatMap: mrT, clearcoatRoughness: 0.01,
      envMap: studio, envMapIntensity: 1.25, specularIntensity: 1,
      transparent: old.transparent, opacity: old.transparent ? 0.42 : 1, side: old.side,
    }));
    o.material = made.get(old);
  });
}

// ---- quality: 3 full, 2 desktop default, 1 reduced (phones, weaker GPUs), 0 minimal (software rendering, struggling GPUs) ----
// The level sets the render resolution, the shadow map and the depth-of-field taps. It starts from what the
// device and its GPU say they are, and steps down (never up) when the 3D frames keep running slow; the result
// is kept for the visit. ?quality=0|1|2|3 forces a level.
// Level 2 is the laptop/desktop default: about three quarters of the way from the phone level (1) to the full
// one (3), which now loads only with ?quality=3. It pairs with the -mid car (1536 textures, see make-lite.mjs).
const QUALITY = [
  { pr: () => 0.8, shadow: 512, dof: 0 },     // no depth of field: the room is drawn straight to the canvas
  { pr: () => 1.25, shadow: 1024, dof: 12 },
  { pr: (coarse) => (coarse ? 1.5 : 1.75), shadow: 1536, dof: 20 },
  { pr: (coarse) => (coarse ? 1.5 : 2), shadow: 2048, dof: 24 },
];
function gpuTier(renderer) {
  try {
    const g = renderer.getContext(), ext = g.getExtension('WEBGL_debug_renderer_info');
    const s = String(g.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : g.RENDERER)).toLowerCase();
    if (/swiftshader|llvmpipe|softpipe|software|basic render/.test(s)) return 0;
    if (/intel.*\b(hd|uhd)\b|mali-(4|t|g[1-5]\d\b)|adreno\D*[2-5]\d\d\b|powervr|sgx|videocore/.test(s)) return 1;
  } catch {}
  return 2;
}
function startLevel(renderer, lowPower) {
  const forced = /[?&]quality=([0-3])/.exec(location.search);
  if (forced) return { level: +forced[1], forced: true };
  let kept = null;
  try { kept = sessionStorage.getItem('hg-quality'); } catch {}
  const level = Math.min(gpuTier(renderer), lowPower ? 1 : 2, kept === null ? 2 : +kept);
  return { level, forced: false };
}

// ---- depth of field -------------------------------------------------------------------------------
// The room pass is drawn into a float target with its depth, then one full-screen pass blurs each pixel
// by how far it sits from the car (the focus distance): the car and the platform under it stay sharp,
// the walls and the far floor go soft. A golden-angle disc of taps; a tap only counts if its own blur
// reaches the pixel, so the sharp car never smears into the soft wall behind it. Tone mapping and the
// sRGB conversion happen here, since a render target skips them. Off at quality 0.
const DOF_MAX = 24;
function makeDof() {
  const mat = new THREE.ShaderMaterial({
    uniforms: { tColor: { value: null }, tDepth: { value: null }, texel: { value: new THREE.Vector2() }, focus: { value: 10 },
      near: { value: 0.1 }, far: { value: 200 }, maxR: { value: 8 }, taps: { value: 24 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      uniform sampler2D tColor, tDepth; uniform vec2 texel; uniform float focus, near, far, maxR; uniform int taps;
      varying vec2 vUv;
      vec2 cz(vec2 uv) { // blur radius in px, view distance
        float d = texture2D(tDepth, uv).x, z = near * far / (far - d * (far - near));
        return vec2(clamp(abs(z - focus) / z * 1.6 - 0.08, 0.0, 1.0) * maxR, z);
      }
      void main() {
        vec2 p0 = cz(vUv); float c0 = p0.x;
        vec4 base = texture2D(tColor, vUv), sum = base; float w = 1.0;
        if (c0 > 0.5) {
          const float rot = 0.0;
          for (int i = 0; i < ${DOF_MAX}; i++) {
            if (i >= taps) break;
            float r = sqrt((float(i) + 0.5) / float(taps)) * c0, a = float(i) * 2.3999632 + rot;
            vec2 uv = vUv + vec2(cos(a), sin(a)) * r * texel;
            vec2 p = cz(uv);
            // a sharper tap in front of this pixel (the car against the wall) never leaks into its blur;
            // a background tap from the other side takes its place, so the blur next to the car stays even
            if (p.y < p0.y * 0.94) {
              // the tap on the opposite side (mirrored through this pixel) stands in for it
              vec2 m = 2.0 * vUv - uv; vec2 q = cz(m);
              if (q.y < p0.y * 0.94) { sum += base; w += 1.0; continue; }
              uv = m; p = q;
            }
            float k = clamp(p.x - r + 1.0, 0.0, 1.0);
            sum += texture2D(tColor, uv) * k; w += k;
          }
        }
        gl_FragColor = sum / w;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    depthTest: false, depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false;
  const post = new THREE.Scene(); post.add(quad);
  return { mat, post, cam: new THREE.Camera(), rt: null, size: new THREE.Vector2() };
}

// Two layers, so the HTML headline can sit between the room and the car: each frame the room (with
// the car, for its shadow and contact) is drawn and copied to the back canvas, then the car alone is
// drawn on the transparent front canvas, hidden where the floor is in front of it (the pit edge).
const CAR_LAYER = 1;
// The footer uses the same scene in reverse (footer: true): the platform starts down in the pit and
// rises as you scroll, carrying the car restored to factory new (newCar: repainted texture set).
// share: the hero's api. The footer then draws with the hero's renderer (the two are never on screen at
// the same time), so it compiles no shaders it already has, uploads no room textures twice, parses the
// car once, and the page holds one WebGL context, not two.
//
// Where the browser can, the renderer draws into an OffscreenCanvas and each finished layer is handed to
// its page canvas as an ImageBitmap (a swap, no copy). Otherwise it draws into the hero's front canvas
// and the room layer (and a shared footer) are copied out with drawImage, which can wait on the GPU.
export async function createHero(canvas, { backCanvas = null, reducedMotion, onProgress, onModel, modelUrl, lowPower = false, coarse = false, garage, footer = false, newCar = null, share = null }) {
  const shared = share?._gl || null;
  let renderer = shared?.renderer || null, off = shared ? shared.off : null;
  if (!shared) {
    const opts = { alpha: true, premultipliedAlpha: true, antialias: !lowPower, powerPreference: 'high-performance' };
    if (typeof OffscreenCanvas === 'function' && OffscreenCanvas.prototype.transferToImageBitmap && !/[?&]onscreen\b/.test(location.search)) {
      try { off = new OffscreenCanvas(1, 1); renderer = new THREE.WebGLRenderer({ canvas: off, ...opts }); } catch { off = renderer = null; }
    }
    renderer ||= new THREE.WebGLRenderer({ canvas, ...opts });
  }
  const front = off ? canvas.getContext('bitmaprenderer') : null, back = off && backCanvas ? backCanvas.getContext('bitmaprenderer') : null;
  if (off && (!front || (backCanvas && !back))) throw new Error('no bitmaprenderer context');
  const bctx = !off && backCanvas ? backCanvas.getContext('2d', { alpha: false }) : null;
  const out = shared && !off ? canvas.getContext('2d', { alpha: false }) : null; // copy path for a shared footer
  const show = (ctx) => ctx.transferFromImageBitmap(off.transferToImageBitmap());
  if (!shared) {
    // a standalone footer uses shaders the hero already compiled on this device; reading back every
    // program's log waits for the GPU to finish compiling, which turned its build into one long freeze
    // (the same for the hero in a production build: three only logs a compile error, so the check buys nothing there)
    if (footer || import.meta.env.PROD) renderer.debug.checkShaderErrors = false;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  }
  const exposure = footer ? 1.12 : 1.0; // the footer's showroom is a little brighter
  const gl = shared || { renderer, off, studio: null, car: null, owner: null, q: { ...startLevel(renderer, lowPower), scenes: new Set(), n: 0, t: 0, cool: 0 } };
  const ratio = (l) => Math.min(window.devicePixelRatio || 1, QUALITY[l].pr(coarse));
  if (!shared) renderer.setPixelRatio(ratio(gl.q.level));

  const scene = new THREE.Scene();
  scene.background = FOG; scene.fog = new THREE.Fog(FOG, 16, 46);
  // studio reflections for the car only: the room is lit by its own lamps
  // (the footer's restored car gets a showroom of long softbox strips instead, for crisp highlight lines;
  // the hero's studio is kept on the shared renderer object)
  const studio = footer ? new THREE.PMREMGenerator(renderer).fromScene(showroom(), 0).texture
    : gl.studio || (gl.studio = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);

  // key: a warm spot straight over the platform, the only light that casts shadows
  const key = new THREE.SpotLight('#ffe7c4', 110, 14, 0.78, 0.55, 1.6);
  key.position.set(0.6, CEIL - 0.06, 0.8); key.target.position.set(0, 0, 0);
  key.castShadow = true; key.shadow.mapSize.setScalar(QUALITY[gl.q.level].shadow);
  key.shadow.camera.near = 0.5; key.shadow.camera.far = 14; key.shadow.bias = -0.0003; key.shadow.normalBias = 0.02; key.shadow.radius = 3;
  key.layers.enable(CAR_LAYER);
  scene.add(key, key.target);
  const fixture = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.06, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff1da').multiplyScalar(2) }));
  fixture.position.set(0.6, CEIL - 0.03, 0.8); scene.add(fixture);
  const hemi = new THREE.HemisphereLight('#9fb4c6', '#4a453f', 0.75); hemi.layers.enable(CAR_LAYER); scene.add(hemi);
  if (footer) {
    // showroom: a brighter, whiter key, two cool rim lights behind the car to trace its edges and a
    // low warm fill from the front, all aimed at the platform
    key.color.set('#fff6ec'); key.intensity = 170; key.angle = 0.85; key.penumbra = 0.7;
    for (const [x, z, c, i] of [[-4.2, -3.6, '#d6e6ff', 70], [4.4, -3.4, '#d6e6ff', 70], [-2.5, 6.5, '#ffe2c2', 26]]) {
      const l = new THREE.SpotLight(c, i, 16, 0.55, 0.8, 1.4);
      l.position.set(x, CEIL - 0.1, z); l.target.position.set(0, 0.6, 0);
      scene.add(l, l.target);
    }
  }

  // textures were baked in a worker while the page animated in
  const tex = await (garage || startGarage({ lowPower }));
  const { floorGeo } = buildRoom(scene, tex, { lowPower });
  // depth-only floor for the front pass, so the floor still hides the car as it sinks into the pit
  const occluder = new THREE.Mesh(floorGeo, new THREE.MeshBasicMaterial({ colorWrite: false }));
  occluder.layers.set(CAR_LAYER); scene.add(occluder);
  await yieldNow();
  const { platform } = buildLift(scene, studio);

  // car: platform > base (slides in, faces the way it drives) > body (pitches on its springs)
  // the shared footer takes a copy of the hero's car (its geometry is already on the GPU) and repaints it
  const car = gl.car ? gl.car.clone(true) : (await loadModel(modelUrl, onProgress)).scene.getObjectByName('Car');
  onModel?.();
  if (!gl.car) gl.car = car;
  const wheels = ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'].map((n) => car.getObjectByName(n));
  if (newCar) await restore(car, newCar, studio);
  car.traverse((o) => { o.layers.enable(CAR_LAYER); if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.material.envMap = studio; if (!newCar) o.material.envMapIntensity = 0.4; if (o.material.map) o.material.map.anisotropy = 8; } });
  const carMats = new Set(); car.traverse((o) => { if (o.isMesh) carMats.add(o.material); });
  const base = new THREE.Group(), body = new THREE.Group();
  base.rotation.y = HEADING; base.add(contactBlob(), body); body.add(car); platform.add(base);

  let drive = reducedMotion || footer ? parkedDrive() : new Drive();
  let lift = footer && !reducedMotion ? 1 : 0, liftTarget = lift;

  function pose() {
    base.position.x = drive.x;
    body.rotation.x = -drive.P;           // P > 0 is nose up
        for (const w of wheels) w.rotation.x = drive.spin;
    platform.rotation.y = drive.turn - (footer ? lift * 1.1 : 0); // in the footer the turntable turns as it rises
    platform.position.y = -DEPTH * lift;
    key.target.position.y = -DEPTH * lift * 0.6;
  }

  const look = { x: 0, y: 0, tx: 0, ty: 0 };
  let aspect = 1;
  const me = {}; // this scene's claim on a shared renderer
  let W = 1, H = 1, dirty = false;
  // a shared renderer is sized for whoever drew last; take it over (a buffer resize) before drawing
  function own() {
    if (gl.owner === me) return;
    gl.owner = me;
    renderer.setSize(W, H, false);
  }
  function draw() {
    // the copy path draws into the hero's own canvas, so never while it may be on screen; the bitmap path
    // can draw any time, and the footer's first draw (shader and shadow set-up) then happens while it is built
    if (shared && !visible && !off) { dirty = true; return; }
    dirty = false; own();
    renderer.toneMappingExposure = exposure; // per scene: the renderer may be shared
    scene.background = FOG; camera.layers.set(0); renderer.shadowMap.autoUpdate = true;
    const taps = QUALITY[gl.q.level].dof;
    if (taps) roomWithDof(taps); else renderer.render(scene, camera);
    if (!backCanvas) {
      // one layer (the footer): the car goes on top of the blurred room again, sharp and antialiased
      if (taps) {
        scene.background = null; camera.layers.set(CAR_LAYER); renderer.shadowMap.autoUpdate = false;
        renderer.autoClear = false; renderer.clearDepth(); renderer.render(scene, camera); renderer.autoClear = true;
      }
      if (off) show(front); else if (out) out.drawImage(renderer.domElement, 0, 0);
      return;
    }
    if (off) show(back); else bctx.drawImage(canvas, 0, 0);
    scene.background = null; camera.layers.set(CAR_LAYER); renderer.shadowMap.autoUpdate = false;
    renderer.render(scene, camera);
    if (off) show(front);
  }
  const focusAt = new THREE.Vector3();
  function dofTarget() {
    const d = gl.dof || (gl.dof = makeDof());
    renderer.getDrawingBufferSize(d.size);
    if (!d.rt) {
      d.rt = new THREE.WebGLRenderTarget(d.size.x, d.size.y, { type: THREE.HalfFloatType, samples: 0, // no MSAA: colour and depth must agree at the car's edge, or the blur picks up a fringe
        depthTexture: new THREE.DepthTexture(d.size.x, d.size.y, THREE.UnsignedIntType) });
    } else if (d.rt.width !== d.size.x || d.rt.height !== d.size.y) d.rt.setSize(d.size.x, d.size.y);
    return d;
  }
  function roomWithDof(taps) {
    const d = dofTarget();
    // the room is blurred without the car in it (the car still casts its shadow: that pass has its own
    // materials), so nothing of the car can bleed into the blur; the car is drawn sharp on top afterwards
    for (const m of carMats) { m.userData.dw ??= m.depthWrite; m.colorWrite = false; m.depthWrite = false; }
    renderer.setRenderTarget(d.rt); renderer.render(scene, camera); renderer.setRenderTarget(null);
    for (const m of carMats) { m.colorWrite = true; m.depthWrite = m.userData.dw; }
    const u = d.mat.uniforms, pr = renderer.getPixelRatio();
    platform.getWorldPosition(focusAt); focusAt.y += 0.7; // where the car parks, so focus never hunts while it drives in
    u.tColor.value = d.rt.texture; u.tDepth.value = d.rt.depthTexture;
    u.texel.value.set(1 / d.size.x, 1 / d.size.y);
    u.focus.value = camera.position.distanceTo(focusAt);
    u.near.value = camera.near; u.far.value = camera.far;
    u.maxR.value = 7 * pr; u.taps.value = taps;
    renderer.render(d.post, d.cam);
  }
  function frameCamera() {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    W = w; H = h;
    // a shared renderer is only resized when this scene next draws (the hero may be on screen right now)
    if (shared) { if (gl.owner === me) gl.owner = null; } else { gl.owner = null; own(); }
    const pr = renderer.getPixelRatio(), bw = Math.floor(w * pr), bh = Math.floor(h * pr);
    if (bctx) { backCanvas.width = bw; backCanvas.height = bh; }
    if (out && (canvas.width !== bw || canvas.height !== bh)) { canvas.width = bw; canvas.height = bh; }
    aspect = w / h; camera.aspect = aspect;
    aimCamera();
  }
  // cursor parallax: the camera drifts a few centimetres with the pointer, the target stays put
  function aimCamera() {
    const cam = cameraFor(aspect, liftCurve(lift));
    // footer: aim lower, so the car rides in the top half, above the lettering
    if (footer) {
      const narrow = Math.min(1, Math.max(0, (1.5 - aspect) / 1.0)); // phones: further back, so the car fits above the text
      cam.position[1] += 0.35 + narrow * 0.6; cam.position[2] += narrow * 3.2;
      cam.target[1] -= (1.9 + narrow * 1.2) * (1 - liftCurve(lift) * 0.5);
    }
    camera.fov = cam.fov;
    camera.position.set(cam.position[0] + look.x * 0.4, cam.position[1] - look.y * 0.16, cam.position[2]);
    camera.lookAt(cam.target[0], cam.target[1], cam.target[2]);
    camera.updateProjectionMatrix();
  }
  const liftCurve = (l) => l * l * (3 - 2 * l);

  let running = false, acc = 0, last = 0, raf = 0, visible = !shared, done = reducedMotion, simOn = false;
  pose(); frameCamera();
  // Compile every program the first frame will use before it is drawn, so that frame does not stall on
  // shader compiles (where the browser compiles in parallel, this happens off the main thread). With depth of
  // field the room is first drawn into a render target, and three builds a separate program for that (no tone
  // mapping, linear output), so those are compiled with the target bound; then the blur pass itself.
  const jobs = [renderer.compileAsync(scene, camera)];
  if (QUALITY[gl.q.level].dof) {
    const d = dofTarget(), prev = renderer.getRenderTarget();
    renderer.setRenderTarget(d.rt); jobs.push(renderer.compileAsync(scene, camera)); renderer.setRenderTarget(prev);
    jobs.push(renderer.compileAsync(d.post, d.cam));
  }
  await Promise.all(jobs.map((j) => j.catch(() => {})));
  const textures = new Set();
  scene.traverse((o) => { if (o.material) for (const k of ['map', 'normalMap', 'bumpMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap']) if (o.material[k]) textures.add(o.material[k]); });
  for (const t of textures) { renderer.initTexture(t); await yieldNow(); }
  draw();

  function tick(now) {
    raf = 0;
    govern(now - last);
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    if (simOn && !drive.settled) { acc += dt; while (acc >= STEP) { drive.step(STEP); acc -= STEP; } } else acc = 0;
    // the platform only goes down once the car is on it
    const goal = drive.parked ? liftTarget : 0;
    lift += (goal - lift) * (1 - Math.pow(0.82, dt * 60));
    if (Math.abs(goal - lift) < 1e-4) lift = goal;
    const k = 1 - Math.pow(0.9, dt * 60);
    look.x += (look.tx - look.x) * k; look.y += (look.ty - look.y) * k;
    const camMoving = Math.abs(look.tx - look.x) + Math.abs(look.ty - look.y) > 0.002;
    pose(); aimCamera();
    draw();
    const still = (drive.settled || !simOn) && lift === goal && !camMoving;
    if (still) { running = false; if (!done && drive.settled) { done = true; api.onSettled?.(); } return; }
    if (visible) raf = requestAnimationFrame(tick);
  }
  // Frame-time governor: when the 3D frames have averaged slower than 25 fps over the last 2 s of drawing, drop
  // one level, then wait 3 s before judging again. Single stalls count as 200 ms at most, so a page-load
  // hitch on a fast machine can't tip it.
  function govern(ms) {
    const q = gl.q;
    if (q.forced || q.level === 0 || !(ms > 0)) return;
    if (q.cool > 0) { q.cool -= ms; return; }
    q.n++; q.t += Math.min(ms, 200);
    if (q.t >= 2000) { if (q.t / q.n > 40) setLevel(q.level - 1); else q.n = q.t = 0; }
  }
  function setLevel(l) {
    const q = gl.q;
    q.level = l; q.n = q.t = 0; q.cool = 3000;
    try { sessionStorage.setItem('hg-quality', String(l)); } catch {}
    renderer.setPixelRatio(ratio(l));
    for (const s of q.scenes) s.requality(l);
  }
  function requality(l) {
    const n = QUALITY[l].shadow;
    if (key.shadow.mapSize.x !== n) { key.shadow.mapSize.setScalar(n); key.shadow.map?.dispose(); key.shadow.map = null; }
    frameCamera(); if (visible) draw(); else dirty = true;
  }
  gl.q.scenes.add({ requality });

  const wake = () => { running = true; if (!raf && visible) { last = performance.now(); raf = requestAnimationFrame(tick); } };

  const api = {
    setScroll(p) {
      // hero: the platform sinks over the first 62%, before the dissolve; footer: it rises the whole way
      const t = footer ? 1 - Math.min(1, Math.max(0, p)) : Math.min(1, Math.max(0, p / 0.62));
      if (Math.abs(t - liftTarget) < 1e-5) return;
      liftTarget = t;
      if (reducedMotion) { lift = t; pose(); aimCamera(); draw(); return; }
      wake();
    },
    play() {
      if (reducedMotion || footer) return;
      drive.reset(); simOn = true; done = false; acc = 0; wake();
    },
    resize() { frameCamera(); draw(); },
    setPointer(x, y) {
      if (reducedMotion || (Math.abs(x - look.tx) < 0.004 && Math.abs(y - look.ty) < 0.004)) return;
      look.tx = x; look.ty = y; wake();
    },
    setVisible(v) {
      visible = v;
      // the other scene may have drawn with the shared renderer meanwhile: redraw this one on the next
      // frame (not here: this is called from scroll callbacks)
      // (only the fallback hero, which shows the renderer's own canvas, must not show a footer frame even once)
      if (v && !off && !shared && gl.owner && gl.owner !== me) draw();
      if (v && !raf && (running || dirty || (gl.owner && gl.owner !== me))) { last = performance.now(); raf = requestAnimationFrame(tick); }
    },
    renderNow() { draw(); },
    debugSeek(t, l = 0) { // for screenshots: simulate to time t, sink the platform to l (0..1) and render
      drive = footer ? parkedDrive() : new Drive(); running = false; if (raf) cancelAnimationFrame(raf), raf = 0;
      for (let i = 0, n = Math.round(t / STEP); i < n; i++) drive.step(STEP);
      lift = liftTarget = l; pose(); aimCamera(); draw();
    },
    // for QA: triangles per drawn object and the time a full frame takes (scripts/polys.mjs)
    stats() {
      const rows = [];
      scene.traverseVisible((o) => {
        if (!(o.isMesh || o.isLine || o.isPoints) || !o.geometry) return;
        const g = o.geometry, n = g.index ? g.index.count : g.attributes.position.count;
        const tris = o.isMesh ? n / 3 : 0, inst = o.isInstancedMesh ? o.count : 1;
        rows.push({ name: o.name || o.parent?.name || o.type, tris, inst, total: tris * inst });
      });
      renderer.info.reset(); renderer.info.autoReset = false; draw();
      const info = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
      renderer.info.autoReset = true;
      return { rows, info };
    },
    bench(n = 30) {
      const gl = renderer.getContext(), px = new Uint8Array(4);
      draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const t0 = performance.now();
      for (let i = 0; i < n; i++) { draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
      return (performance.now() - t0) / n;
    },
    get done() { return done; },
    onSettled: null,
    _gl: gl,
    quality: () => gl.q.level,
  };
  return api;
}
