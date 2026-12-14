// Garage sounds, all synthesised with Web Audio: nothing to download, nothing plays before the
// visitor's first click, tap or key press (browsers block audio until then), and one switch in
// the bar turns it all off. The choice is remembered. Reduced-motion visitors start muted.
//
// Sounds: a ratchet tick on hover, a socket-wrench clunk on click, a whoosh on menu jumps, an
// engine that follows the car as it drives off in the hero, and one shop sound per section as
// you arrive (air wrench, service bell, door bell, hammer on metal, a horn, the ignition, the
// roller door).
const KEY = 'hg-sound';
const DEBUG = new URLSearchParams(location.search).has('debug');
let ctx = null, out = null, noiseBuf = null, unlocked = false;
let on = (() => { try { const v = localStorage.getItem(KEY); if (v) return v === 'on'; } catch {} return !matchMedia('(prefers-reduced-motion: reduce)').matches; })();
const live = () => on && unlocked && ctx && ctx.state === 'running' && !document.hidden;
const rand = (a, b) => a + Math.random() * (b - a);

function init() {
  if (ctx) return;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC({ latencyHint: 'interactive' });
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4;
  out = ctx.createGain(); out.gain.value = on ? 0.55 : 0;
  out.connect(comp).connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

// ---- building blocks ---------------------------------------------------------------------------
function env(g, t, peak, attack, decay) {
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}
function noise(t, dur, { type = 'bandpass', freq = 2000, q = 1, gain = 0.2, attack = 0.002, to = null } = {}) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = rand(0.8, 1.2);
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ctx.createGain(); env(g, t, gain, attack, dur);
  s.connect(f).connect(g).connect(out); s.start(t, rand(0, 0.5)); s.stop(t + attack + dur + 0.05);
  return g;
}
function tone(t, freq, dur, { type = 'sine', gain = 0.1, attack = 0.003, to = null, dest = out } = {}) {
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ctx.createGain(); env(g, t, gain, attack, dur);
  o.connect(g).connect(dest); o.start(t); o.stop(t + attack + dur + 0.05);
}
// struck metal: inharmonic partials, the high ones die first
function metal(t, base, dur, gain) {
  [[1, 1], [2.76, 0.5], [5.4, 0.28], [8.93, 0.14]].forEach(([m, a], i) => tone(t, base * m, dur / (1 + i * 0.8), { gain: gain * a, attack: 0.001 }));
}

// ---- the sounds -------------------------------------------------------------------------------
const S = {
  tick() { const t = ctx.currentTime; noise(t, 0.018, { freq: rand(2900, 3600), q: 5, gain: 0.16 }); tone(t, rand(2300, 2600), 0.012, { gain: 0.03, type: 'square' }); },
  soft() { const t = ctx.currentTime; noise(t, 0.03, { freq: rand(1200, 1600), q: 3, gain: 0.1 }); },
  clunk() {
    const t = ctx.currentTime;
    noise(t, 0.05, { type: 'lowpass', freq: 900, gain: 0.35 });
    metal(t + 0.004, rand(300, 360), 0.32, 0.12);
    tone(t, 120, 0.12, { gain: 0.2, to: 70 });
  },
  step() { const t = ctx.currentTime; noise(t, 0.012, { freq: 2200, q: 6, gain: 0.1 }); },
  whoosh() { const t = ctx.currentTime; noise(t, 0.55, { freq: 380, to: 2600, q: 1.4, gain: 0.12, attack: 0.18 }); },
  // services: an air wrench running a nut down
  services() {
    const t = ctx.currentTime;
    for (let i = 0; i < 16; i++) noise(t + i * 0.021, 0.016, { freq: 2600 + i * 30, q: 4, gain: 0.07 + 0.05 * Math.sin((i / 15) * Math.PI) });
    tone(t, 160, 0.36, { type: 'sawtooth', gain: 0.025, to: 240 });
  },
  // how it works (no surprises on the bill): a counter service bell
  process() { const t = ctx.currentTime; metal(t, 1568, 1.5, 0.08); },
  // the shop: the bell over the door
  shop() { const t = ctx.currentTime; metal(t, 2637, 0.6, 0.045); metal(t + 0.11, 2349, 0.7, 0.04); metal(t + 0.2, 2794, 0.5, 0.03); },
  // restoration: panel beating
  restoration() { const t = ctx.currentTime; [0, 0.2, 0.34].forEach((d, i) => { metal(t + d, 880 + i * 25, 0.3, 0.1 / (1 + i * 0.6)); noise(t + d, 0.02, { type: 'lowpass', freq: 700, gain: 0.12 }); }); },
  // reviews: a friendly double toot on the way out
  reviews() {
    const t = ctx.currentTime, f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400; f.connect(out);
    [0, 0.17].forEach((d) => { tone(t + d, 392, 0.1, { type: 'square', gain: 0.03, attack: 0.01, dest: f }); tone(t + d, 494, 0.1, { type: 'square', gain: 0.025, attack: 0.01, dest: f }); });
  },
  // booking: the starter cranks and the engine catches
  book() { ignition(0.8); },
  // footer: the roller door going up
  foot() {
    const t = ctx.currentTime, s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2; f.frequency.setValueAtTime(1100, t); f.frequency.exponentialRampToValueAtTime(600, t + 0.9);
    const am = ctx.createGain(), lfo = ctx.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 26;
    const depth = ctx.createGain(); depth.gain.value = 0.5; am.gain.value = 0.5; lfo.connect(depth).connect(am.gain);
    const g = ctx.createGain(); env(g, t, 0.16, 0.08, 0.85);
    s.connect(f).connect(am).connect(g).connect(out); s.start(t); lfo.start(t); s.stop(t + 1.1); lfo.stop(t + 1.1);
  },
};
function ignition(level = 1) {
  const t = ctx.currentTime;
  for (let i = 0; i < 6; i++) { noise(t + i * 0.085, 0.07, { type: 'lowpass', freq: 520, gain: 0.16 * level }); tone(t + i * 0.085, 70, 0.06, { type: 'sawtooth', gain: 0.03 * level }); }
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; f.connect(out);
  tone(t + 0.52, 44, 0.75, { type: 'sawtooth', gain: 0.11 * level, attack: 0.03, to: 66, dest: f });
  tone(t + 0.52, 45.3, 0.75, { type: 'sawtooth', gain: 0.08 * level, attack: 0.03, to: 64, dest: f });
}

// ---- the engine under the hero: pitch and volume follow how fast the car is moving --------------
let eng = null, lastP = 0, lastT = 0, idleTimer = 0;
function engine(p) {
  const now = performance.now(), dt = Math.max(16, now - lastT), v = Math.abs(p - lastP) / dt * 1000;
  lastP = p; lastT = now;
  if (!live()) return;
  if (!eng) {
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 360; f.Q.value = 2;
    const g = ctx.createGain(); g.gain.value = 0.0001; f.connect(g).connect(out);
    const os = [[1, 'sawtooth', 0.5], [1.012, 'sawtooth', 0.4], [0.5, 'sine', 0.8]].map(([m, type, a]) => {
      const o = ctx.createOscillator(), og = ctx.createGain(); o.type = type; og.gain.value = a; o.connect(og).connect(f); o.start(); return [o, m];
    });
    eng = { f, g, os };
  }
  const t = ctx.currentTime, rpm = Math.min(1, v * 1.6);
  eng.os.forEach(([o, m]) => o.frequency.setTargetAtTime((42 + rpm * 70) * m, t, 0.08));
  eng.f.frequency.setTargetAtTime(320 + rpm * 900, t, 0.1);
  eng.g.gain.setTargetAtTime(p > 0.002 && p < 0.995 ? 0.05 + rpm * 0.16 : 0.0001, t, 0.12);
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => { // stopped scrolling: let it idle down, then switch it off
    if (!eng) return; const e = eng; e.g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.25);
    setTimeout(() => { if (eng === e) { e.os.forEach(([o]) => o.stop()); e.g.disconnect(); eng = null; } }, 1500);
  }, 260);
}

// ---- wiring ---------------------------------------------------------------------------------------
let lastPlay = {};
function play(name, gap = 60) {
  if (!live()) return;
  const now = performance.now(); if (now - (lastPlay[name] || 0) < gap) return; lastPlay[name] = now;
  try { S[name](); } catch (e) { if (DEBUG) console.warn(e); }
  if (DEBUG) (window.__snd ||= []).push(name);
}
let lastSection = 0;
function section(name) {
  const now = performance.now(); if (now - lastSection < 900) return; // a menu jump crosses several at once
  lastSection = now; play(name, 0);
}

export function setupSound({ toggle }) {
  const paint = () => { toggle.setAttribute('aria-pressed', String(on)); toggle.querySelector('.snd-k').textContent = on ? 'Sound on' : 'Sound off'; };
  paint();
  const unlock = (e) => {
    if (unlocked) return;
    init(); if (!ctx) return;
    ctx.resume().then(() => {
      unlocked = true;
      ['pointerdown', 'keydown', 'touchend'].forEach((n) => removeEventListener(n, unlock, true));
      // arriving: the car outside starts up, quietly, unless the first press was the switch itself
      if (on && !toggle.contains(e.target)) setTimeout(() => { if (live()) { ignition(0.45); if (DEBUG) (window.__snd ||= []).push('arrive'); } }, 120);
    }, () => {});
  };
  ['pointerdown', 'keydown', 'touchend'].forEach((n) => addEventListener(n, unlock, true));

  toggle.addEventListener('click', () => {
    on = !on; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch {}
    paint(); init();
    if (ctx) { out.gain.setTargetAtTime(on ? 0.55 : 0, ctx.currentTime, 0.05); if (on) ctx.resume().then(() => { unlocked = true; S.clunk(); }, () => {}); }
  });
  document.addEventListener('visibilitychange', () => { if (!ctx) return; document.hidden ? ctx.suspend() : unlocked && ctx.resume(); });

  // hover and click, mouse only for hover (touch has no hover, and a tap is already a click)
  const hov = (sel, name) => document.querySelectorAll(sel).forEach((el) => el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') play(name, 70); }));
  hov('.btn, .bar nav a, .brand, .snd', 'tick');
  hov('.svc li, .tilt, .tape li, .mq-track li, .foot a:not(.btn)', 'soft');
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a, button'); if (!a || a === toggle) return;
    play('clunk', 80);
    const h = a.getAttribute('href'); if (h && h.startsWith('#') && h.length > 1) play('whoosh', 300);
  });
  document.querySelectorAll('input[type=range]').forEach((r) => { let last = +r.value; r.addEventListener('input', () => { if (Math.abs(r.value - last) >= 4) { last = +r.value; play('step', 25); } }); });
  document.querySelectorAll('input:not([type=range]), textarea').forEach((el) => el.addEventListener('focus', () => play('step', 80)));

  return { engine, section };
}
