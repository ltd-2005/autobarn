import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { height, roadDist, roadX, noise, ROAD_HALF } from './terrain.js';
import { Vehicle, CAR, restingVehicle, PLAN } from './vehicle.js';
import { cameraFor } from './framing.js';
import { mountains, trees, flowers, foliage } from './landscape.js';
import { startWorld } from './world.js';

const HAZE = new THREE.Color('#e9d8bf'); // must match --haze in CSS (horizon colour)
const STEP = 1 / 240;

// hand the main thread back between build steps, so the intro keeps animating while the hill goes up
const yieldNow = () => (globalThis.scheduler?.yield ? scheduler.yield() : new Promise((r) => setTimeout(r, 0)));

// Terrain from the worker's grid (see world-data.js): dense around the road, coarse far away.
function terrainGeometry({ pos, col, idx, normal }) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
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

// Clods, pebbles and tyre-pressed grit as a normal map, from the worker's pixels.
function groundNormalTexture({ size: s, data }) {
  const cv = document.createElement('canvas'); cv.width = cv.height = s;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(s, s);
  img.data.set(data); ctx.putImageData(img, 0, 0);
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
    bc.push(0.36, 0.5, 0.2, 0.36, 0.5, 0.2, 0.7, 0.86, 0.45);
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
    tufts.setColorAt(n, tint.setHSL(0.23 + rnd() * 0.06, 0.4 + rnd() * 0.2, 0.42 + rnd() * 0.16));
    n++;
  }
  tufts.count = n; tufts.receiveShadow = true; tufts.frustumCulled = false;
  scene.add(tufts);

  // stones
  const stone = new THREE.IcosahedronGeometry(1, 0); // 20 faces, still reads as a chipped stone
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

export async function createHero(canvas, { reducedMotion, onProgress, modelUrl, lowPower = false, coarse = false, world }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowPower, alpha: true, powerPreference: 'high-performance' });
  // DPR capped: 1.5 on touch screens, 1.25 on low-power devices, 2 elsewhere
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, lowPower ? 1.25 : coarse ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(new THREE.Color('#9fb89a'), 70, 420); // green-grey air, so far pasture stays green
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 4000);

  // late-afternoon sun from the back left: warm key, cool sky fill
  const sun = new THREE.DirectionalLight('#ffe2b8', 3.1);
  sun.position.set(-9, 11, -7); sun.target.position.set(1, 0, -2);
  sun.castShadow = true; sun.shadow.mapSize.set(lowPower ? 1024 : 2048, lowPower ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 14, bottom: -10, near: 1, far: 50 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
  scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight('#cfe3f0', '#56693a', 1.0));

  // the terrain, ranges and forests are built in a worker while the page animates
  const data = await (world || startWorld({ lowPower }));
  const ground = new THREE.Mesh(terrainGeometry(data.terrain), new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.97, metalness: 0, map: grainTexture(),
    normalMap: groundNormalTexture(data.groundNormal), normalScale: new THREE.Vector2(0.9, 0.9),
  }));
  // grain and small-scale relief, mapped in world space
  ground.material.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = position.xz * 0.9;\n vNormalMapUv = position.xz * 0.55;');
  };
  ground.receiveShadow = true;
  scene.add(ground);
  await yieldNow();
  scatter(scene, lowPower ? 0.55 : 1);
  fence(scene);
  await yieldNow();
  const css = getComputedStyle(document.documentElement), v = (n, d) => css.getPropertyValue(n).trim() || d;
  const ranges = mountains(scene, { data, colors: { top: v('--sky-top', '#93bdd2'), mid: v('--sky-mid', '#cddde1'), haze: v('--haze', '#e9d8bf') } });
  await yieldNow();
  trees(scene, { lowPower });
  flowers(scene, { density: lowPower ? 0.55 : 1 });
  const dust = new Dust(scene);
  const contact = new ContactShadow(scene);

  // car
  const gltf = await loadModel(modelUrl, onProgress);
  const car = gltf.scene.getObjectByName('Car');
  const wheels = ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'].map((n) => car.getObjectByName(n));
  const hubs = wheels.map((w) => w.position.clone());
  car.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.material.map) o.material.map.anisotropy = 8; } });
  const rig = new THREE.Group(); rig.add(car); scene.add(rig);

  // plant models load after the car, so they never hold up the first frame
  let plants = null;
  const foliageUrl = modelUrl.endsWith('.json') ? null : new URL('foliage.glb', modelUrl).href;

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
    ranges.setHeight(h * renderer.getPixelRatio());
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
  // compile every shader without blocking the page (parallel compile where the GPU driver has it)
  await renderer.compileAsync(scene, camera).catch(() => {});
  // upload the textures one per task, so no single frame carries them all
  const textures = new Set();
  scene.traverse((o) => { if (o.material) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap']) if (o.material[k]) textures.add(o.material[k]); });
  for (const t of textures) { renderer.initTexture(t); await yieldNow(); }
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
    plants?.update(now / 1000);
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
    // for QA: triangles per drawn object and the time a full frame takes (scripts/polys.mjs)
    stats() {
      const rows = [];
      scene.traverseVisible((o) => {
        if (!(o.isMesh || o.isLine || o.isPoints) || !o.geometry) return;
        const g = o.geometry, n = g.index ? g.index.count : g.attributes.position.count;
        const tris = o.isMesh ? n / 3 : 0, inst = o.isInstancedMesh ? o.count : 1;
        rows.push({ name: o.name || o.parent?.name || o.type, tris, inst, total: tris * inst });
      });
      renderer.info.reset(); renderer.info.autoReset = false; renderer.render(scene, camera);
      const info = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
      renderer.info.autoReset = true;
      return { rows, info };
    },
    bench(n = 30) {
      const gl = renderer.getContext(), px = new Uint8Array(4);
      renderer.render(scene, camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const t0 = performance.now();
      for (let i = 0; i < n; i++) { renderer.render(scene, camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
      return (performance.now() - t0) / n;
    },
    get done() { return done; },
    onSettled: null,
  };
  // the plants' shaders compile off to the side, then the plants join the scene
  if (foliageUrl) loadOnce(foliageUrl).then(async (g) => {
    const group = new THREE.Group(), p = foliage(group, g, { lowPower });
    await renderer.compileAsync(group, camera, scene).catch(() => {});
    scene.add(group); plants = p;
    if (!running) renderer.render(scene, camera);
  }, (e) => console.warn('foliage skipped', e));
  return api;
}
