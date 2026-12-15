// The footer's roller shutter: ribbed steel slats running in two guide rails, rolled up into a
// coil box by scroll. The slats are real elements so the hinge slots open as the curtain is
// pulled taut; the wear (scuffs, rust, dirt, a faded painted sign) is baked once to one canvas
// sheet that every slat shows its own strip of. Only transforms change while scrolling.
import { gsap } from 'gsap';

const url = (cv) => new Promise((res) => cv.toBlob((b) => res(b ? URL.createObjectURL(b) : cv.toDataURL()), 'image/png'));

// sizes follow the CSS (.door custom properties) so phone and desktop can differ
const idle = (f) => (window.requestIdleCallback || ((g) => setTimeout(g, 300)))(f, { timeout: 2500 });
const num = (el, name) => parseFloat(getComputedStyle(el).getPropertyValue(name)) || 0;

export function setupDoor(foot, { lowPower = false } = {}) {
  const door = foot.querySelector('.door');
  const well = door.querySelector('.door-well');
  const curtain = door.querySelector('.door-curtain');
  const slatsEl = door.querySelector('.door-slats');
  const barEl = door.querySelector('.door-bar');
  const hubs = door.querySelectorAll('.door-hub');

  let slats = [], n = 0, h = 44, gap = 3, barH = 40, wellH = 0, wellW = 0, base = 0, travel = 0, radius = 20;
  let p = 0, bakedW = 0, bakedRows = 0, sheetUrl = '';

  function build() {
    h = num(door, '--slat'); gap = num(door, '--slot'); barH = barEl.offsetHeight; radius = num(door, '--box') * 0.32;
    wellH = well.clientHeight; wellW = well.clientWidth;
    const want = Math.ceil((wellH - barH) / h) + 1;
    if (want !== n) {
      slatsEl.textContent = '';
      slats = [];
      for (let i = 0; i < want; i++) {
        const s = document.createElement('i');
        s.style.setProperty('--i', i);
        // the lowest few slats carry road dirt and splash
        s.style.setProperty('--d', Math.max(0, (i - (want - 5)) / 5).toFixed(2));
        slatsEl.append(s); slats.push(s);
      }
      n = want;
    }
    // closed: the bottom bar's seal sits on the floor and the top slats run up into the box
    base = wellH - (n * h + barH);
    // the dark backing behind the hinge slots has to reach the bar once every slot has opened
    curtain.style.paddingBottom = `${n * gap}px`;
    // open: the bottom bar parks right under the box, stopped by its end stops
    travel = -n * (h + gap) - base;
    idle(bake);
    apply(p, true);
  }

  // 0 - 0.1: the motor takes up the slack, every hinge pulls open and light shows through the slots
  // 0.1 - 1: the curtain winds up, a little faster as the coil fattens, and eases into its stops
  const TAKE_UP = 0.1;
  // speeds up as the coil grows (power 1.35), then brakes evenly over the last 15% into the stops
  const A = 0.85, EASE_A = 1 / (1 + 0.675 * (1 - A) / A), V_A = 1.35 * EASE_A / A;
  let lastSlot = -1;
  function apply(t, force) {
    p = t;
    const k = Math.min(1, t / TAKE_UP);
    const slot = gap * (k * k * (3 - 2 * k));
    const q = t <= TAKE_UP ? 0 : (t - TAKE_UP) / (1 - TAKE_UP);
    const wind = q < A ? EASE_A * (q / A) ** 1.35 : EASE_A + V_A * ((q - A) - (q - A) ** 2 / (2 * (1 - A)));
    const y = base - n * slot + wind * (travel + n * gap);
    curtain.style.transform = `translate3d(0,${y.toFixed(2)}px,0)`;
    if (force || Math.abs(slot - lastSlot) > 0.01) {
      lastSlot = slot;
      for (let i = 0; i < n; i++) slats[i].style.transform = slot ? `translate3d(0,${(i * slot).toFixed(2)}px,0)` : '';
      barEl.style.transform = slot ? `translate3d(0,${(n * slot).toFixed(2)}px,0)` : '';
    }
    // the coil turns with the cloth it takes in: arc length over radius
    const turned = (base - y) / radius;
    const r = `rotate(${(turned * 57.2958).toFixed(1)}deg)`;
    hubs.forEach((el) => { el.style.transform = r; });
  }

  // one wear sheet the size of the whole curtain: every slat shows its own band of it
  async function bake() {
    if (Math.abs(wellW - bakedW) < 80 && n === bakedRows) { place(); return; }
    bakedW = wellW; bakedRows = n;
    const scale = Math.min(lowPower ? 0.5 : 1, (lowPower ? 700 : 1600) / wellW);
    const W = Math.round(wellW * scale), S = h * scale, H = Math.round(n * S);
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

    // brushed, uneven paint: long faint horizontal streaks
    for (let i = 0; i < W * H / 900; i++) {
      const y = rnd() * H, x = rnd() * W, len = 20 + rnd() * 220;
      c.fillStyle = rnd() < 0.5 ? `rgba(255,255,255,${0.02 + rnd() * 0.05})` : `rgba(0,0,0,${0.03 + rnd() * 0.06})`;
      c.fillRect(x, y, len, 1);
    }
    // a faded painted sign across the middle, chipped where hands and bumpers hit it
    try { await document.fonts.load(`800 ${Math.round(S * 1.7)}px "Geist Mono"`); } catch {}
    const fs = Math.min(W / 9, S * 2.2);
    c.save();
    c.font = `800 ${fs}px "Geist Mono", ui-monospace, monospace`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = 'rgba(233,235,230,.2)';
    const sy = Math.round(n * 0.42) * S + S * 0.5;
    c.fillText('KEEP CLEAR', W * 0.5, sy);
    c.fillStyle = 'rgba(242,165,22,.22)';
    c.font = `800 ${fs * 0.42}px "Geist Mono", ui-monospace, monospace`;
    c.fillText('DOOR IN USE 7:30 - 5:30', W * 0.5, sy + fs * 0.9);
    c.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(0,0,0,${0.4 + rnd() * 0.6})`; c.fillRect(W * 0.2 + rnd() * W * 0.6, sy - fs * 0.7 + rnd() * fs * 1.9, 1 + rnd() * 5, 1 + rnd() * 3); }
    c.restore();
    // scratches: thin bright lines, mostly near the handle height
    for (let i = 0; i < 70; i++) {
      const x = rnd() * W, y = H * (0.45 + rnd() * 0.5), dx = (rnd() - 0.5) * 140, dy = (rnd() - 0.5) * 18;
      c.strokeStyle = `rgba(220,226,222,${0.08 + rnd() * 0.16})`; c.lineWidth = 0.6 + rnd() * 0.8;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + dx, y + dy); c.stroke();
    }
    // rust: blooms near the rails and the bottom, each bleeding a streak down the slats below it
    const rust = (x, y, r) => {
      for (let j = 0; j < 14; j++) {
        const a = rnd() * Math.PI * 2, d = rnd() * r;
        c.fillStyle = `rgba(${92 + rnd() * 30},${54 + rnd() * 14},${32 + rnd() * 8},${0.12 + rnd() * 0.22})`;
        c.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.5, 1 + rnd() * r * 0.4, 1 + rnd() * r * 0.25);
      }
      const len = S * (1 + rnd() * 3);
      const g = c.createLinearGradient(0, y, 0, y + len);
      g.addColorStop(0, 'rgba(104,60,34,.16)'); g.addColorStop(1, 'rgba(104,60,34,0)');
      c.fillStyle = g; c.fillRect(x - 0.5, y, 1 + rnd() * 2, len);
    };
    for (let i = 0; i < 26; i++) {
      const edge = rnd() < 0.6;
      const x = edge ? (rnd() < 0.5 ? rnd() * W * 0.06 : W - rnd() * W * 0.06) : rnd() * W;
      const y = edge ? rnd() * H : H * (0.7 + rnd() * 0.3);
      rust(x, y, 2 + rnd() * 6);
    }
    // grime: a few dark smudges where the door gets pushed by hand
    for (let i = 0; i < 10; i++) {
      const x = W * (0.3 + rnd() * 0.4), y = H - S * (1 + rnd() * 2.5), r = 14 + rnd() * 26;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(20,18,14,.18)'); g.addColorStop(1, 'rgba(20,18,14,0)');
      c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // fine speckle so the paint never reads as flat: one small noise tile, laid as a pattern
    const t = document.createElement('canvas'); t.width = t.height = 128;
    const tc = t.getContext('2d'), img = tc.createImageData(128, 128), d = img.data;
    for (let i = 0; i < d.length; i += 4) if (rnd() < 0.14) { d[i] = d[i + 1] = d[i + 2] = rnd() < 0.5 ? 0 : 255; d[i + 3] = 12 + rnd() * 26; }
    tc.putImageData(img, 0, 0);
    c.fillStyle = c.createPattern(t, 'repeat'); c.fillRect(0, 0, W, H);
    const next = await url(cv);
    if (sheetUrl) URL.revokeObjectURL(sheetUrl);
    sheetUrl = next;
    door.style.setProperty('--wear', `url(${sheetUrl})`);
    place();
  }
  function place() { door.style.setProperty('--wear-size', `${wellW}px ${n * h}px`); }

  build();
  const ro = new ResizeObserver(() => { if (well.clientHeight !== wellH || well.clientWidth !== wellW) build(); });
  ro.observe(well);

  const state = { t: 0 };
  return {
    // hand the scroll progress (0 shut, 1 open) to the door
    tween: (scrollTrigger) => gsap.to(state, { t: 1, ease: 'none', scrollTrigger, onUpdate: () => apply(state.t) }),
  };
}
