// Pixel math for the concrete mottle, shared by the bake worker and the page fallback.
import { noise } from './terrain.js';

export function mottlePixels(w, h) {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = x / 70, v = y / 70;
    let n = 0, a = 0.5, f = 1;
    for (let o = 0; o < 4; o++) { n += a * noise(u * f + o * 5.1, v * f - o * 2.7); a *= 0.5; f *= 2.1; }
    const stain = Math.max(0, noise(x / 38 + 9, y / 38 + 4) - 0.8) * 0.8;
    const t = (n - 0.47) * 1.3 - stain;
    const i = (y * w + x) * 4;
    const light = t > 0;
    d[i] = d[i + 1] = d[i + 2] = light ? 255 : 30; d[i + 3] = Math.min(34, Math.abs(t) * 70);
  }
  return d;
}
