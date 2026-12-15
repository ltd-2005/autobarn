// Pixel math for the garage textures, run in garage.worker.js (or on the page if workers fail).
// Everything comes back as raw RGBA arrays, so three.js uploads them without an image decode.
import { noise, fbm, mulberry } from './noise.js';

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Tileable fbm: blend the field with copies shifted by one period, so the texture wraps without a seam.
function tfbm(x, y, W, H, scale, oct) {
  const tx = x / W, ty = y / H;
  const f = (a, b) => fbm(a * scale, b * scale, oct);
  const a = f(x / W * W, y), b = f((x - W), y), c = f(x, y - H), d = f(x - W, y - H);
  return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
}

// Interlocking concrete pavers in a stretcher bond, 2 m per tile: albedo (with joints and per-stone
// tone) and a normal map (bevelled edges), so a grazing key light picks out every stone.
export function paverPixels(S = 1024) {
  const PW = 128, PH = 64, J = 1.6, B = 7; // paver 25 x 12.5 cm, joint, bevel (px)
  const rnd = mulberry(5), tone = new Float32Array(16 * 8 * 2).map(() => rnd());
  const h = new Float32Array(S * S), alb = new Uint8ClampedArray(S * S * 4), nrm = new Uint8ClampedArray(S * S * 4);
  for (let y = 0; y < S; y++) {
    const row = (y / PH) | 0, ly = y - row * PH, off = row & 1 ? PW / 2 : 0;
    for (let x = 0; x < S; x++) {
      const xs = (x + off) % S, col = (xs / PW) | 0, lx = xs - col * PW;
      // the long edges zigzag a little, like interlocking stones
      const zig = 5 * Math.abs(((lx / 32) % 2) - 1) - 2.5;
      const d = Math.min(lx, PW - lx, ly - zig, PH - ly + zig);
      const hh = smooth(J, J + B, d), t = tone[(row % 16) * 8 + col];
      const speck = (rnd() - 0.5) * 0.09, pit = rnd() < 0.012 ? -0.12 : 0;
      const g = (0.64 + t * 0.2 + speck + pit) * (0.7 + 0.3 * hh);
      const i = (y * S + x) * 4;
      alb[i] = g * 178; alb[i + 1] = g * 179; alb[i + 2] = g * 176; alb[i + 3] = 255;
      h[y * S + x] = hh + speck * 0.15;
    }
  }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const at = (a, b) => h[((b + S) % S) * S + ((a + S) % S)];
    const dx = (at(x + 1, y) - at(x - 1, y)) * 1.6, dy = (at(x, y + 1) - at(x, y - 1)) * 1.6;
    const l = Math.hypot(dx, dy, 1), i = (y * S + x) * 4;
    nrm[i] = (-dx / l * 0.5 + 0.5) * 255; nrm[i + 1] = (dy / l * 0.5 + 0.5) * 255; nrm[i + 2] = (1 / l * 0.5 + 0.5) * 255; nrm[i + 3] = 255;
  }
  return { alb, nrm, S };
}

// Large-scale grime over the whole floor (one sheet, ~40 m): darker bays, tyre lanes and oil spots.
export function grimePixels(S = 256) {
  const d = new Uint8ClampedArray(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let g = 0.82 + (fbm(x / 22, y / 22, 4) - 0.5) * 0.35;
    g -= Math.max(0, fbm(x / 7 + 30, y / 7, 3) - 0.62) * 1.1; // oil spots
    const i = (y * S + x) * 4;
    d[i] = d[i + 1] = d[i + 2] = Math.max(0, Math.min(1, g)) * 255; d[i + 3] = 255;
  }
  return { d, S };
}

// Cast-in-place concrete wall, one formwork panel (3.2 m wide, full wall height 3 m) that repeats
// sideways: mottled grey, tie holes, a vertical joint, rain-like streaks and the blue-grey base band.
export function wallPixels(W = 512, H = 512) {
  const d = new Uint8ClampedArray(W * H * 4), rnd = mulberry(9);
  const streaks = Array.from({ length: 9 }, () => ({ x: rnd() * W, w: 3 + rnd() * 10, len: 0.2 + rnd() * 0.5, k: 0.04 + rnd() * 0.07 }));
  const BAND = 0.3; // base band: bottom 30% of the height (about 0.9 m)
  for (let y = 0; y < H; y++) {
    const v = 1 - y / H; // 0 = top of the wall (row 0 is the bottom: data textures aren't flipped)
    for (let x = 0; x < W; x++) {
      let g = 0.74 + (tfbm(x, y, W, H, 1 / 40, 4) - 0.5) * 0.22 + (rnd() - 0.5) * 0.05;
      g += (tfbm(x, y, W, H, 1 / 9, 2) - 0.5) * 0.06;
      for (const s of streaks) { const dx = Math.min(Math.abs(x - s.x), W - Math.abs(x - s.x)); if (dx < s.w && v < s.len) g -= s.k * (1 - dx / s.w) * (1 - v / s.len); }
      // tie holes in a grid
      const hx = (x % 128) - 64, hy = ((y + 40) % 170) - 85;
      if (hx * hx + hy * hy < 9) g -= 0.25;
      // vertical formwork joint at the tile edge, with a lit lip beside it
      const jx = Math.min(x, W - x);
      if (jx < 2) g *= 0.55; else if (jx < 4) g += 0.05;
      let r = g, gg = g, b = g * 0.985;
      if (v > 1 - BAND) { // painted base band, worn at the top edge
        const t = smooth(1 - BAND, 1 - BAND + 0.008, v) * (0.9 + 0.1 * noise(x / 6, 3));
        const p = 0.5 + (rnd() - 0.5) * 0.03 + (noise(x / 30, y / 30) - 0.5) * 0.06;
        r = r * (1 - t) + p * 0.86 * t; gg = gg * (1 - t) + p * 0.92 * t; b = b * (1 - t) + p * 1.0 * t;
      }
      const i = (y * W + x) * 4;
      d[i] = r * 255; d[i + 1] = gg * 255; d[i + 2] = b * 255; d[i + 3] = 255;
    }
  }
  return { d, W, H };
}

export function garagePixels({ lowPower = false } = {}) {
  const p = paverPixels(lowPower ? 512 : 1024);
  // at 512 px a stone is half the pixels, so the stones keep their size by tiling every 1 m (see scene)
  return { paver: p, grime: grimePixels(256), wall: wallPixels(512, 512) };
}
