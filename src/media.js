// Photo frames. A slot with a built photo (listed in photos.manifest.json by scripts/make-photos.mjs)
// gets an AVIF/WebP <picture>; a slot without one gets a halftone placeholder baked once on a canvas.
// Both arrive through the same dot-screen reveal.
import { PHOTOS, NUMBERS } from './photos.js';
import manifest from './photos.manifest.json';
import { reducedMotion, slowNet } from './env.js';
import { bakeOff } from './bake.js';
import { drawHalftone, halftoneSize } from './halftone.js';

const BASE = new URL('images/', document.baseURI).href;
const dpr = () => Math.min(slowNet ? 1 : 2, devicePixelRatio || 1);

// ---- halftone placeholder: drawn in the bake worker, so scrolling never waits on it ----------
const baked = new Map();

function bake(slot, w, h, colors) {
  const key = `${slot}|${Math.round((w / h) * 20)}|${colors.join()}`;
  if (baked.has(key)) return baked.get(key);
  const [W, H] = halftoneSize(w, h);
  const p = bakeOff('halftone', { W, H, slot, colors }, () => new Promise((resolve) => {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    drawHalftone(cv.getContext('2d'), W, H, slot, colors);
    cv.toBlob((b) => resolve(b ? URL.createObjectURL(b) : cv.toDataURL()), 'image/png');
  }));
  baked.set(key, p);
  return p;
}

function themeColors(el) {
  const cs = getComputedStyle(el);
  return [cs.backgroundColor, cs.getPropertyValue('--ph-dot').trim() || '#a9b0a7'];
}

// ---- real photos -----------------------------------------------------------------------
function srcset(slot, ext) { return manifest[slot].w.map((w) => `${BASE}${slot}-${w}.${ext} ${w}w`).join(', '); }
function setSizes(frame, img) {
  // measured width, capped at 2x, with a 10% upscale allowance
  const css = frame.offsetWidth || frame.parentElement?.offsetWidth || 400;
  const d = Math.min(2, devicePixelRatio || 1) / (devicePixelRatio || 1);
  const s = Math.round(css * d * (slowNet ? 1 / Math.min(2, devicePixelRatio || 1) : 1) * 0.9) + 'px';
  img.previousElementSibling && (img.previousElementSibling.sizes = s); // <source> before <img>
  img.sizes = s;
}
function buildPicture(frame, slot) {
  const m = manifest[slot];
  const pic = document.createElement('picture');
  const src = document.createElement('source'); src.type = 'image/avif'; src.setAttribute('data-hold-srcset', srcset(slot, 'avif'));
  const img = document.createElement('img');
  img.alt = PHOTOS[slot].alt; img.decoding = 'async'; img.loading = 'lazy';
  img.setAttribute('data-hold-srcset', srcset(slot, 'webp'));
  const [rw, rh] = (m.ratio || PHOTOS[slot].ratio).split(/[:/]/).map(Number);
  img.width = m.w.at(-1); img.height = Math.round(m.w.at(-1) * rh / rw);
  const done = () => img.classList.add('ok');
  img.addEventListener('load', done, { once: true }); img.addEventListener('error', done, { once: true });
  pic.append(src, img);
  if (m.lqip) frame.querySelector('.media').style.backgroundImage = `url(${m.lqip})`;
  if (m.color) frame.style.backgroundColor = m.color;
  return pic;
}
const settle = (img) => new Promise((res) => {
  const fin = () => (img.naturalWidth && img.decode ? img.decode().then(res, res) : res());
  if (img.complete && img.currentSrc) fin(); else { img.addEventListener('load', fin, { once: true }); img.addEventListener('error', res, { once: true }); }
});
function fetchNow(frame, high) {
  const img = frame.querySelector('img'); if (!img) return Promise.resolve();
  if (img._ahead) return img._ahead;
  setSizes(frame, img);
  const src = img.previousElementSibling;
  if (src?.hasAttribute('data-hold-srcset')) { src.srcset = src.getAttribute('data-hold-srcset'); src.removeAttribute('data-hold-srcset'); }
  if (img.hasAttribute('data-hold-srcset')) { img.srcset = img.getAttribute('data-hold-srcset'); img.removeAttribute('data-hold-srcset'); }
  img.fetchPriority = high ? 'high' : 'low'; img.loading = 'eager';
  return (img._ahead = settle(img));
}

// ---- frames ----------------------------------------------------------------------------
export function setupFrames({ heroReady }) {
  const frames = [...document.querySelectorAll('.ph[data-slot]')];
  const real = [], fake = [];
  for (const f of frames) {
    const slot = f.dataset.slot, info = PHOTOS[slot];
    if (!info) continue;
    const media = document.createElement('div'); media.className = 'media';
    f.prepend(media);
    if (info.alt) { f.setAttribute('role', 'img'); f.setAttribute('aria-label', info.alt); } else f.setAttribute('aria-hidden', 'true');
    if (manifest[slot]) { media.append(buildPicture(f, slot)); f.removeAttribute('role'); f.removeAttribute('aria-label'); real.push(f); }
    else {
      const n = document.createElement('span'); n.className = 'ph-n'; n.textContent = NUMBERS[slot].n; n.title = NUMBERS[slot].file; f.append(n);
      fake.push(f);
    }
    if (!reducedMotion && !f.closest('.follow, .ba, .foot-photo') && !f.classList.contains('resto-floor')) f.classList.add('screen');
  }

  // placeholders bake when they come within a screen and a half
  const bakeIO = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return; bakeIO.unobserve(e.target);
    paintPlaceholder(e.target);
  }), { rootMargin: '150% 0px' });
  fake.forEach((f) => bakeIO.observe(f));

  // the dot screen opens once a frame is a quarter on screen, then the mask is dropped
  const screenIO = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return; screenIO.unobserve(e.target);
    const f = e.target; f.classList.add('on');
    setTimeout(() => f.classList.add('screened'), 1500);
  }), { threshold: 0.25 });
  frames.filter((f) => f.classList.contains('screen')).forEach((f) => screenIO.observe(f));

  // real photos: what's on screen first at high priority, the rest held until then, then nearest first
  if (real.length) {
    const onScreen = (f) => { const r = f.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.width > 0; };
    const now = real.filter(onScreen);
    const first = Promise.race([Promise.all(now.map((f) => fetchNow(f, true))), new Promise((r) => setTimeout(r, 2500))]);
    const near = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return; near.unobserve(e.target);
      onScreen(e.target) ? fetchNow(e.target, true) : first.then(() => fetchNow(e.target));
    }), { rootMargin: '200% 0px' });
    real.forEach((f) => near.observe(f));
    if (!slowNet) Promise.all([first, heroReady]).then(() => {
      const go = () => {
        const mid = innerHeight / 2;
        const q = real.map((f) => { const r = f.getBoundingClientRect(); return { f, d: Math.abs(r.top + r.height / 2 - mid) }; }).sort((a, b) => a.d - b.d);
        const next = () => { const j = q.shift(); if (j) fetchNow(j.f).then(next, next); };
        for (let k = 0; k < 3; k++) next();
      };
      const idle = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 400 }) : (f) => setTimeout(f, 50);
      document.readyState === 'complete' ? idle(go) : addEventListener('load', () => idle(go), { once: true });
    });
  }
  return { paintPlaceholder };
}

export async function paintPlaceholder(f) {
  const media = f.querySelector('.media'); if (!media || media.dataset.baked) return;
  media.dataset.baked = '1';
  const w = f.offsetWidth || 400, h = f.offsetHeight || 300;
  media.style.backgroundImage = `url(${await bake(f.dataset.slot, w, h, themeColors(f))})`;
}

export const hasPhoto = (slot) => !!manifest[slot];

// fill a frame built outside setupFrames (the services photo that follows the pointer):
// the real photo when there is one, otherwise the halftone placeholder
export function fillFrame(f) {
  const slot = f.dataset.slot, media = f.querySelector('.media');
  if (!media || !manifest[slot]) return paintPlaceholder(f);
  if (media.dataset.baked) return;
  media.dataset.baked = '1';
  media.append(buildPicture(f, slot));
  return fetchNow(f, true);
}
