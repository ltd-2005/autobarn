// Page bootstrap. One clock: GSAP's ticker drives Lenis, ScrollTrigger and every pointer effect.
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { roofScreenY } from './framing.js';
import { reducedMotion, lowPower, fancyPointer, coarse, params } from './env.js';
import { setupFrames, paintPlaceholder } from './media.js';
import { bakeClouds, odometer, splitKinetic, splitChars, magnetic, tilt, followPhoto, beforeAfter, ditherTexture, dissolveMask, tyreTracks } from './fx.js';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });
gsap.config({ force3D: true });
gsap.ticker.lagSmoothing(0);

const root = document.documentElement;
const pin = document.querySelector('.hero-pin');
const hero = pin.querySelector('.hero');
const canvas = hero.querySelector('.stage');
const poster = hero.querySelector('.poster');
const loader = hero.querySelector('.loader');
const loadBar = loader.querySelector('.bar-track span');
const headline = hero.querySelector('.headline');
const sky = hero.querySelector('.sky'), sun = hero.querySelector('.sun');
const bar = document.querySelector('.bar');
const MODEL_URL = new URL(pin.dataset.model || 'models/car.glb', document.baseURI).href;

// repeat visits get a shorter intro
let repeat = false;
try { repeat = sessionStorage.getItem('hg-seen') === '1'; sessionStorage.setItem('hg-seen', '1'); } catch {}
if (repeat) root.classList.add('quick');
document.querySelectorAll('.curtain span').forEach((el, i) => el.style.setProperty('--i', i));

// ---- hero headline ------------------------------------------------------------------------
const chars = [...headline.querySelectorAll('.split')].flatMap(splitChars);
if (!reducedMotion) gsap.set(chars, { yPercent: -118 });

// park the headline so the car's roofline cuts across its last line, whatever the screen shape
function placeHeadline() {
  const w = hero.clientWidth, h = hero.clientHeight;
  const lines = headline.querySelectorAll('.line');
  const last = lines[lines.length - 1].getBoundingClientRect().height;
  const top = roofScreenY(w, h) - headline.offsetHeight + last * (w / h < 1 ? 0.3 : 0.52);
  headline.style.top = Math.max(bar.offsetHeight + 8, top) + 'px';
}
placeHeadline();

// ---- photos -------------------------------------------------------------------------------
let heroGo; const heroReady = new Promise((r) => (heroGo = r));
setupFrames({ heroReady });

// ---- small pieces that don't need fonts ------------------------------------------------------
const trip = odometer(document.querySelector('.trip .odo'));
trip(0);
const bigOdo = document.querySelector('.odo-lg');
const setBig = odometer(bigOdo);
setBig(reducedMotion ? +bigOdo.dataset.value : 0);
magnetic([...document.querySelectorAll('.magnetic')]);
tilt([...document.querySelectorAll('.tilt')]);
followPhoto(document.querySelector('.svc'), document.querySelector('.follow'), paintPlaceholder);
const setBA = beforeAfter(document.querySelector('.ba'));
tyreTracks(document.querySelector('.tracks'), document.querySelector('.foot'));

// rust lettering: a four-ink ordered dither, baked once
const g1 = document.querySelector('.g1');
g1.style.setProperty('--dither', `url(${ditherTexture()})`);
g1.style.setProperty('--dither-size', '100% 100%');
const rustChars = splitChars(g1);

// ---- intro ---------------------------------------------------------------------------------
const fontsReady = Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, repeat ? 800 : 2500))]);
fontsReady.then(() => {
  placeHeadline();
  document.querySelectorAll('.kin').forEach(splitKinetic);
  requestAnimationFrame(() => root.classList.add('is-in'));
  if (!reducedMotion) {
    // each letter drops in and bounces on its suspension, like wheels taking the bumps in turn
    gsap.fromTo(chars, { yPercent: -118, scaleY: 1.18 }, { yPercent: 0, y: 0, scaleY: 1, duration: 1.25, ease: 'elastic.out(0.75,0.42)', stagger: { each: 0.045, from: 'start' }, delay: repeat ? 0.15 : 0.45, onComplete: measureChars });
  }
  setupScroll();
  heroGo();
  // clouds are baked off the critical path, then fade in
  (window.requestIdleCallback || ((f) => setTimeout(f, 200)))(() => bakeClouds(lowPower ? 640 : 1200, lowPower ? 250 : 460).then((u) => { const c = document.createElement('div'); c.className = 'clouds'; c.style.backgroundImage = `url(${u})`; sky.append(c); requestAnimationFrame(() => c.classList.add('on')); }, () => {}), { timeout: 1500 });
});
const textReady = fontsReady.then(() => new Promise((r) => setTimeout(r, reducedMotion ? 0 : repeat ? 900 : 1700)));

let hero3d = null, heroP = 0, lenis = null;

// ---- pointer: one cached position, applied once per frame -------------------------------------
const ptr = { x: 0, y: 0, cx: -9999, cy: -9999, moved: false };
let charBoxes = [];
function measureChars() {
  const hr = hero.getBoundingClientRect();
  charBoxes = chars.map((c) => { const r = c.getBoundingClientRect(); return { x: r.left - hr.left + r.width / 2, y: r.top - hr.top + r.height / 2 }; });
}
if (fancyPointer) {
  hero.addEventListener('pointermove', (e) => { ptr.x = e.clientX / innerWidth * 2 - 1; ptr.y = e.clientY / innerHeight * 2 - 1; ptr.cx = e.clientX; ptr.cy = e.clientY; ptr.moved = true; }, { passive: true });
  hero.addEventListener('pointerleave', () => { ptr.x = ptr.y = 0; ptr.cx = ptr.cy = -9999; ptr.moved = true; });
}

// ---- the hero frame: parallax, kinetic width, dissolve ---------------------------------------
const view = { px: 0, py: 0, vel: 0, stretch: [] , lastHead: '', lastSky: '' };
let heroH = 0, maskOn = false, lastMask = '';
const maskUrl = reducedMotion ? '' : dissolveMask();
function sizeHero() { heroH = hero.clientHeight; hero.style.setProperty('--mask-w', (heroH / 8).toFixed(1) + 'px'); }
sizeHero();
hero.style.setProperty('--mask', `url(${maskUrl})`);

let heroVisible = true, heroGone = false, pinVisible = true;
const syncHero3d = () => hero3d?.setVisible(pinVisible && !heroGone && !document.hidden);
new IntersectionObserver(([e]) => { heroVisible = e.isIntersecting; }).observe(pin);
function heroFrame() {
  if (reducedMotion || !heroVisible) return;
  const k = 0.08;
  view.px += (ptr.x - view.px) * k; view.py += (ptr.y - view.py) * k;
  const shift = -heroP * 10; // vh
  const head = `translate3d(${(-view.px * 16).toFixed(1)}px,calc(${shift.toFixed(2)}vh + ${(-view.py * 10).toFixed(1)}px),0)`;
  if (head !== view.lastHead) { headline.style.transform = head; view.lastHead = head; }
  const sk = `translate3d(${(view.px * 22).toFixed(1)}px,${(view.py * 12 + heroP * 40).toFixed(1)}px,0)`;
  if (sk !== view.lastSky) { sky.style.transform = sk; sun.style.transform = `translate3d(${(view.px * -30).toFixed(1)}px,${(view.py * -16).toFixed(1)}px,0)`; view.lastSky = sk; }
  hero3d?.setPointer?.(view.px, view.py);
  // letters thin out with scroll speed and grow heavier near the pointer (weight only: the mono font keeps every width)
  const speed = Math.min(1, Math.abs(view.vel) / 40);
  for (let i = 0; i < chars.length; i++) {
    let s = 760 - speed * 460;
    const b = charBoxes[i];
    if (b && ptr.cx > -999) { const d = Math.hypot(ptr.cx - b.x, ptr.cy - b.y); s += Math.max(0, 1 - d / 260) * 140; }
    s = Math.round(Math.min(900, s) / 10) * 10;
    if (view.stretch[i] !== s) { chars[i].style.fontWeight = s; view.stretch[i] = s; }
  }
  // dissolve: the last part of the pin turns the hero into shrinking halftone dots
  const d = Math.max(0, Math.min(1, (heroP - 0.62) / 0.38));
  if (d > 0 !== maskOn) { maskOn = d > 0; hero.classList.toggle('dissolving', maskOn); }
  // once the dots are gone the canvas can't be seen, so stop drawing it
  const gone = d >= 0.999;
  if (gone !== heroGone) { heroGone = gone; syncHero3d(); }
  if (maskOn) { const m = `0 ${(d * 100).toFixed(2)}%`; if (m !== lastMask) { hero.style.maskPosition = hero.style.webkitMaskPosition = m; lastMask = m; } }
}

// ---- scroll ---------------------------------------------------------------------------------
function setupScroll() {
  if (!reducedMotion) {
    lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9, smoothWheel: true });
    lenis.on('scroll', (l) => { ScrollTrigger.update(); view.vel = l.velocity; });
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    document.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
      const id = a.getAttribute('href'); if (id.length < 2) return;
      const t = document.querySelector(id); if (!t) return;
      e.preventDefault(); lenis.scrollTo(id === '#top' ? 0 : t, { offset: id === '#process' ? 0 : -bar.offsetHeight + 1, duration: 1.4 });
    }));
    gsap.ticker.add(() => { view.vel *= 0.92; heroFrame(); });
  }

  // hero: while pinned, the car pulls off its mark and drives past the camera
  ScrollTrigger.create({
    trigger: pin, start: 'top top', end: 'bottom bottom',
    onUpdate: (st) => { heroP = st.progress; hero3d?.setScroll(heroP); bar.classList.toggle('solid', heroP > 0.8); },
  });
  // the trip meter counts the drive down the page, 1.20 miles top to bottom
  ScrollTrigger.create({ start: 0, end: 'max', onUpdate: (st) => trip(st.progress * 120) });

  const once = (el, start, fn) => ScrollTrigger.create({ trigger: el, start, once: true, onEnter: fn });
  const reveal = (el) => { el.classList.add('in'); setTimeout(() => el.classList.add('done'), 1400 + el.querySelectorAll('.kw').length * 55); };
  document.querySelectorAll('.kin').forEach((el) => once(el, 'top 86%', () => reveal(el)));
  const stack = document.querySelector('.stack');
  once(stack, 'top 88%', () => stack.classList.add('in'));

  if (reducedMotion) {
    document.querySelectorAll('.kin').forEach((el) => el.classList.add('in', 'done')); stack.classList.add('in');
    return;
  }

  // services: rows wipe open from the left, one after another
  const rows = gsap.utils.toArray('.svc li');
  gsap.set(rows, { clipPath: 'inset(0 100% 0 0)' });
  ScrollTrigger.batch(rows, { start: 'top 90%', once: true, onEnter: (b) => gsap.to(b, { clipPath: 'inset(0 0% 0 0)', duration: 1.1, ease: 'expo.out', stagger: 0.09, clearProps: 'clipPath' }) });

  // process: a pinned sideways walk on wide screens, steps rising in on narrow ones
  const mm = gsap.matchMedia();
  mm.add('(min-width: 1024px)', () => {
    const track = document.querySelector('.pan-track'), prog = document.querySelector('.pan-progress');
    const dist = () => Math.max(0, track.scrollWidth - innerWidth);
    gsap.to(track, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: '.pan', start: 'top top', end: () => '+=' + dist(), pin: true, scrub: 0.7, anticipatePin: 1, invalidateOnRefresh: true, onUpdate: (st) => prog.style.setProperty('--p', st.progress.toFixed(3)) } });
    gsap.utils.toArray('.steps .big').forEach((b, i) => gsap.fromTo(b, { fontWeight: 100 }, { fontWeight: 900, ease: 'none', scrollTrigger: { trigger: '.pan', start: () => `top+=${(i + 0.2) * dist() / 4} top`, end: () => `top+=${(i + 1.2) * dist() / 4} top`, scrub: 0.6, invalidateOnRefresh: true } }));
  });
  mm.add('(max-width: 1023px)', () => {
    gsap.utils.toArray('.steps li').forEach((li) => gsap.from(li, { y: 80, rotation: 2.5, opacity: 0, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: li, start: 'top 90%' } }));
  });

  // shop: the statement lights up word by word; the photos drift at different speeds
  const words = splitWords(document.querySelector('.statement'));
  let lit = -1;
  ScrollTrigger.create({ trigger: '.statement', start: 'top 80%', end: 'bottom 45%', scrub: true, onUpdate: (st) => {
    const n = Math.round(st.progress * words.length); if (n === lit) return; lit = n;
    words.forEach((w, i) => w.classList.toggle('on', i < n));
  } });
  [['.collage .c1', -6, 6], ['.collage .c2', 10, -10], ['.collage .c3', 14, -8], ['.resto-cols .r1', 12, -10], ['.resto-cols .r2', -8, 8], ['.road', -8, 8]].forEach(([sel, a, b]) => {
    const f = document.querySelector(sel); if (!f) return;
    gsap.fromTo(f.querySelector('.media') || f, { yPercent: a, scale: 1.16 }, { yPercent: b, scale: 1.16, ease: 'none', scrollTrigger: { trigger: f, start: 'top bottom', end: 'bottom top', scrub: true } });
  });
  once(bigOdo, 'top 85%', () => { const o = { v: 0 }; gsap.to(o, { v: +bigOdo.dataset.value, duration: 2.6, ease: 'power3.out', onUpdate: () => setBig(o.v) }); });
  gsap.from('.promises li', { x: 60, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.08, scrollTrigger: { trigger: '.promises', start: 'top 88%' } });

  // restoration: the dark band opens like an iris, the rust letters climb out of the ground
  const resto = document.querySelector('.resto');
  gsap.fromTo(resto.querySelector('.iris'), { scale: 0.03 }, { scale: 1, ease: 'power1.in', scrollTrigger: { trigger: resto, start: 'top bottom', end: 'top 10%', scrub: 0.5 } });
  gsap.fromTo(rustChars, { yPercent: 70, fontWeight: 200 }, { yPercent: 0, fontWeight: 900, ease: 'expo.out', duration: 1.4, stagger: 0.07, scrollTrigger: { trigger: '.giant', start: 'top 75%' } });
  once('.ba', 'top 70%', () => { const o = { v: 50 }; gsap.timeline().to(o, { v: 12, duration: 0.9, ease: 'power2.inOut', onUpdate: () => setBA(Math.round(o.v)) }).to(o, { v: 88, duration: 1.3, ease: 'power2.inOut', onUpdate: () => setBA(Math.round(o.v)) }).to(o, { v: 50, duration: 0.9, ease: 'power2.inOut', onUpdate: () => setBA(Math.round(o.v)) }); });
  gsap.from('.resto-list li', { y: 40, opacity: 0, duration: 0.9, ease: 'expo.out', stagger: 0.08, scrollTrigger: { trigger: '.resto-list', start: 'top 88%' } });

  // reviews: one marquee; scrolling speeds it up and scrolling back reverses it
  const track = document.querySelector('.mq-track');
  [...track.children].forEach((li) => { const c = li.cloneNode(true); c.setAttribute('aria-hidden', 'true'); track.append(c); });
  const mq = gsap.to(track, { xPercent: -50, ease: 'none', duration: 46, repeat: -1 });
  mq.totalTime(46 * 100);
  let dir = 1;
  lenis?.on('scroll', (l) => { if (l.direction) dir = l.direction; gsap.to(mq, { timeScale: dir * (1 + Math.min(6, Math.abs(l.velocity) * 0.25)), duration: 0.35, overwrite: true }); });
  track.addEventListener('pointerenter', () => gsap.to(mq, { timeScale: dir * 0.15, duration: 0.4, overwrite: true }));
  track.addEventListener('pointerleave', () => gsap.to(mq, { timeScale: dir, duration: 0.6, overwrite: true }));
  ScrollTrigger.create({ trigger: '.reviews', start: 'top bottom', end: 'bottom top', onToggle: (st) => mq.paused(!st.isActive) });
  gsap.from('.mq-track li', { y: 90, rotation: (i) => (i % 2 ? 3 : -3), opacity: 0, duration: 1.1, ease: 'expo.out', stagger: 0.06, scrollTrigger: { trigger: '.marquee', start: 'top 90%' } });

  // booking: each field's underline draws in turn
  document.querySelectorAll('.field').forEach((f) => { const l = document.createElement('span'); l.className = 'line-in'; f.append(l); });
  gsap.fromTo('.field .line-in', { scaleX: 0 }, { scaleX: 1, duration: 0.9, ease: 'expo.inOut', stagger: 0.1, scrollTrigger: { trigger: '.form', start: 'top 85%' }, onComplete() { document.querySelectorAll('.field .line-in').forEach((l) => l.remove()); } });
  gsap.from('.contact div', { x: -50, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.08, scrollTrigger: { trigger: '.contact', start: 'top 88%' } });
  gsap.from('.days label', { y: 24, opacity: 0, duration: 0.7, ease: 'back.out(2)', stagger: 0.05, scrollTrigger: { trigger: '.days', start: 'top 92%' } });

  // footer lettering thins out with scroll speed
  const rowsF = gsap.utils.toArray('.stack .row > span:first-child');
  let lastF = 0;
  gsap.ticker.add(() => { const s = Math.round((800 - Math.min(1, Math.abs(view.vel) / 40) * 500) / 10) * 10; if (s !== lastF) { lastF = s; rowsF.forEach((r) => (r.style.fontWeight = s)); } });

  addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
}

function splitWords(el) {
  const text = el.textContent.trim(); el.textContent = '';
  text.split(/\s+/).forEach((t) => { const s = document.createElement('span'); s.className = 'w'; s.textContent = t + ' '; el.append(s); });
  return [...el.querySelectorAll('.w')];
}

let rw = innerWidth;
addEventListener('resize', () => {
  sizeHero(); placeHeadline(); measureChars();
  if (innerWidth !== rw) { rw = innerWidth; document.querySelectorAll('.kin').forEach((el) => { const was = el.classList.contains('in'); splitKinetic(el); if (was) el.classList.add('in', 'done'); }); }
}, { passive: true });

// ---- 3D ------------------------------------------------------------------------------------
function webglOk() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}
function showPoster() { canvas.hidden = true; poster.hidden = false; loader.classList.add('done'); }

async function start() {
  if (!webglOk()) return showPoster();
  try {
    const { createHero } = await import('./scene.js');
    hero3d = await createHero(canvas, { reducedMotion, lowPower, coarse, modelUrl: MODEL_URL, onProgress: (p) => { loadBar.style.width = Math.round(p * 100) + '%'; } });
  } catch (err) {
    console.error('Hero 3D failed, using the poster instead', err);
    return showPoster();
  }
  loader.classList.add('done');
  canvas.classList.add('ready');
  window.__hero = hero3d; // handy for QA screenshots
  addEventListener('resize', () => hero3d.resize(), { passive: true });
  new IntersectionObserver(([e]) => { pinVisible = e.isIntersecting; syncHero3d(); }).observe(pin);
  document.addEventListener('visibilitychange', syncHero3d);
  if (reducedMotion || params.has('debug')) return;
  await textReady;
  hero3d.play();
  if (heroP > 0.005) hero3d.setScroll(heroP);
}
start();

// ---- booking form ---------------------------------------------------------------------------
const form = document.querySelector('.form');
const note = form.querySelector('.form-note');
const msgs = { name: 'Add your name so we know who to ask for.', phone: 'Add a phone number so we can call you back.' };
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  note.classList.remove('err'); note.textContent = '';
  let firstBad = null;
  form.querySelectorAll('[required]').forEach((i) => {
    const bad = !i.value.trim(), field = i.closest('.field');
    field.classList.toggle('bad', bad); i.setAttribute('aria-invalid', bad);
    field.querySelector('.err-t').textContent = bad ? msgs[i.name] : '';
    if (bad && !firstBad) firstBad = i;
  });
  if (firstBad) { firstBad.focus(); return; }
  const endpoint = form.dataset.endpoint;
  if (!endpoint) { note.textContent = 'Online booking isn’t switched on yet. Call (802) 555-0148 and we’ll book you in.'; return; }
  try {
    const res = await fetch(endpoint, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(res.status);
    form.reset(); note.textContent = 'Booking request sent. We’ll call you to confirm a time.';
  } catch {
    note.textContent = 'That didn’t send. Try again, or call (802) 555-0148.'; note.classList.add('err');
  }
});

// ---- service worker: photos and the car model from cache on repeat visits ----------------------
addEventListener('load', () => {
  try {
    if ('serviceWorker' in navigator && window.top === window && (location.protocol === 'https:' || location.hostname === 'localhost') && !params.has('nosw'))
      navigator.serviceWorker.register(new URL('sw.js', document.baseURI).href);
  } catch {}
}, { once: true });
