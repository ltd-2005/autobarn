// Moving strips of words and photo pills. Each strip's content is cloned once so a -50% loop is seamless.
// Hovering a word makes it heavier and nudges its neighbours aside; the hovered item itself never moves.
import { gsap } from 'gsap';
import { reducedMotion, finePointer } from './env.js';

export function setupTapes(els) {
  return els.map((el) => {
    const track = el.querySelector('.tape-track');
    [...track.children].forEach((li) => { const c = li.cloneNode(true); c.setAttribute('aria-hidden', 'true'); track.append(c); });
    const dir = +(el.dataset.dir || 1);
    const items = [...track.children];
    if (reducedMotion) return { el, tl: gsap.timeline({ paused: true }), speed() {} };

    const dur = items.length * 3.4;
    const tl = gsap.fromTo(track, { xPercent: dir > 0 ? 0 : -50 }, { xPercent: dir > 0 ? -50 : 0, ease: 'none', duration: dur, repeat: -1, paused: true });
    let hover = false, sdir = 1;
    const set = (ts, d = 0.4) => gsap.to(tl, { timeScale: ts, duration: d, overwrite: true });

    if (finePointer) {
      let cur = null;
      const clear = () => items.forEach((li) => li.classList.remove('push-l', 'push-r', 'push-l2', 'push-r2'));
      track.addEventListener('pointerover', (e) => {
        const li = e.target.closest('li'); if (!li || li === cur) return;
        cur = li; clear();
        const i = items.indexOf(li);
        items[i - 1]?.classList.add('push-l'); items[i + 1]?.classList.add('push-r');
        items[i - 2]?.classList.add('push-l2'); items[i + 2]?.classList.add('push-r2');
      });
      el.addEventListener('pointerenter', () => { hover = true; set(sdir * 0.18, 0.5); });
      el.addEventListener('pointerleave', () => { hover = false; cur = null; clear(); set(sdir, 0.7); });
    }
    return {
      el, tl,
      speed(v, d) { if (d) sdir = d; if (hover || tl.paused()) return; /* off screen: nothing to speed up */ set(sdir * (1 + Math.min(5, Math.abs(v) * 0.22)), 0.35); },
    };
  });
}
