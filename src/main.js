// Page bootstrap. One clock: GSAP's ticker drives Lenis, ScrollTrigger and every pointer effect.
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { roofScreenY } from './framing.js';
import { reducedMotion, lowPower, fancyPointer, coarse, params } from './env.js';
import { setupFrames, fillFrame } from './media.js';
import { odometer, splitKinetic, splitChars, rollLabels, tilt, followPhoto, beforeAfter, ditherTexture, dissolveMask, tyreTracks, proximityWeight, splitDeep } from './fx.js';
import { grain, mottle, plate } from './texture.js';
import { customScrollbar } from './scrollbar.js';
import { setupTapes } from './tapes.js';
import { startGarage } from './garage-tex.js';
import { setupSound } from './sound.js';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });
// force3D stays on 'auto': tweened elements drop their GPU layer when the tween ends, instead of
// every animated card, row and letter keeping one for good.
gsap.ticker.lagSmoothing(0);

const root = document.documentElement;
const pin = document.querySelector('.hero-pin');
const hero = pin.querySelector('.hero');
const canvas = hero.querySelector('.stage'), backCanvas = hero.querySelector('.stage-back');
const poster = hero.querySelector('.poster');
const loader = hero.querySelector('.loader');
const loadBar = loader.querySelector('.bar-track span');
const headline = hero.querySelector('.headline');
const bar = document.querySelector('.bar');
// phones and other low-power devices get the car with 1024 textures, laptops and desktops the 1536 one, the
// full car only with ?quality=3 (the head script picks and preloads the same choice)
const MODEL_URL = new URL(window.__hgCar || (lowPower ? 'models/car-lite.glb' : 'models/car-mid.glb'), document.baseURI).href;
const CAR_TIER = (/-(lite|mid)\.glb$/.exec(MODEL_URL) || [, ''])[1];

// repeat visits get a shorter intro
let repeat = false;
try { repeat = sessionStorage.getItem('hg-seen') === '1'; sessionStorage.setItem('hg-seen', '1'); } catch {}
if (repeat) root.classList.add('quick');
document.querySelectorAll('.curtain span').forEach((el, i) => el.style.setProperty('--i', i));

// ---- hero headline ------------------------------------------------------------------------
const chars = [...headline.querySelectorAll('.split')].flatMap(splitChars);
if (!reducedMotion) gsap.set(chars, { yPercent: -118 });

// hang the headline on the back wall, low enough that the parked car hides the lower half of its last
// line (the car is drawn on a layer in front of it), whatever the screen shape
function placeHeadline() {
  const w = hero.clientWidth, h = hero.clientHeight;
  const floor = bar.offsetHeight + 8, roof = roofScreenY(w, h);
  const lineH = () => headline.querySelector('.l2').getBoundingClientRect().height;
  // shrink the letters (never grow them) if the screen is too short for both lines above that point
  headline.style.fontSize = '';
  const need = headline.offsetHeight - lineH() * 0.5;
  if (need > roof - floor) headline.style.fontSize = (parseFloat(getComputedStyle(headline).fontSize) * Math.max(0.5, (roof - floor) / need)).toFixed(1) + 'px';
  headline.style.top = Math.max(floor, roof - headline.offsetHeight + lineH() * 0.5) + 'px';
}
placeHeadline();

// ---- materials: paper grain over everything, concrete mottle under it, tread plate in the workshop ----
const grainEl = document.createElement('div'); grainEl.className = 'grain'; grainEl.setAttribute('aria-hidden', 'true');
const mottleEl = document.createElement('div'); mottleEl.className = 'mottle'; mottleEl.setAttribute('aria-hidden', 'true');
document.body.append(grainEl); document.body.prepend(mottleEl);
grain().then((u) => root.style.setProperty('--grain', `url(${u})`));
plate().then((u) => root.style.setProperty('--plate', `url(${u})`));
(window.requestIdleCallback || ((f) => setTimeout(f, 120)))(() => mottle().then((u) => root.style.setProperty('--mottle', `url(${u})`)), { timeout: 900 });

// ---- sound: nothing plays until the first click, tap or key press ---------------------------
const sound = setupSound({ toggle: document.querySelector('.snd') });

// ---- moving strips: clones must exist before the photo frames are set up ----------------------
const tapes = setupTapes([...document.querySelectorAll('.tape')]);
// the reviews marquee is cloned before the photo frames are set up, so the copies get their photos too
if (!reducedMotion) { const t = document.querySelector('.mq-track'); [...t.children].forEach((li) => { const c = li.cloneNode(true); c.setAttribute('aria-hidden', 'true'); t.append(c); }); }

// ---- photos -------------------------------------------------------------------------------
let heroGo; const heroReady = new Promise((r) => (heroGo = r));
let heroModelGo; const heroModel = new Promise((r) => (heroModelGo = r)); // the car has downloaded (or there is none)
let heroBuiltGo; const heroBuilt = new Promise((r) => (heroBuiltGo = r)); // the 3D hero's api, or null without one
let heroSettledGo; const heroSettled = new Promise((r) => (heroSettledGo = r)); // the car has parked (or there is no 3D hero)
setupFrames({ heroReady, heavy: heroModel });

// ---- small pieces that don't need fonts ------------------------------------------------------
const trip = odometer(document.querySelector('.trip .odo'));
trip(0);
const bigOdo = document.querySelector('.odo-lg');
const setBig = odometer(bigOdo);
setBig(reducedMotion ? +bigOdo.dataset.value : 0);
rollLabels([...document.querySelectorAll('.btn')]);
tilt([...document.querySelectorAll('.tilt')]);
followPhoto(document.querySelector('.svc'), document.querySelector('.follow'), fillFrame, heroModel);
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
  splitLines(statement);
  requestAnimationFrame(() => root.classList.add('is-in'));
  if (!reducedMotion) {
    // each letter drops in and bounces on its suspension, like wheels taking the bumps in turn
    gsap.fromTo(chars, { yPercent: -118, scaleY: 1.18 }, { yPercent: 0, y: 0, scaleY: 1, duration: 1.25, ease: 'elastic.out(0.75,0.42)', stagger: { each: 0.045, from: 'start' }, delay: repeat ? 0.15 : 0.45, onComplete: measureChars });
  }
  setupScroll();
  heroGo();
});
const textReady = fontsReady.then(() => new Promise((r) => setTimeout(r, reducedMotion ? 0 : repeat ? 900 : 1700)));

let hero3d = null, heroP = 0, lenis = null, footLive = false, foot3d = null, footP = 0;
const sbar = customScrollbar({ scrollTo: (y, immediate) => (lenis ? lenis.scrollTo(y, { immediate, force: true, duration: 0.9 }) : window.scrollTo({ top: y, behavior: immediate ? 'instant' : 'smooth' })) });

// ---- pointer: one cached position, applied once per frame -------------------------------------
const ptr = { x: 0, y: 0, cx: -9999, cy: -9999, moved: false };
let charBoxes = [];
// letter centres relative to the headline box, so they stay right while the headline drifts and rises
function measureChars() {
  const hr = headline.getBoundingClientRect();
  charBoxes = chars.map((c) => { const r = c.getBoundingClientRect(); return { x: r.left - hr.left + r.width / 2, y: r.top - hr.top + r.height / 2 }; });
  ptr.moved = true;
}
if (fancyPointer) {
  // browsers send a pointermove after a scroll with the mouse held still: only a real move counts
  hero.addEventListener('pointermove', (e) => { if (e.clientX === ptr.cx && e.clientY === ptr.cy) return; ptr.x = e.clientX / innerWidth * 2 - 1; ptr.y = e.clientY / innerHeight * 2 - 1; ptr.cx = e.clientX; ptr.cy = e.clientY; ptr.moved = true; }, { passive: true });
  hero.addEventListener('pointerleave', () => { ptr.x = ptr.y = 0; ptr.cx = ptr.cy = -9999; ptr.moved = true; });
}

// ---- the hero frame: parallax, kinetic width, dissolve ---------------------------------------
const view = { px: 0, py: 0, vel: 0, stretch: [], lastHead: '' };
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
  const shift = -heroP * 40; // vh: the headline rises away as the platform sinks
  const head = `translate3d(${(-view.px * 16).toFixed(1)}px,calc(${shift.toFixed(2)}vh + ${(-view.py * 10).toFixed(1)}px),0)`;
  if (head !== view.lastHead) { headline.style.transform = head; view.lastHead = head; }
  hero3d?.setPointer?.(view.px, view.py);
  // weight follows the mouse and nothing else: it is worked out only when the pointer has really moved,
  // so scrolling, the headline rising and the parallax drift never change it under a still mouse
  if (ptr.moved) {
    ptr.moved = false;
    const hr = ptr.cx > -999 && charBoxes.length ? headline.getBoundingClientRect() : null;
    for (let i = 0; i < chars.length; i++) {
      let s = 760;
      const b = charBoxes[i];
      if (hr && b) { const d = Math.hypot(ptr.cx - hr.left - b.x, ptr.cy - hr.top - b.y); s += Math.max(0, 1 - d / 260) * 140; }
      s = Math.round(Math.min(900, s) / 10) * 10;
      if (view.stretch[i] !== s) { chars[i].style.fontWeight = s; view.stretch[i] = s; }
    }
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
    // One ScrollTrigger pass per frame, not two. While Lenis glides, the browser's own scroll event (fired at
    // the start of the next frame) is stopped before ScrollTrigger sees it: Lenis has already reported that
    // position from the frame loop. Native scrolls (touch, keys, scrollbar) still reach ScrollTrigger directly,
    // so the update Lenis sends for those is skipped instead. (Anything else that must hear every scroll
    // listens to Lenis or to input events: a window 'scroll' listener misses the glide.)
    document.addEventListener('scroll', (e) => { if (lenis.isScrolling === 'smooth') e.stopImmediatePropagation(); }, { capture: true, passive: true });
    lenis.on('scroll', (l) => { if (l.isScrolling !== 'native') ScrollTrigger.update(); view.vel = l.velocity; sbar.draw(l.animatedScroll); });
    // Lenis moves the page first in each tick, before any tween writes styles, so its scrollTo and the
    // scroll reads after it never force a layout halfway through the frame
    gsap.ticker.add((t) => lenis.raf(t * 1000), false, true);
    sbar.external();
    document.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
      const id = a.getAttribute('href'); if (id.length < 2) return;
      const t = document.querySelector(id); if (!t) return;
      e.preventDefault(); lenis.scrollTo(id === '#top' ? 0 : t, { offset: id === '#process' ? 0 : -bar.offsetHeight + 1, duration: 1.4 });
    }));
    gsap.ticker.add(() => { view.vel *= 0.92; heroFrame(); });
  }

  // hero: while pinned, the lift platform sinks and takes the car down into the pit
  ScrollTrigger.create({
    trigger: pin, start: 'top top', end: 'bottom bottom',
    onUpdate: (st) => { heroP = st.progress; hero3d?.setScroll(heroP); sound.engine(heroP); bar.classList.toggle('solid', heroP > 0.8); },
  });
  // each section has its own shop sound as you arrive, going down or coming back up
  [['#services', 'services'], ['#process', 'process'], ['#shop', 'shop'], ['#restoration', 'restoration'], ['#reviews', 'reviews'], ['#book', 'book'], ['.foot', 'foot']].forEach(([sel, name]) =>
    ScrollTrigger.create({ trigger: sel, start: 'top 62%', end: 'bottom 38%', onEnter: () => sound.section(name), onEnterBack: () => sound.section(name) }));
  // the trip meter counts the drive down the page, 1.20 miles top to bottom
  ScrollTrigger.create({ start: 0, end: 'max', onUpdate: (st) => trip(st.progress * 120) });

  const once = (el, start, fn) => ScrollTrigger.create({ trigger: el, start, once: true, onEnter: fn });
  const reveal = (el) => { el.classList.add('in'); setTimeout(() => el.classList.add('done'), 1400 + el.querySelectorAll('.kw').length * 55); };
  document.querySelectorAll('.kin').forEach((el) => once(el, 'top 86%', () => reveal(el)));
  once(statement, 'top 82%', () => { statement.classList.add('in'); setTimeout(() => statement.classList.add('done'), 2400); });

  // one dark stretch: the page fades to night across the restoration band and the strip after it
  const resto = document.querySelector('.resto');
  ScrollTrigger.create({ trigger: resto, endTrigger: '.tape-2', start: 'top 55%', end: 'bottom 45%', onToggle: (st) => root.classList.toggle('night', st.isActive) });

  const foot = document.querySelector('.foot');
  ScrollTrigger.create({ trigger: foot, start: 'top bottom', end: 'bottom top', onToggle: (st) => { footLive = st.isActive; foot.classList.toggle('live', st.isActive); foot3d?.setVisible(st.isActive && !document.hidden); } });
  // the lift rises out of the pit as the footer comes up, carrying the restored car
  ScrollTrigger.create({ trigger: foot, start: 'top bottom', end: 'bottom bottom', onUpdate: (st) => { footP = st.progress; foot3d?.setScroll(footP); foot.classList.toggle('open', footP > 0.55); } });
  startFooter(foot);

  if (reducedMotion) {
    document.querySelectorAll('.kin').forEach((el) => el.classList.add('in', 'done'));
    foot.classList.add('open');
    return;
  }

  // the moving strips run only while on screen and answer the scroll speed
  tapes.forEach((t) => {
    ScrollTrigger.create({ trigger: t.el, start: 'top bottom', end: 'bottom top', onToggle: (st) => t.tl.paused(!st.isActive) });
  });
  lenis?.on('scroll', (l) => tapes.forEach((t) => t.speed(l.velocity, l.direction)));

  // the concrete mottle sinks a little slower than the page
  gsap.fromTo(mottleEl, { y: 0 }, { y: () => -innerHeight * 0.18, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: true, invalidateOnRefresh: true } });
  // the stained floor drifts behind the dark band
  const floor = document.querySelector('.resto-floor');
  if (!lowPower) gsap.fromTo(floor, { yPercent: -5 }, { yPercent: 5, ease: 'none', scrollTrigger: { trigger: resto, start: 'top bottom', end: 'bottom top', scrub: true } });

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

  // shop: the photos drift at different speeds
  [['.collage .c1', -6, 6], ['.collage .c2', 10, -10], ['.collage .c3', 14, -8], ['.collage .c5', -8, 8], ['.collage .c6', 8, -8], ['.collage .c7', 12, -10], ['.resto-cols .r1', 12, -10], ['.resto-cols .r2', -8, 8]].forEach(([sel, a, b]) => {
    const f = document.querySelector(sel); if (!f) return;
    gsap.fromTo(f.querySelector('.media') || f, { yPercent: a, scale: 1.16 }, { yPercent: b, scale: 1.16, ease: 'none', scrollTrigger: { trigger: f, start: 'top bottom', end: 'bottom top', scrub: true } });
  });
  once(bigOdo, 'top 85%', () => { const o = { v: 0 }; gsap.to(o, { v: +bigOdo.dataset.value, duration: 2.6, ease: 'power3.out', onUpdate: () => setBig(o.v) }); });
  gsap.from('.promises li', { x: 60, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.08, scrollTrigger: { trigger: '.promises', start: 'top 88%' } });

  // restoration: the rust letters climb out of the ground
  gsap.fromTo(rustChars, { yPercent: 70, fontWeight: 200 }, { yPercent: 0, fontWeight: 900, ease: 'expo.out', duration: 1.4, stagger: 0.07, scrollTrigger: { trigger: '.giant', start: 'top 75%' } });
  once('.ba', 'top 70%', () => { const o = { v: 50 }; gsap.timeline().to(o, { v: 12, duration: 0.9, ease: 'power2.inOut', onUpdate: () => setBA(Math.round(o.v)) }).to(o, { v: 88, duration: 1.3, ease: 'power2.inOut', onUpdate: () => setBA(Math.round(o.v)) }).to(o, { v: 50, duration: 0.9, ease: 'power2.inOut', onUpdate: () => setBA(Math.round(o.v)) }); });
  gsap.from('.journey-list li', { y: 70, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.07, scrollTrigger: { trigger: '.journey-list', start: 'top 85%' } });
  gsap.from('.resto-list li', { y: 40, opacity: 0, duration: 0.9, ease: 'expo.out', stagger: 0.08, scrollTrigger: { trigger: '.resto-list', start: 'top 88%' } });

  // reviews: one marquee; scrolling speeds it up and scrolling back reverses it
  const track = document.querySelector('.mq-track');
  const mq = gsap.to(track, { xPercent: -50, ease: 'none', duration: 46, repeat: -1 });
  mq.totalTime(46 * 100);
  let dir = 1;
  lenis?.on('scroll', (l) => { if (l.direction) dir = l.direction; if (mq.paused()) return; gsap.to(mq, { timeScale: dir * (1 + Math.min(6, Math.abs(l.velocity) * 0.25)), duration: 0.35, overwrite: true }); });
  track.addEventListener('pointerenter', () => gsap.to(mq, { timeScale: dir * 0.15, duration: 0.4, overwrite: true }));
  track.addEventListener('pointerleave', () => gsap.to(mq, { timeScale: dir, duration: 0.6, overwrite: true }));
  ScrollTrigger.create({ trigger: '.reviews', start: 'top bottom', end: 'bottom top', onToggle: (st) => mq.paused(!st.isActive) });
  // fromTo, not from: a from() reads its end state off the page, and a refresh mid-entrance used to read the tilted
  // start back as the end, leaving the cards tilted and pushed down out of the strip. Props are cleared after,
  // so the CSS hover scale works.
  gsap.fromTo('.mq-track li', { y: 90, rotation: (i) => (i % 2 ? 3 : -3), opacity: 0 }, { y: 0, rotation: 0, opacity: 1, duration: 1.1, ease: 'expo.out', stagger: 0.06, clearProps: 'transform,translate,rotate,scale,opacity', scrollTrigger: { trigger: '.marquee', start: 'top 90%', once: true } });

  // booking: each field's underline draws in turn
  document.querySelectorAll('.field').forEach((f) => { const l = document.createElement('span'); l.className = 'line-in'; f.append(l); });
  gsap.fromTo('.field .line-in', { scaleX: 0 }, { scaleX: 1, duration: 0.9, ease: 'expo.inOut', stagger: 0.1, scrollTrigger: { trigger: '.form', start: 'top 85%' }, onComplete() { document.querySelectorAll('.field .line-in').forEach((l) => l.remove()); } });
  gsap.from('.contact div', { x: -50, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.08, scrollTrigger: { trigger: '.contact', start: 'top 88%' } });
  gsap.from('.days label', { y: 24, opacity: 0, duration: 0.7, ease: 'back.out(2)', stagger: 0.05, scrollTrigger: { trigger: '.days', start: 'top 92%' } });

  // footer lettering: heavier near the mouse, like the hero headline; scrolling never changes it
  if (fancyPointer) {
    const rowsF = gsap.utils.toArray('.stack .row > span:last-child'), stack = document.querySelector('.stack');
    const pw = proximityWeight(document.querySelector('.foot'), stack, rowsF.flatMap(splitDeep), { base: 800, boost: 100 });
    addEventListener('resize', () => pw.measure(), { passive: true });
  }

  // triggers made before the process pin must be measured after it, or they ignore its spacer
  ScrollTrigger.sort(); ScrollTrigger.refresh();
  addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
}

// the statement rises line by line; each line carries its highlighted words, so both colours arrive together
const statement = document.querySelector('.statement');
function splitLines(el) {
  if (!el.dataset.html) el.dataset.html = el.innerHTML;
  el.setAttribute('aria-label', el.textContent.trim().replace(/\s+/g, ' '));
  const src = document.createElement('div'); src.innerHTML = el.dataset.html;
  el.innerHTML = '';
  const words = []; let gap = false;
  src.childNodes.forEach((n) => {
    const tag = n.nodeType === 1 ? n.tagName.toLowerCase() : null;
    n.textContent.split(/(\s+)/).forEach((t) => {
      if (!t) return;
      if (/^\s+$/.test(t)) { gap = true; el.append(' '); return; }
      const w = document.createElement(tag || 'span'); w.textContent = t; w.className = 'sw'; w.gap = gap && words.length > 0; gap = false; el.append(w); words.push(w);
    });
  });
  // group by the line each word landed on
  const lines = []; let top = null;
  words.forEach((w) => { const t = w.offsetTop; if (top === null || Math.abs(t - top) > 4) { lines.push([]); top = t; } lines.at(-1).push(w); });
  el.innerHTML = '';
  lines.forEach((ws, i) => {
    const ln = document.createElement('span'); ln.className = 'ln'; ln.setAttribute('aria-hidden', 'true');
    const inner = document.createElement('span'); inner.style.setProperty('--l', i);
    ws.forEach((w, j) => { if (j && w.gap) inner.append(' '); inner.append(w); });
    ln.append(inner); el.append(ln);
  });
}

let rw = innerWidth;
addEventListener('resize', () => {
  sizeHero(); placeHeadline(); measureChars();
  if (innerWidth !== rw) { rw = innerWidth; splitLines(statement); document.querySelectorAll('.kin').forEach((el) => { const was = el.classList.contains('in'); splitKinetic(el); if (was) el.classList.add('in', 'done'); }); }
}, { passive: true });

// ---- 3D ------------------------------------------------------------------------------------
// a cheap check: making a throwaway GL context costs tens of milliseconds; if the real one fails,
// createHero throws and the poster shows instead
const webglOk = () => !!(window.WebGL2RenderingContext || window.WebGLRenderingContext);
// the poster is only fetched when it is needed: a hidden <img src> still downloads, and it used to cost
// 70 KB on the way to the car
function showPoster() { canvas.hidden = backCanvas.hidden = true; if (!poster.src) poster.src = poster.dataset.src; poster.hidden = false; loader.classList.add('done'); heroModelGo(); heroBuiltGo(null); heroSettledGo(); }

async function start() {
  if (!webglOk()) return showPoster();
  // the garage textures start baking in a worker while the 3D code downloads
  const garage = startGarage({ lowPower });
  try {
    const { createHero } = await import('./scene.js');
    hero3d = await createHero(canvas, { backCanvas, reducedMotion, lowPower, coarse, garage, modelUrl: MODEL_URL, onModel: heroModelGo, onProgress: (p) => { loadBar.style.width = Math.round(p * 100) + '%'; } });
  } catch (err) {
    console.error('Hero 3D failed, using the poster instead', err);
    return showPoster();
  }
  loader.classList.add('done');
  heroBuiltGo(hero3d);
  canvas.classList.add('ready'); backCanvas.classList.add('ready');
  window.__hero = hero3d; // handy for QA screenshots
  addEventListener('resize', () => hero3d.resize(), { passive: true });
  new IntersectionObserver(([e]) => { pinVisible = e.isIntersecting; syncHero3d(); }).observe(pin);
  document.addEventListener('visibilitychange', syncHero3d);
  if (reducedMotion || params.has('debug')) return heroSettledGo();
  hero3d.onSettled = heroSettledGo;
  await textReady;
  hero3d.play();
  if (heroP > 0.005) hero3d.setScroll(heroP);
}
start();

// ---- footer: the same garage, the lift coming back up with the car restored ------------------------
// Building it (shader compiles, texture uploads) costs a few long tasks, so it happens while the page is
// quiet: once the hero car has parked and nobody has scrolled or moved the pointer for a moment. If the
// visitor heads for the bottom before that, it is built when the footer is within a screen and a half.
function startFooter(foot) {
  const cv = foot.querySelector('.foot-stage');
  if (!webglOk()) { cv.hidden = true; return; }
  let started = false;
  const build = async () => {
    if (started) return; started = true;
    io.disconnect(); INPUT.forEach((t) => removeEventListener(t, poke));
    try {
      const { createHero } = await import('./scene.js');
      const model = (n) => new URL(n, MODEL_URL).href, sfx = CAR_TIER ? '-' + CAR_TIER : '';
      const share = await heroBuilt; // draw with the hero's renderer when there is one
      foot3d = await createHero(cv, { footer: true, share, reducedMotion, lowPower, coarse, garage: startGarage({ lowPower }), modelUrl: MODEL_URL,
        newCar: { base: model(`car-new${sfx}.webp`), mr: model(`car-new-mr${sfx}.webp`), n: model(`car-new-n${sfx}.webp`) } });
    } catch (err) { console.error('Footer 3D failed', err); cv.hidden = true; return; }
    cv.classList.add('ready');
    addEventListener('resize', () => foot3d.resize(), { passive: true });
    document.addEventListener('visibilitychange', () => foot3d.setVisible(footLive && !document.hidden));
    foot3d.setVisible(footLive);
    foot3d.setScroll(reducedMotion ? 1 : footP);
    window.__foot = foot3d;
  };
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) build(); }, { rootMargin: '150% 0px' });
  io.observe(foot);
  // the quiet-time build: wait for the hero (and its photos) to settle, then for a second without input
  // (input events, not 'scroll': the smooth-scroll glide stops the window's scroll events, see setupScroll)
  const INPUT = ['wheel', 'touchstart', 'keydown', 'pointermove', 'pointerdown', 'scroll'];
  let quiet = 0;
  const poke = () => { clearTimeout(quiet); quiet = setTimeout(go, 1000); };
  const idle = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 1500 }) : (f) => setTimeout(f, 200);
  const go = () => idle(() => { if (!started && !document.hidden) build(); });
  const after = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]);
  const loaded = document.readyState === 'complete' ? Promise.resolve() : new Promise((r) => addEventListener('load', r, { once: true }));
  Promise.all([loaded, heroReady, after(heroSettled, 9000)]).then(() => {
    if (started) return;
    INPUT.forEach((t) => addEventListener(t, poke, { passive: true }));
    poke();
  });
}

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
