// Photo frames. A slot with a built photo (listed in photos.manifest.json by scripts/make-photos.mjs)
// gets an AVIF/WebP <picture>; a slot without one gets a halftone placeholder baked once on a canvas.
// Both arrive through the same dot-screen reveal.
import { PHOTOS, NUMBERS } from './photos.js';
import manifest from './photos.manifest.json';
import { reducedMotion, slowNet, saveData } from './env.js';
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
  for (const el of img.parentElement.children) el.sizes = s; // the <source>s and the <img>
}
function buildPicture(frame, slot) {
  const m = manifest[slot];
  const pic = document.createElement('picture');
  const sources = ['avif', 'webp'].map((ext) => {
    const el = document.createElement('source'); el.type = `image/${ext}`; el.setAttribute('data-hold-srcset', srcset(slot, ext));
    return el;
  });
  const img = document.createElement('img'); // JPEG for the few browsers with neither AVIF nor WebP
  img.alt = PHOTOS[slot].alt; img.decoding = 'async'; img.loading = 'lazy';
  img.setAttribute('data-hold-srcset', srcset(slot, 'jpg'));
  const [rw, rh] = (m.ratio || PHOTOS[slot].ratio).split(/[:/]/).map(Number);
  img.width = m.w.at(-1); img.height = Math.round(m.w.at(-1) * rh / rw);
  const done = () => img.classList.add('ok');
  img.addEventListener('load', done, { once: true }); img.addEventListener('error', done, { once: true });
  pic.append(...sources, img);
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
  for (const el of img.parentElement.children) {
    if (el.hasAttribute('data-hold-srcset')) { el.srcset = el.getAttribute('data-hold-srcset'); el.removeAttribute('data-hold-srcset'); }
  }
  img.fetchPriority = high ? 'high' : 'low'; img.loading = 'eager';
  return (img._ahead = settle(img));
}

// the dot screen's visible part: 0.67s where CSS linear() easing exists (style.css), else the full 1.4s curve
const SCREEN_MS = typeof CSS !== 'undefined' && CSS.supports?.('transition-timing-function', 'linear(0, 1)') ? 720 : 1500;

// ---- frames ----------------------------------------------------------------------------
export function setupFrames({ heroReady, heavy = Promise.resolve() }) {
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
    setTimeout(() => f.classList.add('screened'), SCREEN_MS);
  }), { threshold: 0.25 });
  frames.filter((f) => f.classList.contains('screen')).forEach((f) => screenIO.observe(f));

  // real photos: what's on screen first at high priority, the rest held until then, then nearest first
  if (real.length) {
    const onScreen = (f) => { const r = f.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.width > 0; };
    const now = real.filter(onScreen);
    // photos off screen also wait for the page's heavy asset (the 3D hero's car), 8 s at most, so on a slow
    // link the car isn't sharing its bandwidth with photos nobody can see yet
    const capped = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]);
    const first = Promise.all([capped(Promise.all(now.map((f) => fetchNow(f, true))), 2500), capped(heavy, 8000)]);
    const near = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return; near.unobserve(e.target);
      onScreen(e.target) ? fetchNow(e.target, true) : first.then(() => fetchNow(e.target));
    }), { rootMargin: '200% 0px' });
    real.forEach((f) => near.observe(f));
    // then every other photo, nearest first, so they are decoded long before anyone scrolls to them.
    // Slow connections still get them, one at a time; only Save-Data turns this off.
    if (!saveData) Promise.all([first, heroReady]).then(() => {
      const go = () => {
        const mid = innerHeight / 2;
        // frames that aren't rendered at this size (the services thumbs are display:none on desktop) are
        // skipped: they measured 0 wide, so they fetched the largest file, 1.3 MB nobody saw. The near
        // observer above still has them, so they load if a resize shows them.
        const q = real.filter((f) => f.getClientRects().length).map((f) => { const r = f.getBoundingClientRect(); return { f, d: Math.abs(r.top + r.height / 2 - mid) }; }).sort((a, b) => a.d - b.d);
        const next = () => { const j = q.shift(); if (j) fetchNow(j.f).then(next, next); };
        for (let k = 0; k < (slowNet ? 1 : 4); k++) next();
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
