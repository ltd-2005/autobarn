// Background materials, baked once to canvases and handed to CSS as image URLs:
// paper grain (a small tile), a soft concrete mottle (one stretched sheet) and a
// diamond tread plate for the workshop section.
import { noise } from './terrain.js';

const url = (cv) => new Promise((res) => cv.toBlob((b) => res(b ? URL.createObjectURL(b) : cv.toDataURL()), 'image/png'));
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

export function grain(size = 256) {
  const cv = canvas(size, size), ctx = cv.getContext('2d'), img = ctx.createImageData(size, size), d = img.data;
  for (let i = 0; i < size * size; i++) {
    const v = Math.random();
    const g = 128 + (v - 0.5) * 255;
    d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = g; d[i * 4 + 3] = Math.abs(v - 0.5) * 70; // sparse dark and light specks
  }
  ctx.putImageData(img, 0, 0);
  return url(cv);
}

// Poured-concrete floor: large soft clouds of tone with a few faint darker stains.
export function mottle(w = 480, h = 300) {
  const cv = canvas(w, h), ctx = cv.getContext('2d'), img = ctx.createImageData(w, h), d = img.data;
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
  ctx.putImageData(img, 0, 0);
  return url(cv);
}

// Diamond tread plate: pairs of raised lozenges at right angles, lit from the top left.
export function plate(s = 56) {
  const cv = canvas(s, s), ctx = cv.getContext('2d');
  const boss = (cx, cy, rot) => {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
    const L = s * 0.36, W = s * 0.07;
    ctx.beginPath(); ctx.ellipse(1, 1.2, L / 2, W / 2, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, 0, L / 2, W / 2, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fill();
    ctx.restore();
  };
  boss(s * 0.25, s * 0.25, Math.PI / 4); boss(s * 0.75, s * 0.75, Math.PI / 4);
  boss(s * 0.75, s * 0.25, -Math.PI / 4); boss(s * 0.25, s * 0.75, -Math.PI / 4);
  return url(cv);
}
