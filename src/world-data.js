// The heavy, pure-number half of the hero landscape: the terrain mesh, the ground normal map, the
// canopy textures, the three mountain ranges and the forests on them. No DOM and no GPU here, so it
// runs in a worker (world.worker.js) and the page keeps animating while the hill is built. The
// numbers are exactly the ones the main thread used to compute; scene.js and landscape.js only wrap
// them in meshes and textures.
import { Color, MathUtils, BufferGeometry, BufferAttribute, Matrix4, Quaternion, Euler, Vector3 } from 'three';
import { height, roadDist, roadX, noise, ROAD_HALF } from './terrain.js';

export function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// index list -> typed array, the same type three picks for setIndex(array)
const indexArray = (idx) => { for (let i = idx.length - 1; i >= 0; i--) if (idx[i] >= 65535) return new Uint32Array(idx); return new Uint16Array(idx); };
function withNormals(pos, idx) {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setIndex(new BufferAttribute(idx, 1));
  g.computeVertexNormals();
  return g.attributes.normal.array;
}

// ---- terrain: near-uniform grid that is dense around the road and coarse far away ----------
export function terrainData() {
  const nx = 160, nz = 200; // warped, so the road keeps its density while the far fields go coarse
  const warp = (u, span, k) => Math.sign(u) * span * (Math.exp(k * Math.abs(u)) - 1) / (Math.exp(k) - 1);
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3), col = new Float32Array(pos.length);
  const dirt = new Color('#9c7a57'), dirtDark = new Color('#6f5239'), rut = new Color('#5a4230');
  const grass = new Color('#5e8a36'), grassDry = new Color('#86a84a'), grassDeep = new Color('#3c6a2a');
  const hedge = new Color('#2c4a20');
  const c = new Color();
  let p = 0;
  for (let j = 0; j <= nz; j++) {
    // z from far (-140) to behind the camera (+22), densest around the climb and the stop
    const v = j / nz;
    const z = v < 0.7 ? -6 - warp(1 - v / 0.7, 300, 3.6) : -6 + ((v - 0.7) / 0.3) * 28;
    for (let i = 0; i <= nx; i++) {
      const u = (i / nx) * 2 - 1;
      const x = roadX(Math.min(z, 12)) * 0.7 + warp(u, 280, 3.9);
      const y = height(x, z);
      pos[p] = x; pos[p + 1] = y; pos[p + 2] = z;
      const d = Math.abs(roadDist(x, z));
      const n1 = noise(x * 0.35, z * 0.35), n2 = noise(x * 2.1, z * 2.1), n3 = noise(x * 0.06 + 3, z * 0.06);
      // fields
      c.copy(grass).lerp(grassDry, n1 * 0.9).lerp(grassDeep, Math.max(0, n3 - 0.45) * 1.4);
      c.multiplyScalar(0.88 + n2 * 0.22);
      // past the valley: a patchwork of green pastures in different shades, hedged by darker lines
      if (z < -30) {
        const fx = x / 34 + noise(x * 0.01, z * 0.01) * 1.6, fz = z / 22 + noise(x * 0.012 + 5, z * 0.012) * 1.2;
        const cell = noise(Math.floor(fx) * 1.7, Math.floor(fz) * 2.3), edge = Math.min(fx - Math.floor(fx), Math.ceil(fx) - fx, fz - Math.floor(fz), Math.ceil(fz) - fz);
        const fieldCol = cell < 0.33 ? grassDeep : cell < 0.62 ? grassDry : cell < 0.8 ? grass : hedge;
        const w = MathUtils.smoothstep(-z, 30, 60) * 0.75;
        c.lerp(fieldCol, w);
        if (edge < 0.035) c.lerp(hedge, w * 0.9);
      }
      // road
      const roadMix = 1 - MathUtils.smoothstep(d, ROAD_HALF - 0.3, ROAD_HALF + 0.9);
      if (roadMix > 0) {
        const lat = Math.abs(x - roadX(z));
        const tracks = Math.exp(-(((lat - 0.76) / 0.22) ** 2));
        const dc = new Color().copy(dirt).lerp(dirtDark, n2 * 0.5).lerp(rut, tracks * 0.55);
        // a strip of grass survives between the wheel tracks
        const crown = Math.exp(-((lat / 0.28) ** 2)) * 0.6 * (0.6 + 0.4 * n2);
        dc.lerp(grass, crown);
        c.lerp(dc, roadMix);
      }
      col[p] = c.r; col[p + 1] = c.g; col[p + 2] = c.b;
      p += 3;
    }
  }
  const list = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, d = a + nx + 1, e = d + 1;
    list.push(a, d, b, b, d, e);
  }
  const idx = indexArray(list);
  return { pos, col, idx, normal: withNormals(pos, idx) };
}

// ---- clods, pebbles and tyre-pressed grit as normal-map pixels (multi-octave noise -> slopes) ----
export function groundNormalPixels() {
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
  const data = new Uint8ClampedArray(s * s * 4);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const l = h[y * s + ((x - 1 + s) % s)], r = h[y * s + ((x + 1) % s)];
    const u = h[((y - 1 + s) % s) * s + x], d = h[((y + 1) % s) * s + x];
    let nx = (l - r) * 1.6, ny = (u - d) * 1.6, nz = 1; const n = Math.hypot(nx, ny, nz);
    const i = (y * s + x) * 4;
    data[i] = (nx / n * 0.5 + 0.5) * 255; data[i + 1] = (ny / n * 0.5 + 0.5) * 255; data[i + 2] = (nz / n * 0.5 + 0.5) * 255; data[i + 3] = 255;
  }
  return { size: s, data };
}

// ---- ridged multifractal with a little domain warp: sharp crests, soft valleys ----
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

// ---- tree-crown bumps as normal-map and shade pixels: reads as forest canopy on the ranges ----
export function canopyPixels() {
  const s = 256, h = new Float32Array(s * s), rnd = mulberry(21);
  for (let i = 0; i < 2600; i++) {
    const cx = rnd() * s, cy = rnd() * s, r = 3 + rnd() * 4;
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      const d = Math.hypot(x, y) / r; if (d > 1) continue;
      const px = (((cx + x) | 0) % s + s) % s, py = (((cy + y) | 0) % s + s) % s;
      h[py * s + px] = Math.max(h[py * s + px], r * 0.35 * Math.sqrt(1 - d * d));
    }
  }
  const normal = new Uint8ClampedArray(s * s * 4);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const l = h[y * s + ((x - 1 + s) % s)], r = h[y * s + ((x + 1) % s)];
    const u = h[((y - 1 + s) % s) * s + x], d = h[((y + 1) % s) * s + x];
    const nx = (l - r) * 0.9, ny = (u - d) * 0.9, n = Math.hypot(nx, ny, 1), i = (y * s + x) * 4;
    normal[i] = (nx / n * 0.5 + 0.5) * 255; normal[i + 1] = (ny / n * 0.5 + 0.5) * 255; normal[i + 2] = (1 / n * 0.5 + 0.5) * 255; normal[i + 3] = 255;
  }
  // shade: deep gaps between crowns, crowns lit from above, so the slope reads as treetops
  const shade = new Uint8ClampedArray(s * s * 4);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const v = h[y * s + x], up = h[((y - 1 + s) % s) * s + x], i = (y * s + x) * 4;
    const l = v <= 0 ? 0.42 : Math.min(1.12, 0.62 + v * 0.16 + (v - up) * 0.25);
    shade[i] = shade[i + 1] = shade[i + 2] = Math.min(255, l * 228); shade[i + 3] = 255;
  }
  return { size: s, normal, shade };
}

// ---- one range: a heightfield strip centred at distance D, peaks reaching `peak` degrees above the eye ----
function rangeData({ D, width, depth, peak, scale, seed, nx, nz, colors, air, mist, autumn = 0 }) {
  const eye = 1.1, top = Math.tan((peak * Math.PI) / 180) * D, base = -0.035 * D;
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3), col = new Float32Array(pos.length), airA = new Float32Array((nx + 1) * (nz + 1));
  const c = new Color(), [forest, ridge, valley, rock] = colors.map((h) => new Color(h));
  const leaf = [new Color('#9a4a22'), new Color('#b8862e'), new Color('#7d2f1f')];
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
  const list = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, d = a + nx + 1, e = d + 1; list.push(a, d, b, b, d, e); }
  const idx = indexArray(list);
  return { pos, col, air: airA, idx, normal: withNormals(pos, idx), nx, nz, D, base, top };
}

// ---- forest on a range: spruces and round crowns standing on its heightfield, as instance data ----
// Trees are scaled with distance (each covers roughly the same few dozen pixels) and take the same
// sky mix as the slope under them. Returns, per kind (spruce, crown), matrices, colours and air.
function forestData(R, { count, size, seed, spruceShare, greens, xSpan }) {
  const rnd = mulberry(seed), { pos, air, nx, nz, base } = R;
  const made = [[], []];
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
  const m4 = new Matrix4(), q = new Quaternion(), e = new Euler(), c = new Color();
  return made.map((list, kind) => {
    const mats = new Float32Array(list.length * 16), cols = new Float32Array(list.length * 3), airI = new Float32Array(list.length);
    list.forEach(([x, y, z, s, r, ai, h], k) => {
      e.set(0, r, 0); q.setFromEuler(e);
      m4.compose(new Vector3(x, y, z), q, new Vector3(s * (kind ? 1.1 : 1), s * (kind ? 0.9 : 1.15), s * (kind ? 1.1 : 1)));
      m4.toArray(mats, k * 16);
      c.set(greens[kind][(h * greens[kind].length) | 0]).multiplyScalar(0.88 + h * 0.24);
      c.toArray(cols, k * 3); airI[k] = ai;
    });
    return { count: list.length, mats, cols, air: airI };
  });
}

// ---- the far landscape: three ranges of forested mountains, far to near ----
export function mountainData({ lowPower = false } = {}) {
  const q = lowPower ? 0.6 : 1, R = (n) => Math.round(n * q);
  // grids are about a third of what they were: the canopy normal map and the trees carry the detail,
  // the mesh only has to hold the ridgelines
  const far = rangeData({ D: 2600, width: 7600, depth: 1500, peak: 4.8, scale: 900, seed: 3, nx: R(230), nz: R(30),
    colors: ['#4d6b58', '#6f8c6e', '#3c5747', '#4d6b58'], air: 0.42, mist: 0.4 });
  const mid = rangeData({ D: 1250, width: 3800, depth: 760, peak: 3.0, scale: 430, seed: 9, nx: R(250), nz: R(38),
    colors: ['#36583a', '#5f8250', '#263f29', '#36583a'], air: 0.24, mist: 0.45 });
  const near = rangeData({ D: 520, width: 1700, depth: 340, peak: 2.0, scale: 190, seed: 17, nx: R(290), nz: R(46),
    colors: ['#2f5226', '#58803a', '#1f3a19', '#2f5226'], air: 0.1, mist: 0.5 });
  // every range is forested to the ridgelines: dark spruce with lighter round crowns between.
  // Fewer, slightly larger trees (and 8-9 triangle models in landscape.js) keep the same cover.
  const spruce = ['#24401f', '#2c4a24', '#1f3a1c', '#33522a'], crown = ['#2f5524', '#3a6228', '#436c2c', '#355b26'];
  const forests = [
    forestData(far, { count: R(9000), size: 18, seed: 41, spruceShare: 0.6, greens: [spruce, crown], xSpan: 0.56 }),
    forestData(mid, { count: R(11000), size: 8.2, seed: 42, spruceShare: 0.62, greens: [spruce, crown], xSpan: 0.56 }),
    forestData(near, { count: R(14500), size: 3.9, seed: 43, spruceShare: 0.6, greens: [spruce, crown], xSpan: 0.5 }),
  ];
  const strip = ({ pos, col, air, idx, normal, D }) => ({ pos, col, air, idx, normal, D });
  return { ranges: [far, mid, near].map(strip), forests };
}

// Everything the worker builds, and the buffers to hand over without copying.
export function buildWorldData({ lowPower = false } = {}) {
  const terrain = terrainData(), groundNormal = groundNormalPixels(), canopy = canopyPixels(), mountains = mountainData({ lowPower });
  const transfer = [terrain.pos, terrain.col, terrain.idx, terrain.normal, groundNormal.data, canopy.normal, canopy.shade];
  mountains.ranges.forEach((r) => transfer.push(r.pos, r.col, r.air, r.idx, r.normal));
  mountains.forests.forEach((f) => f.forEach((k) => transfer.push(k.mats, k.cols, k.air)));
  return { data: { terrain, groundNormal, canopy, mountains }, transfer: transfer.map((a) => a.buffer) };
}
