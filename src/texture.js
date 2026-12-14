// Background materials, baked once to canvases and handed to CSS as image URLs:
// paper grain (a small tile), a soft concrete mottle (one stretched sheet) and a
// diamond tread plate for the workshop section.
import { bakeOff } from './bake.js';
import { mottlePixels } from './texture-pixels.js';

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
// The pixels are computed in the bake worker; the page only draws them if the worker can't run.
export function mottle(w = 480, h = 300) {
  return bakeOff('mottle', { w, h }, () => {
    const cv = canvas(w, h), ctx = cv.getContext('2d');
    ctx.putImageData(new ImageData(mottlePixels(w, h), w, h), 0, 0);
    return url(cv);
  });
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
