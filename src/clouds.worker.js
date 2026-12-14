// Bakes fair-weather cumulus into RGBA pixels off the main thread. Lit from the low sun on the left.
import { noise } from './terrain.js';

self.onmessage = ({ data: { w, h } }) => {
  const d = new Uint8ClampedArray(w * h * 4);
  const fbm = (x, y, n = 6) => { let v = 0, a = 0.5, f = 1; for (let o = 0; o < n; o++) { v += a * noise(x * f + o * 7.3, y * f * 1.35 - o * 3.1); a *= 0.5; f *= 2.05; } return v; };
  // a coarse field picks where clouds sit, fine octaves build the cauliflower edges
  const dens = (x, y) => {
    const band = Math.exp(-(((y - 0.95) / 0.62) ** 2));
    const where = noise(x * 0.5 + 3, y * 0.8) - 0.6;
    return Math.max(0, (fbm(x, y) - 0.5 + where * 1.2) * 3.6) * band;
  };
  const sx = 6.5 / w, sy = 2.5 / h;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = i * sx, y = j * sy, c = dens(x, y), k = (j * w + i) * 4;
    if (c <= 0.002) continue;
    const toward = dens(x - 0.04, y - 0.07), lit = Math.max(-0.5, Math.min(0.5, (c - toward) * 3.2));
    const under = Math.min(1, Math.max(0, (y - 0.95) * 1.4)); // flat grey bellies
    const sh = 0.97 + lit * 0.12 - under * 0.07 - Math.max(0, 0.25 - c) * 0.3;
    d[k] = 250 * sh; d[k + 1] = 247 * sh; d[k + 2] = 242 * sh + 6;
    const fade = 1 - Math.max(0, (j / h - 0.7) / 0.3);
    d[k + 3] = Math.min(1, c * 2.2) ** 0.8 * 235 * fade;
  }
  self.postMessage(d.buffer, [d.buffer]);
};
