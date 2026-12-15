// Small effects, each one self-contained. Pointer effects read a cached pointer and write transforms
// once per frame from the GSAP ticker; nothing here reads layout inside a pointer or scroll handler.
import { gsap } from 'gsap';
import { reducedMotion, fancyPointer, finePointer } from './env.js';

// ---- odometer: digit wheels that roll like the real thing -------------------------------
export function odometer(el, digits = +el.dataset.digits || 5) {
  el.textContent = '';
  const wheels = [];
  for (let i = 0; i < digits; i++) {
    const dg = document.createElement('span'); dg.className = 'dg';
    const strip = document.createElement('span');
    for (let n = 0; n <= 10; n++) { const s = document.createElement('span'); s.textContent = n % 10; strip.append(s); }
    dg.append(strip); el.append(dg); wheels.push(strip);
    if (+el.dataset.dot === i + 1) { const d = document.createElement('span'); d.className = 'odo-dot'; d.textContent = '.'; el.append(d); }
  }
  let last = '';
  // value may be fractional: the last wheel turns continuously and carries into the next like a real odometer
  return function set(value) {
    const out = [], v = Math.max(0, value);
    for (let i = 0; i < digits; i++) {
      const place = 10 ** (digits - 1 - i);
      out[i] = (Math.floor(v / place) % 10) + Math.max(0, (v % place) - (place - 1));
    }
    const key = out.map((p) => p.toFixed(3)).join();
    if (key === last) return; last = key;
    out.forEach((p, i) => { wheels[i].style.transform = `translate3d(0,${(-p * 100 / 11).toFixed(3)}%,0)`; });
  };
}

// ---- kinetic titles: every word of a title rises in at once, highlights included ----------
// <strong> words keep their colour from the first frame, so a two-colour line never arrives in two goes.
export function splitKinetic(el) {
  if (!el.dataset.html) { el.dataset.html = el.innerHTML; el.dataset.text = el.textContent.trim().replace(/\s+/g, ' '); }
  el.setAttribute('aria-label', el.dataset.text);
  const src = document.createElement('div'); src.innerHTML = el.dataset.html;
  el.textContent = '';
  let k = 0;
  const add = (word, wrap) => {
    const o = document.createElement('span'); o.className = 'kw'; o.setAttribute('aria-hidden', 'true');
    const s = document.createElement('span'); s.style.setProperty('--k', k++);
    if (wrap) { const w = document.createElement(wrap); w.textContent = word; s.append(w); } else s.textContent = word;
    o.append(s); el.append(o, ' ');
  };
  src.childNodes.forEach((n) => {
    const wrap = n.nodeType === 1 ? n.tagName.toLowerCase() : null;
    n.textContent.split(/\s+/).filter(Boolean).forEach((w) => add(w, wrap));
  });
}

// ---- hero headline: letters drop in and settle on their springs ------------------------
export function splitChars(el) {
  const text = el.textContent; el.textContent = '';
  const chars = [];
  for (const c of text) {
    const s = document.createElement('span');
    if (c === ' ') { s.className = 'sp'; } else { s.className = 'ch'; s.textContent = c; chars.push(s); }
    el.append(s);
  }
  return chars;
}

// ---- buttons: the label rolls up to a second copy of itself on hover; the button never moves ----
export function rollLabels(els) {
  els.forEach((el) => {
    if (el.querySelector('.bl')) return;
    const t = el.textContent.trim();
    el.textContent = '';
    const bl = document.createElement('span'); bl.className = 'bl';
    const inner = document.createElement('span');
    const a = document.createElement('span'); a.textContent = t;
    const b = document.createElement('span'); b.textContent = t; b.setAttribute('aria-hidden', 'true');
    inner.append(a, b); bl.append(inner); el.append(bl);
  });
}

// ---- photo frames tilt toward the pointer --------------------------------------------
export function tilt(els) {
  if (!fancyPointer) return;
  els.forEach((el) => {
    const rx = gsap.quickTo(el, 'rotationX', { duration: 0.8, ease: 'power3' }), ry = gsap.quickTo(el, 'rotationY', { duration: 0.8, ease: 'power3' });
    let r = null;
    gsap.set(el, { transformPerspective: 900 });
    el.addEventListener('pointerenter', () => { r = el.getBoundingClientRect(); });
    el.addEventListener('pointermove', (e) => { if (!r) return; ry(((e.clientX - r.left) / r.width - 0.5) * 9); rx(-((e.clientY - r.top) / r.height - 0.5) * 7); }, { passive: true });
    el.addEventListener('pointerleave', () => { rx(0); ry(0); r = null; });
  });
}

// ---- services: the row's photo follows the pointer --------------------------------------
export function followPhoto(list, box, paint, ready = Promise.resolve()) {
  if (!fancyPointer) return;
  const rows = [...list.querySelectorAll('li')];
  rows.forEach((li) => { const f = li.querySelector('.ph').cloneNode(false); f.className = 'ph'; f.dataset.slot = li.dataset.slot; box.append(f); });
  const frames = [...box.children];
  const W = () => box.offsetWidth, H = () => box.offsetHeight;
  let w = 0, h = 0;
  const x = gsap.quickTo(box, 'x', { duration: 0.55, ease: 'power3' }), y = gsap.quickTo(box, 'y', { duration: 0.55, ease: 'power3' });
  const rot = gsap.quickTo(box, 'rotation', { duration: 0.6, ease: 'power3' });
  let lastX = 0, shown = false;
  list.addEventListener('pointerenter', (e) => { w = W(); h = H(); gsap.set(box, { x: e.clientX - w / 2, y: e.clientY - h * 0.6 }); lastX = e.clientX; });
  list.addEventListener('pointermove', (e) => {
    x(e.clientX - w / 2 + 40); y(e.clientY - h * 0.6);
    rot(Math.max(-8, Math.min(8, (e.clientX - lastX) * 0.6))); lastX = e.clientX;
  }, { passive: true });
  // the photos load once the car is in and the list is within two screens, so the first hover finds them
  // ready (they used to arrive from the hidden in-row thumbs, which fetched the largest files; those are
  // skipped now). A hover before that builds them at once.
  const build = () => { if (shown) return; shown = true; io.disconnect(); frames.forEach((f) => { f.prepend(Object.assign(document.createElement('div'), { className: 'media' })); paint(f); }); };
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) build(); }, { rootMargin: '200% 0px' });
  ready.then(() => { if (!shown) io.observe(list); });
  rows.forEach((li, i) => li.addEventListener('pointerenter', () => {
    frames.forEach((f, j) => f.classList.toggle('cur', i === j));
    build();
    box.classList.add('show');
  }));
  list.addEventListener('pointerleave', () => { box.classList.remove('show'); rot(0); });
}

// ---- before and after ------------------------------------------------------------------
export function beforeAfter(el) {
  const range = el.querySelector('.ba-range');
  const set = (v) => { el.style.setProperty('--ba', v + '%'); range.value = v; };
  range.addEventListener('input', () => set(+range.value));
  if (finePointer) {
    let r = null;
    el.addEventListener('pointerenter', () => { r = el.getBoundingClientRect(); });
    el.addEventListener('pointermove', (e) => { if (r) set(Math.round(Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100)))); }, { passive: true });
  }
  return set;
}

// ---- ordered (Bayer) dither: a rust gradient in four flat inks, baked once ----------------
export function ditherTexture(colors = ['#3a1a0c', '#8a3b16', '#d2691e', '#f2a516'], w = 160, h = 120) {
  const m = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'), img = g.createImageData(w, h);
  const rgb = colors.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    // light from the top right, streaks running down like rust stains
    const streak = 0.12 * Math.sin(x * 0.21 + Math.sin(x * 0.05) * 3) + 0.08 * Math.sin(x * 0.67);
    let t = 1 - y / h * 0.95 + (x / w) * 0.25 - 0.1 + streak;
    t = Math.max(0, Math.min(0.999, t)) * (colors.length - 1);
    const lo = Math.floor(t), f = t - lo, th = (m[(y % 8) * 8 + (x % 8)] + 0.5) / 64;
    const c = rgb[Math.min(colors.length - 1, lo + (f > th ? 1 : 0))];
    const i = (y * w + x) * 4; img.data[i] = c[0]; img.data[i + 1] = c[1]; img.data[i + 2] = c[2]; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return cv.toDataURL('image/png');
}

// ---- halftone dissolve mask for the hero exit -------------------------------------------
// One column of dots, 3 screens tall: solid at the top, shrinking dots in the middle, empty at the bottom.
export function dissolveMask() {
  const W = 48, H = 1152, step = 16;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'); g.fillStyle = '#000';
  g.fillRect(0, 0, W, H / 3);
  for (let y = H / 3 - step; y < (H * 2) / 3 + step; y += step / 2) {
    const row = Math.round(y / (step / 2));
    const t = 1 - (y - H / 3) / (H / 3); // 1 -> 0 down the middle band
    const r = (step * 0.75) * Math.max(0, Math.min(1, t));
    for (let x = (row % 2) * step / 2; x < W + step; x += step) { if (r > 0.3) { g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill(); } }
  }
  return cv.toDataURL('image/png');
}

// ---- footer: the pointer leaves tyre tracks that fade ----------------------------------
export function tyreTracks(canvas, area) {
  if (!fancyPointer) return;
  const g = canvas.getContext('2d');
  let w = 0, h = 0, raf = 0, idle = 0, px = null, py = null, active = false, color = '#131614';
  const size = () => { const r = canvas.getBoundingClientRect(); w = canvas.width = Math.round(r.width); h = canvas.height = Math.round(r.height); color = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim(); };
  new ResizeObserver(size).observe(canvas);
  let rect = null;
  area.addEventListener('pointerenter', () => { rect = canvas.getBoundingClientRect(); px = null; });
  area.addEventListener('pointermove', (e) => {
    if (!rect) rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    if (px !== null) {
      const dx = x - px, dy = y - py, d = Math.hypot(dx, dy);
      if (d > 6) {
        const nx = -dy / d, ny = dx / d, ang = Math.atan2(dy, dx);
        g.save(); g.globalAlpha = 0.16; g.fillStyle = color;
        for (const off of [-22, 22]) {
          for (let s = 0; s < d; s += 7) {
            const cx = px + (dx * s) / d + nx * off, cy = py + (dy * s) / d + ny * off;
            g.save(); g.translate(cx, cy); g.rotate(ang);
            g.fillRect(-2, -9, 3, 7); g.fillRect(-2, 2, 3, 7); // two tread blocks per step
            g.restore();
          }
        }
        g.restore(); px = x; py = y;
      }
    } else { px = x; py = y; }
    idle = 0; if (!active) { active = true; raf = requestAnimationFrame(fade); }
  }, { passive: true });
  area.addEventListener('pointerleave', () => { rect = null; });
  function fade() {
    g.save(); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 0.035; g.fillRect(0, 0, w, h); g.restore();
    if (++idle < 150) raf = requestAnimationFrame(fade); else { active = false; g.clearRect(0, 0, w, h); }
  }
}

export { reducedMotion };

// ---- proximity weight: letters get heavier near the mouse, and only the mouse changes them ------
// Letter centres are kept relative to `box`, so scrolling or moving the box never shifts the result.
// Weights are worked out only on a real pointer move (browsers send a pointermove after a scroll
// under a still mouse: same coordinates, ignored), at most once per frame.
export function proximityWeight(host, box, chars, { base = 800, boost = 100, radius = 260 } = {}) {
  let rel = [], x = -9999, y = -9999, queued = false;
  const set = chars.map(() => base);
  const measure = () => { const b = box.getBoundingClientRect(); rel = chars.map((c) => { const r = c.getBoundingClientRect(); return [r.left - b.left + r.width / 2, r.top - b.top + r.height / 2]; }); };
  const apply = () => {
    queued = false;
    const b = x > -999 ? box.getBoundingClientRect() : null;
    for (let i = 0; i < chars.length; i++) {
      let w = base;
      if (b && rel[i]) w += Math.max(0, 1 - Math.hypot(x - b.left - rel[i][0], y - b.top - rel[i][1]) / radius) * boost;
      w = Math.round(Math.min(900, w) / 10) * 10;
      if (set[i] !== w) { chars[i].style.fontWeight = w; set[i] = w; }
    }
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(apply); } };
  host.addEventListener('pointermove', (e) => { if (e.clientX === x && e.clientY === y) return; x = e.clientX; y = e.clientY; if (!rel.length) measure(); queue(); }, { passive: true });
  host.addEventListener('pointerleave', () => { x = y = -9999; queue(); });
  return { measure };
}

// split the text of an element into letter spans, keeping inline children such as <b>
export function splitDeep(el) {
  const out = [];
  for (const n of [...el.childNodes]) {
    if (n.nodeType === 3) { const f = document.createElement('span'); f.textContent = n.textContent; n.replaceWith(f); out.push(...splitChars(f)); f.replaceWith(...f.childNodes); }
    else if (n.nodeType === 1 && !n.children.length) out.push(...splitChars(n));
  }
  return out;
}
