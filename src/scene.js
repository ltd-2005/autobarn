import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { height, roadDist, roadX, noise, ROAD_HALF } from './terrain.js';
import { Vehicle, CAR, restingVehicle, PLAN } from './vehicle.js';
import { cameraFor } from './framing.js';

const HAZE = new THREE.Color('#e9d8bf'); // must match --haze in CSS (horizon colour)
const STEP = 1 / 240;

// Near-uniform grid that is dense around the road and coarse far away.
function terrainGeometry() {
  const nx = 220, nz = 260;
  const warp = (u, span, k) => Math.sign(u) * span * (Math.exp(k * Math.abs(u)) - 1) / (Math.exp(k) - 1);
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3), col = new Float32Array(pos.length);
  const dirt = new THREE.Color('#9c7a57'), dirtDark = new THREE.Color('#6f5239'), rut = new THREE.Color('#5a4230');
  const grass = new THREE.Color('#a39a55'), grassDry = new THREE.Color('#c4a86b'), grassDeep = new THREE.Color('#6f7a3c');
  const c = new THREE.Color();
  let p = 0;
  for (let j = 0; j <= nz; j++) {
    // z from far (-140) to behind the camera (+22), densest around the climb and the stop
    const v = j / nz;
    const z = v < 0.7 ? -6 - warp(1 - v / 0.7, 134, 3.2) : -6 + ((v - 0.7) / 0.3) * 28;
    for (let i = 0; i <= nx; i++) {
      const u = (i / nx) * 2 - 1;
      const x = roadX(Math.min(z, 12)) * 0.7 + warp(u, 120, 3.6);
      const y = height(x, z);
      pos[p] = x; pos[p + 1] = y; pos[p + 2] = z;
      const d = Math.abs(roadDist(x, z));
      const n1 = noise(x * 0.35, z * 0.35), n2 = noise(x * 2.1, z * 2.1), n3 = noise(x * 0.06 + 3, z * 0.06);
      // fields
      c.copy(grass).lerp(grassDry, n1 * 0.9).lerp(grassDeep, Math.max(0, n3 - 0.45) * 1.4);
      c.multiplyScalar(0.88 + n2 * 0.22);
      // road
      const roadMix = 1 - THREE.MathUtils.smoothstep(d, ROAD_HALF - 0.3, ROAD_HALF + 0.9);
      if (roadMix > 0) {
        const lat = Math.abs(x - roadX(z));
        const tracks = Math.exp(-(((lat - 0.76) / 0.22) ** 2));
        const dc = new THREE.Color().copy(dirt).lerp(dirtDark, n2 * 0.5).lerp(rut, tracks * 0.55);
        // a strip of grass survives between the wheel tracks
        const crown = Math.exp(-((lat / 0.28) ** 2)) * 0.6 * (0.6 + 0.4 * n2);
        dc.lerp(grass, crown);
        c.lerp(dc, roadMix);
      }
      col[p] = c.r; col[p + 1] = c.g; col[p + 2] = c.b;
      p += 3;
    }
  }
  const idx = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, d = a + nx + 1, e = d + 1;
    idx.push(a, d, b, b, d, e);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Fine grain so the ground doesn't look like flat vertex colour up close.
function grainTexture() {
  const s = 256, cv = document.createElement('canvas'); cv.width = cv.height = s;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(s, s);
  for (let i = 0; i < s * s; i++) {
    const x = i % s, y = (i / s) | 0;
    const v = 200 + 55 * (0.55 * Math.random() + 0.45 * noise(x * 0.09, y * 0.09));
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 1); t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Clods, pebbles and tyre-pressed grit as a normal map (multi-octave noise -> slopes).
function groundNormalTexture() {
  const s = 512, h = new Float32Array(s * s);
  const rnd = mulberry(3);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    let v = 0, a = 1, f = 0.02;
    for (let o = 0; o < 5; o++) { v += a * noise(x * f + o * 17, y * f - o * 9); a *= 0.5; f *= 2.1; }
    h[y * s + x] = v;
  }
  // pebbles: small round bumps
  for (let i = 0; i < 900; i++) {
    const cx = rnd() * s, cy = rnd() * s, r = 1.5 + rnd() ** 2 * 6, k = 0.6 + rnd();
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      const d = Math.hypot(x, y) / r; if (d > 1) continue;
      const px = ((cx + x) | 0 + s) % s, py = ((cy + y) | 0 + s) % s;
      h[py * s + px] += k * Math.sqrt(1 - d * d);
    }
  }
  const cv = document.createElement('canvas'); cv.width = cv.height = s;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(s, s);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const l = h[y * s + ((x - 1 + s) % s)], r = h[y * s + ((x + 1) % s)];
    const u = h[((y - 1 + s) % s) * s + x], d = h[((y + 1) % s) * s + x];
    let nx = (l - r) * 1.6, ny = (u - d) * 1.6, nz = 1; const n = Math.hypot(nx, ny, nz);
    const i = (y * s + x) * 4;
    img.data[i] = (nx / n * 0.5 + 0.5) * 255; img.data[i + 1] = (ny / n * 0.5 + 0.5) * 255; img.data[i + 2] = (nz / n * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

// Weathered fence along the left verge: leaning posts and two sagging wires.
function fence(scene) {
  const rnd = mulberry(11);
  const posts = [], N = 22;
  const postGeo = new THREE.BoxGeometry(0.1, 1.25, 0.1); postGeo.translate(0, 0.5, 0);
  const mat = new THREE.MeshStandardMaterial({ color: '#6b5a48', roughness: 0.95 });
  const mesh = new THREE.InstancedMesh(postGeo, mat, N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < N; i++) {
    const z = -22 + i * 2.7 + (rnd() - 0.5) * 0.4;
    const off = ROAD_HALF + 2.3 + (rnd() - 0.5) * 0.3;
    const x = roadX(Math.min(z, 30)) - off * Math.sqrt(1 + 0) ;
    const y = height(x, z) - 0.12;
    e.set((rnd() - 0.5) * 0.12, rnd() * 3, (rnd() - 0.5) * 0.14);
    const sc = 0.85 + rnd() * 0.3;
    m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e), new THREE.Vector3(1, sc, 1));
    mesh.setMatrixAt(i, m);
    posts.push(new THREE.Vector3(x, y + 1.0 * sc, z), new THREE.Vector3(x, y + 0.62 * sc, z));
  }
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  const wmat = new THREE.LineBasicMaterial({ color: '#4a4038', transparent: true, opacity: 0.75 });
  for (const level of [0, 1]) {
    const pts = [];
    for (let i = 0; i < N - 1; i++) {
      const a = posts[i * 2 + level], b = posts[(i + 1) * 2 + level];
      for (let k = 0; k <= 8; k++) { const t = k / 8; pts.push(new THREE.Vector3().lerpVectors(a, b, t).add(new THREE.Vector3(0, -0.07 * Math.sin(Math.PI * t), 0))); }
    }
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wmat));
  }
}

// Distant ridges and a few trees on the skyline, sunk into the haze by the fog.
function horizon(scene) {
  const rnd = mulberry(5);
  const ridgeMat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1 });
  [[-120, 7, '#9aa88a', 0.012], [-180, 12, '#a7b2a0', 0.008]].forEach(([z, amp, col, f], j) => {
    const g = new THREE.PlaneGeometry(520, 40, 160, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), top = p.getY(i) > 0;
      p.setY(i, top ? -8 + amp * (0.55 * noise(x * f + j * 9, 1) + 0.45 * noise(x * f * 3.1, 4)) : -40);
    }
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, ridgeMat(col)); mesh.position.z = z; scene.add(mesh);
  });
  // trees: trunk + two blobs, low-poly
  const crown = new THREE.IcosahedronGeometry(1, 1), trunk = new THREE.CylinderGeometry(0.12, 0.18, 2, 5);
  const cm = new THREE.MeshStandardMaterial({ color: '#6c7a45', roughness: 1, flatShading: true });
  const tm = new THREE.MeshStandardMaterial({ color: '#5a4636', roughness: 1 });
  const spots = [[-26, -34], [-31, -40], [-22, -44], [24, -30], [30, -38], [36, -26], [-40, -22]];
  for (const [x, z] of spots) {
    const s = 2.2 + rnd() * 1.6, y = height(x, z);
    const t = new THREE.Mesh(trunk, tm); t.position.set(x, y + 1 * s * 0.6, z); t.scale.setScalar(s * 0.6); scene.add(t);
    for (let k = 0; k < 3; k++) {
      const c = new THREE.Mesh(crown, cm);
      c.position.set(x + (rnd() - 0.5) * s * 0.8, y + s * (1.5 + rnd() * 0.6), z + (rnd() - 0.5) * s * 0.8);
      c.scale.set(s * (0.7 + rnd() * 0.3), s * (0.6 + rnd() * 0.3), s * (0.7 + rnd() * 0.3));
      c.castShadow = true; scene.add(c);
    }
  }
}

// Grass blades and stones scattered along the verges for scale and parallax.
function scatter(scene, density = 1) {
  const rnd = mulberry(7);
  // grass tufts: three crossed blades, instanced
  const blade = new THREE.BufferGeometry();
  const bp = [], bc = [];
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI + rnd() * 0.4, w = 0.035, h = 0.32 + rnd() * 0.25, lean = (rnd() - 0.5) * 0.18;
    const cx = Math.cos(a) * w, cz = Math.sin(a) * w;
    bp.push(-cx, 0, -cz, cx, 0, cz, lean * Math.cos(a + 1.5), h, lean * Math.sin(a + 1.5));
    bc.push(0.55, 0.5, 0.28, 0.55, 0.5, 0.28, 0.93, 0.82, 0.55);
  }
  blade.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
  blade.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3));
  blade.computeVertexNormals();
  const gmat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 });
  const N = Math.round(7500 * density), tufts = new THREE.InstancedMesh(blade, gmat, N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
  const tint = new THREE.Color();
  let n = 0;
  for (let tries = 0; n < N && tries < N * 6; tries++) {
    const z = -30 + rnd() * 37, x = roadX(Math.min(z, 12)) + (rnd() - 0.5) * 40;
    const d = Math.abs(roadDist(x, z));
    if (d < ROAD_HALF + 0.15 && !(Math.abs(x - roadX(z)) < 0.22 && rnd() < 0.5)) continue; // keep the road clear (bar the crown)
    if (Math.abs(x - roadX(z)) < 0.22 && z > -4 && z < 3) continue;
    if (rnd() > 0.35 + 0.65 * Math.exp(-(((d - ROAD_HALF - 0.6) / 2.2) ** 2)) && d > ROAD_HALF) continue;
    ps.set(x, height(x, z) - 0.02, z);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * Math.PI * 2);
    const s = 0.45 + rnd() * 0.75; sc.set(s, s * (0.7 + rnd() * 0.6), s);
    tufts.setMatrixAt(n, m.compose(ps, q, sc));
    tufts.setColorAt(n, tint.setHSL(0.11 + rnd() * 0.05, 0.35 + rnd() * 0.2, 0.55 + rnd() * 0.2));
    n++;
  }
  tufts.count = n; tufts.receiveShadow = true; tufts.frustumCulled = false;
  scene.add(tufts);

  // stones
  const stone = new THREE.DodecahedronGeometry(1, 0);
  const smat = new THREE.MeshStandardMaterial({ color: '#8d8173', roughness: 0.95, flatShading: true });
  const S = Math.round(1100 * density), stones = new THREE.InstancedMesh(stone, smat, S);
  let k = 0;
  for (let tries = 0; k < S && tries < 9000; tries++) {
    const z = -26 + rnd() * 40, lat = (rnd() - 0.5) * 2 * (ROAD_HALF + 1.6), x = roadX(z) + lat;
    const onTrack = Math.abs(Math.abs(lat) - 0.76) < 0.35;
    if (onTrack) continue; // the wheel paths are worn clear
    const r = 0.012 + rnd() ** 4 * 0.14;
    ps.set(x, height(x, z) - r * 0.35, z);
    q.setFromEuler(new THREE.Euler(rnd() * 3, rnd() * 3, rnd() * 3));
    sc.set(r * (1 + rnd() * 0.6), r * 0.6, r);
    stones.setMatrixAt(k, m.compose(ps, q, sc));
    stones.setColorAt(k, tint.setHSL(0.08, 0.1 + rnd() * 0.1, 0.42 + rnd() * 0.2));
    k++;
  }
  stones.count = k; stones.castShadow = true; stones.receiveShadow = true;
  scene.add(stones);
}

function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Soft dust kicked up by the rear wheels on the dirt.
class Dust {
  constructor(scene) {
    this.max = 420; this.i = 0;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(this.max * 3); this.vel = new Float32Array(this.max * 3);
    this.life = new Float32Array(this.max).fill(1); this.size = new Float32Array(this.max);
    this.age = new Float32Array(this.max).fill(99);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('aAge', new THREE.BufferAttribute(this.age, 1));
    g.setAttribute('aLife', new THREE.BufferAttribute(this.life, 1));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    this.geo = g;
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uScale: { value: 400 }, uColor: { value: new THREE.Color('#d9c09b') } },
      vertexShader: `attribute float aAge; attribute float aLife; attribute float aSize; uniform float uScale; varying float vA;
        void main(){ float t = clamp(aAge / aLife, 0., 1.); vA = (1. - t) * smoothstep(0., .12, t);
          vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv;
          gl_PointSize = aSize * (0.6 + t * 2.2) * uScale / -mv.z; }`,
      fragmentShader: `uniform vec3 uColor; varying float vA;
        void main(){ vec2 p = gl_PointCoord - .5; float d = length(p); float a = smoothstep(.5, .0, d) * vA * .32;
          if (a < .003) discard; gl_FragColor = vec4(uColor, a); }`,
    });
    this.points = new THREE.Points(g, mat); this.points.frustumCulled = false; this.points.renderOrder = 2;
    scene.add(this.points);
  }
  emit(x, y, z, vx, vz, amount) {
    const i = this.i = (this.i + 1) % this.max;
    this.pos.set([x + (Math.random() - 0.5) * 0.2, y + 0.05, z + (Math.random() - 0.5) * 0.2], i * 3);
    this.vel.set([vx + (Math.random() - 0.5) * 0.8, 0.25 + Math.random() * 0.5, vz + (Math.random() - 0.5) * 0.8], i * 3);
    this.age[i] = 0; this.life[i] = 1.4 + Math.random() * 1.4; this.size[i] = (0.35 + Math.random() * 0.5) * amount;
  }
  update(dt) {
    let alive = false;
    for (let i = 0; i < this.max; i++) {
      if (this.age[i] > this.life[i]) continue;
      alive = true;
      this.age[i] += dt;
      const d = Math.exp(-dt * 1.6);
      this.vel[i * 3] *= d; this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * d + 0.05 * dt; this.vel[i * 3 + 2] *= d;
      this.pos[i * 3] += this.vel[i * 3] * dt + 0.25 * dt; // light breeze to the right
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
    }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.aAge.needsUpdate = true;
    this.geo.attributes.aLife.needsUpdate = this.geo.attributes.aSize.needsUpdate = true;
    return alive;
  }
}

// Terrain-conforming contact shadow under the car (the shadow map alone looks detached).
class ContactShadow {
  constructor(scene) {
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 256;
    const ctx = cv.getContext('2d');
    const g = ctx.createRadialGradient(64, 128, 4, 64, 128, 128);
    g.addColorStop(0, 'rgba(0,0,0,0.75)'); g.addColorStop(0.55, 'rgba(0,0,0,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.setTransform(1, 0, 0, 2, 0, -128); ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 256);
    this.geo = new THREE.PlaneGeometry(2.3, 6.0, 12, 24); this.geo.rotateX(-Math.PI / 2);
    this.base = this.geo.attributes.position.array.slice();
    this.mesh = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, opacity: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.mesh.renderOrder = 1; this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }
  update(x, z, heading, bodyLift) {
    const c = Math.cos(heading), s = Math.sin(heading), p = this.geo.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) {
      const lx = this.base[i], lz = this.base[i + 2];
      const wx = x + lx * c + lz * s, wz = z - lx * s + lz * c;
      p[i] = wx; p[i + 1] = height(wx, wz) + 0.012; p[i + 2] = wz;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.mesh.material.opacity = THREE.MathUtils.clamp(1.15 - bodyLift * 2.2, 0.35, 0.95);
  }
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

export async function createHero(canvas, { reducedMotion, onProgress, modelUrl, lowPower = false, coarse = false }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowPower, alpha: true, powerPreference: 'high-performance' });
  // DPR capped: 1.5 on touch screens, 1.25 on low-power devices, 2 elsewhere
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, lowPower ? 1.25 : coarse ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(HAZE, 28, 150);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 400);

  // late-afternoon sun from the back left: warm key, cool sky fill
  const sun = new THREE.DirectionalLight('#ffe2b8', 3.1);
  sun.position.set(-9, 11, -7); sun.target.position.set(1, 0, -2);
  sun.castShadow = true; sun.shadow.mapSize.set(lowPower ? 1024 : 2048, lowPower ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 14, bottom: -10, near: 1, far: 50 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
  scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight('#cfe3f0', '#7d6a4c', 1.0));

  const ground = new THREE.Mesh(terrainGeometry(), new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.97, metalness: 0, map: grainTexture(),
    normalMap: groundNormalTexture(), normalScale: new THREE.Vector2(0.9, 0.9),
  }));
  // grain and small-scale relief, mapped in world space
  ground.material.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = position.xz * 0.9;\n vNormalMapUv = position.xz * 0.55;');
  };
  ground.receiveShadow = true;
  scene.add(ground);
  scatter(scene, lowPower ? 0.55 : 1);
  fence(scene);
  horizon(scene);
  const dust = new Dust(scene);
  const contact = new ContactShadow(scene);

  // car
  const gltf = await loadModel(modelUrl, onProgress);
  const car = gltf.scene.getObjectByName('Car');
  const wheels = ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'].map((n) => car.getObjectByName(n));
  const hubs = wheels.map((w) => w.position.clone());
  car.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.material.map) o.material.map.anisotropy = 8; } });
  const rig = new THREE.Group(); rig.add(car); scene.add(rig);

  const vehicle = reducedMotion ? restingVehicle() : new Vehicle();
  const tmp = new THREE.Vector3(), inv = new THREE.Matrix4();
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');

  function pose() {
    const v = vehicle;
    rig.position.set(v.x, v.Y - CAR.hubY, v.z);
    euler.set(-v.P, v.heading, v.R); // pitch nose-up = negative rotation about local +X
    rig.quaternion.setFromEuler(euler);
    rig.updateMatrixWorld(true);
    inv.copy(rig.matrixWorld).invert();
    for (let i = 0; i < 4; i++) {
      const [wx, wz] = v.wheelXZ[i];
      tmp.set(wx, v.wheelY[i], wz).applyMatrix4(inv);
      // keep the wheel on its hub axis in the body's x/z, take only the vertical travel
      wheels[i].position.set(hubs[i].x, THREE.MathUtils.clamp(tmp.y, hubs[i].y - 0.11, hubs[i].y + 0.11), hubs[i].z);
      wheels[i].rotation.set(v.wheelSpin, i < 2 ? v.steer : 0, 0, 'YXZ');
    }
    contact.update(v.x, v.z, v.heading, v.Y - CAR.wheelR - (v.wheelY.reduce((a, b) => a + b, 0) / 4 - CAR.wheelR));
  }

  function frameCamera() {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1, aspect = w / h;
    renderer.setSize(w, h, false);
    camera.aspect = aspect;
    const cam = cameraFor(aspect);
    camera.fov = cam.fov;
    base.pos.set(...cam.position); base.target.set(...cam.target);
    aimCamera();
    camera.updateProjectionMatrix();
  }
  // cursor parallax: the camera drifts a few centimetres with the pointer, the target stays put
  function aimCamera() {
    camera.position.set(base.pos.x + look.x * 0.32, base.pos.y - look.y * 0.14, base.pos.z);
    camera.lookAt(base.target);
  }

  const base = { pos: new THREE.Vector3(), target: new THREE.Vector3() };
  const look = { x: 0, y: 0, tx: 0, ty: 0 };
  let simOn = false, running = false, acc = 0, last = 0, raf = 0, visible = true, done = reducedMotion;
  pose();
  frameCamera();
  renderer.render(scene, camera);

  function tick(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    acc += dt;
    let emitted = 0;
    if (!simOn) acc = 0;
    while (acc >= STEP) {
      vehicle.step(STEP); acc -= STEP;
      // dust from the rear wheels, more when braking
      const v = vehicle;
      if (Math.abs(v.v) > 0.4 && Math.random() < 0.55) {
        const amt = 0.7 + Math.min(1.4, Math.abs(v.a) * 0.25);
        for (const i of [2, 3]) {
          const [wx, wz] = v.wheelXZ[i];
          dust.emit(wx, v.wheelY[i] - CAR.wheelR, wz, -Math.sin(v.heading) * v.v * 0.15, -Math.cos(v.heading) * v.v * 0.15, amt);
          emitted++;
        }
      }
    }
    pose();
    const dustAlive = dust.update(dt);
    const k = 1 - Math.pow(0.9, dt * 60);
    look.x += (look.tx - look.x) * k; look.y += (look.ty - look.y) * k;
    const camMoving = Math.abs(look.tx - look.x) + Math.abs(look.ty - look.y) > 0.002;
    aimCamera();
    renderer.render(scene, camera);
    if ((vehicle.settled || !simOn) && !dustAlive && !camMoving) { running = false; if (!done) { done = true; api.onSettled?.(); } return; }
    if (visible) raf = requestAnimationFrame(tick);
  }

  const api = {
    // 0..1 as the hero scrolls away: the car pulls off its mark and drives past the camera
    setScroll(p) {
      if (reducedMotion) return;
      if (p > 0.005 && !vehicle.follow) vehicle.follow = true;
      if (!vehicle.follow) return;
      const e = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
      const t = PLAN.S_STOP + e * PLAN.DRIVE_OFF;
      if (Math.abs(t - vehicle.sTarget) < 1e-4) return;
      vehicle.sTarget = t; vehicle.settled = false; simOn = true;
      running = true; done = false;
      if (!raf && visible) { last = performance.now(); raf = requestAnimationFrame(tick); }
    },
    play() {
      if (reducedMotion) return;
      vehicle.reset(); simOn = true; done = false; running = true; acc = 0; last = performance.now();
      if (!raf) raf = requestAnimationFrame(tick);
    },
    resize() { frameCamera(); renderer.render(scene, camera); },
    setPointer(x, y) {
      if (reducedMotion || (Math.abs(x - look.tx) < 0.004 && Math.abs(y - look.ty) < 0.004)) return;
      look.tx = x; look.ty = y; running = true;
      if (!raf && visible) { last = performance.now(); raf = requestAnimationFrame(tick); }
    },
    setVisible(v) {
      visible = v;
      if (v && running && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    },
    renderNow() { renderer.render(scene, camera); },
    debugSeek(t) { // for screenshots: simulate to time t and render
      vehicle.reset(); running = false; if (raf) cancelAnimationFrame(raf), raf = 0;
      const n = Math.round(t / STEP);
      for (let i = 0; i < n; i++) vehicle.step(STEP);
      pose(); renderer.render(scene, camera);
    },
    get done() { return done; },
    onSettled: null,
  };
  return api;
}
