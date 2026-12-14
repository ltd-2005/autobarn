// Hero bootstrap: the headline comes in first, then the 3D scene loads and the car drives in.
const hero = document.querySelector('.hero');
const canvas = hero.querySelector('.stage');
const poster = hero.querySelector('.poster');
const loader = hero.querySelector('.loader');
const bar = loader.querySelector('.bar span');
const replay = hero.querySelector('.replay');
const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const params = new URLSearchParams(location.search);
const reducedMotion = motionQuery.matches || params.has('still');
const MODEL_URL = new URL(hero.dataset.model || 'models/car.glb', document.baseURI).href;

import { roofScreenY } from './framing.js';
const headline = hero.querySelector('.headline');
const nav = hero.querySelector('.nav');

// Park the headline so the car's roofline cuts across its last line, whatever the screen shape.
function placeHeadline() {
  const w = hero.clientWidth, h = hero.clientHeight;
  const lines = headline.querySelectorAll('.line');
  const last = lines[lines.length - 1].getBoundingClientRect().height;
  const H = headline.getBoundingClientRect().height;
  const roof = roofScreenY(w, h);
  const top = roof - H + last * 0.5;
  headline.style.top = Math.max(nav.getBoundingClientRect().bottom + 8, top) + 'px';
}
placeHeadline();
addEventListener('resize', placeHeadline, { passive: true });

// Text first: wait (briefly) for the display font so the reveal doesn't swap faces mid-way.
const fontsReady = Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1200))]);
fontsReady.then(() => { placeHeadline(); requestAnimationFrame(() => hero.classList.add('is-in')); });
const textReady = fontsReady.then(() => new Promise((r) => setTimeout(r, reducedMotion ? 0 : 1250)));

function webglOk() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

function showPoster() {
  canvas.hidden = true; poster.hidden = false; loader.classList.add('done');
}

async function start() {
  if (!webglOk()) return showPoster();
  let hero3d;
  try {
    const { createHero } = await import('./scene.js');
    hero3d = await createHero(canvas, {
      reducedMotion,
      modelUrl: MODEL_URL,
      onProgress: (p) => { bar.style.width = Math.round(p * 100) + '%'; },
    });
  } catch (err) {
    console.error('Hero 3D failed, using the poster instead', err);
    return showPoster();
  }
  loader.classList.add('done');
  canvas.classList.add('ready');
  window.__hero = hero3d; // handy for QA screenshots

  addEventListener('resize', () => hero3d.resize(), { passive: true });
  new IntersectionObserver(([e]) => hero3d.setVisible(e.isIntersecting)).observe(hero);
  if (reducedMotion || params.has('debug')) return;

  await textReady;
  hero3d.onSettled = () => { replay.hidden = false; };
  hero3d.play();
  replay.addEventListener('click', () => { replay.hidden = true; hero3d.play(); });
}
start();
