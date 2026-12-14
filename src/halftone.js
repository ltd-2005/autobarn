// Halftone placeholder art: a light source, a horizon and a few soft shapes in a 45° dot screen,
// so each empty photo frame reads like a different photo. Pure drawing on any 2D context, so it can
// run in the bake worker (OffscreenCanvas) or, as a fallback, on the page.
function hash(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
function rng(seed) { return () => ((seed = Math.imul(seed ^ (seed >>> 15), 2246822507) ^ Math.imul(seed ^ (seed >>> 13), 3266489909)) >>> 0) / 4294967296; }

export function halftoneSize(w, h) {
  const scale = Math.min(1.5, 900 / Math.max(w, h));
  return [Math.max(60, Math.round(w * scale)), Math.max(60, Math.round(h * scale))];
}

export function drawHalftone(g, W, H, slot, colors) {
  g.fillStyle = colors[0]; g.fillRect(0, 0, W, H);
  const r = rng(hash(slot));
  const lx = r() * W, ly = r() * H * 0.6, hz = H * (0.45 + r() * 0.3);
  const blobs = Array.from({ length: 4 }, () => ({ x: r() * W, y: hz + (r() - 0.3) * H * 0.5, rx: W * (0.12 + r() * 0.3), ry: H * (0.08 + r() * 0.2), k: 0.4 + r() * 0.6 }));
  const step = Math.max(6, Math.round(Math.min(W, H) / 46));
  g.fillStyle = colors[1];
  const ang = Math.PI / 4, ca = Math.cos(ang), sa = Math.sin(ang), D = Math.hypot(W, H);
  for (let v = -D; v < D; v += step) for (let u = -D; u < D; u += step) {
    const x = W / 2 + u * ca - v * sa, y = H / 2 + u * sa + v * ca;
    if (x < -step || y < -step || x > W + step || y > H + step) continue;
    let t = 0.18 + 0.5 * Math.min(1, Math.hypot(x - lx, y - ly) / (D * 0.7)); // darker away from the light
    if (y > hz) t += 0.18;
    for (const b of blobs) { const d = ((x - b.x) / b.rx) ** 2 + ((y - b.y) / b.ry) ** 2; if (d < 1) t += (1 - d) * 0.35 * b.k; }
    const rad = (step / 2) * Math.sqrt(Math.min(1, Math.max(0, t)));
    if (rad > 0.4) { g.beginPath(); g.arc(x, y, rad, 0, 6.2832); g.fill(); }
  }
}
