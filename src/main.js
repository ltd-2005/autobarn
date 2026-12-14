// Page bootstrap: intro curtain and headline first, then the 3D hero loads and the car
// drives in. Smooth scroll and scroll-linked motion for the sections below.
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { roofScreenY } from './framing.js';

gsap.registerPlugin(ScrollTrigger);

const root = document.documentElement;
const pin = document.querySelector('.hero-pin');
const hero = pin.querySelector('.hero');
const canvas = hero.querySelector('.stage');
const poster = hero.querySelector('.poster');
const loader = hero.querySelector('.loader');
const loadBar = loader.querySelector('.bar-track span');
const headline = hero.querySelector('.headline');
const bar = document.querySelector('.bar');
const params = new URLSearchParams(location.search);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches || params.has('still');
const MODEL_URL = new URL(pin.dataset.model || 'models/car.glb', document.baseURI).href;

document.querySelectorAll('.curtain i').forEach((el, i) => el.style.setProperty('--i', i));

// Park the headline so the car's roofline cuts across its last line, whatever the screen shape.
function placeHeadline() {
  const w = hero.clientWidth, h = hero.clientHeight;
  const lines = headline.querySelectorAll('.line');
  const last = lines[lines.length - 1].getBoundingClientRect().height;
  const H = headline.offsetHeight;
  const top = roofScreenY(w, h) - H + last * (w / h < 1 ? 0.32 : 0.55);
  headline.style.top = Math.max(bar.offsetHeight + 12, top) + 'px';
}
placeHeadline();

// ---- text splitting for line and word reveals --------------------------------------
function splitLines(el) {
  const text = el.dataset.text || (el.dataset.text = el.textContent.trim());
  el.textContent = '';
  const words = text.split(/\s+/).map((t) => { const s = document.createElement('span'); s.textContent = t + ' '; el.append(s); return s; });
  const lines = [];
  for (const w of words) { const top = w.offsetTop; if (!lines.length || lines.at(-1).top !== top) lines.push({ top, words: [] }); lines.at(-1).words.push(w.textContent); }
  el.textContent = '';
  lines.forEach((l, i) => {
    const o = document.createElement('span'); o.className = 'rl';
    const inner = document.createElement('span'); inner.textContent = l.words.join('').trim(); inner.style.transitionDelay = i * 0.08 + 's';
    o.append(inner); el.append(o);
  });
  el.setAttribute('aria-label', text);
}
function splitWords(el) {
  const text = el.textContent.trim(); el.textContent = '';
  text.split(/\s+/).forEach((t) => { const s = document.createElement('span'); s.className = 'w'; s.textContent = t + ' '; el.append(s); });
  return [...el.querySelectorAll('.w')];
}

// ---- intro ----------------------------------------------------------------------------
const fontsReady = Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]);
fontsReady.then(() => {
  placeHeadline();
  document.querySelectorAll('.reveal-lines').forEach(splitLines);
  requestAnimationFrame(() => root.classList.add('is-in'));
  setupScroll();
});
const textReady = fontsReady.then(() => new Promise((r) => setTimeout(r, reducedMotion ? 0 : 1700)));

let hero3d = null, heroP = 0;

// ---- scroll ---------------------------------------------------------------------------
function setupScroll() {
  if (!reducedMotion) {
    const lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 0.9 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    document.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
      const id = a.getAttribute('href'); if (id.length < 2) return;
      const t = document.querySelector(id); if (!t) return;
      e.preventDefault(); lenis.scrollTo(id === '#top' ? 0 : t, { offset: -60, duration: 1.4 });
    }));
  }

  // hero: while pinned, the car pulls off its mark and drives past the camera
  ScrollTrigger.create({
    trigger: pin, start: 'top top', end: 'bottom bottom',
    onUpdate: (st) => {
      heroP = st.progress;
      hero3d?.setScroll(heroP);
      if (!reducedMotion) headline.style.transform = `translate3d(0,${-heroP * 9}vh,0)`;
    },
  });
  const solidBar = () => bar.classList.toggle('solid', scrollY > pin.offsetTop + pin.offsetHeight - bar.offsetHeight - 20);
  addEventListener('scroll', solidBar, { passive: true }); solidBar();

  // reveals
  document.querySelectorAll('.reveal-lines').forEach((el) => ScrollTrigger.create({ trigger: el, start: 'top 88%', once: true, onEnter: () => el.classList.add('in') }));
  const stack = document.querySelector('.stack');
  ScrollTrigger.create({ trigger: stack, start: 'top 85%', once: true, onEnter: () => stack.classList.add('in') });

  if (reducedMotion) { document.querySelectorAll('.reveal-lines').forEach((el) => el.classList.add('in')); stack.classList.add('in'); return; }

  // statement lights up word by word as it scrolls through
  const words = splitWords(document.querySelector('.statement'));
  ScrollTrigger.create({
    trigger: '.statement', start: 'top 80%', end: 'bottom 45%', scrub: true,
    onUpdate: (st) => { const n = Math.round(st.progress * words.length); words.forEach((w, i) => w.classList.toggle('on', i < n)); },
  });

  // process: the track fills as the steps pass
  const track = document.querySelector('.track');
  ScrollTrigger.create({ trigger: '.steps', start: 'top 85%', end: 'bottom 55%', scrub: true, onUpdate: (st) => track.style.setProperty('--p', st.progress.toFixed(3)) });
  gsap.from('.steps li', { y: 60, opacity: 0, stagger: 0.1, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: '.steps', start: 'top 85%' } });

  // services rows slide in
  gsap.from('.svc li', { y: 40, opacity: 0, stagger: 0.06, duration: 0.9, ease: 'expo.out', scrollTrigger: { trigger: '.svc', start: 'top 85%' } });

  // image parallax
  gsap.fromTo('.shot img', { yPercent: -6 }, { yPercent: 6, ease: 'none', scrollTrigger: { trigger: '.shot', start: 'top bottom', end: 'bottom top', scrub: true } });
  gsap.fromTo('.profile', { xPercent: 18 }, { xPercent: -10, ease: 'none', scrollTrigger: { trigger: '.dark', start: 'top bottom', end: 'bottom top', scrub: true } });
  gsap.from('.giant .g1', { yPercent: 40, opacity: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '.giant', start: 'top 80%' } });
  gsap.from('.promises li, .resto-list li', { y: 30, opacity: 0, stagger: 0.08, duration: 0.9, ease: 'expo.out', scrollTrigger: { trigger: '.promises', start: 'top 90%' } });
}

addEventListener('resize', () => {
  placeHeadline();
  document.querySelectorAll('.reveal-lines').forEach((el) => { const was = el.classList.contains('in'); splitLines(el); if (was) el.classList.add('in'); });
}, { passive: true });

// ---- 3D ----------------------------------------------------------------------------
function webglOk() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}
function showPoster() { canvas.hidden = true; poster.hidden = false; loader.classList.add('done'); }

async function start() {
  if (!webglOk()) return showPoster();
  try {
    const { createHero } = await import('./scene.js');
    hero3d = await createHero(canvas, { reducedMotion, modelUrl: MODEL_URL, onProgress: (p) => { loadBar.style.width = Math.round(p * 100) + '%'; } });
  } catch (err) {
    console.error('Hero 3D failed, using the poster instead', err);
    return showPoster();
  }
  loader.classList.add('done');
  canvas.classList.add('ready');
  window.__hero = hero3d; // handy for QA screenshots
  addEventListener('resize', () => hero3d.resize(), { passive: true });
  new IntersectionObserver(([e]) => hero3d.setVisible(e.isIntersecting)).observe(pin);
  if (reducedMotion || params.has('debug')) return;
  await textReady;
  hero3d.play();
  if (heroP > 0.005) hero3d.setScroll(heroP); // already scrolled during the intro
}
start();

// ---- booking form -----------------------------------------------------------------------
const form = document.querySelector('.form');
const note = form.querySelector('.form-note');
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  note.classList.remove('err');
  const missing = [...form.querySelectorAll('[required]')].filter((i) => !i.value.trim());
  if (missing.length) { note.textContent = 'Please add your name and a phone number so we can call you back.'; note.classList.add('err'); missing[0].focus(); return; }
  const endpoint = form.dataset.endpoint;
  if (!endpoint) { note.textContent = 'Online booking isn’t switched on yet. Please call the workshop and we’ll book you in.'; return; }
  try {
    const res = await fetch(endpoint, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(res.status);
    form.reset(); note.textContent = 'Thanks, we’ve got it. We’ll call you to confirm a time.';
  } catch {
    note.textContent = 'That didn’t send. Please try again, or call the workshop.'; note.classList.add('err');
  }
});
