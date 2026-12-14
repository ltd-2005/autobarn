// A scrollbar that is always drawn, on every screen, during every animation. The native one is
// hidden in CSS, so the page width never changes when sections pin, open or close.
export function customScrollbar({ scrollTo }) {
  const bar = document.createElement('div'); bar.className = 'sbar'; bar.setAttribute('aria-hidden', 'true');
  const thumb = document.createElement('div'); thumb.className = 'sbar-thumb'; bar.append(thumb);
  document.body.append(bar);
  let vh = 0, dh = 0, th = 0, last = '';
  const measure = () => { vh = innerHeight; dh = document.documentElement.scrollHeight; th = Math.max(48, (vh / dh) * vh); thumb.style.height = th.toFixed(1) + 'px'; draw(); };
  const draw = () => {
    const max = Math.max(1, dh - vh), y = ((scrollY / max) * (vh - th)).toFixed(1);
    if (y !== last) { thumb.style.transform = `translate3d(0,${y}px,0)`; last = y; }
  };
  let raf = 0;
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); }, { passive: true });
  addEventListener('resize', measure, { passive: true });
  new ResizeObserver(measure).observe(document.body);
  // drag the thumb, or press the track to jump there
  let drag = null;
  bar.addEventListener('pointerdown', (e) => {
    const r = thumb.getBoundingClientRect();
    const onThumb = e.clientY >= r.top && e.clientY <= r.bottom;
    const grab = onThumb ? e.clientY - r.top : th / 2;
    drag = { grab }; bar.classList.add('drag'); bar.setPointerCapture(e.pointerId);
    const go = (cy, immediate) => scrollTo(((cy - drag.grab) / (vh - th)) * (dh - vh), immediate);
    if (!onThumb) go(e.clientY, false);
    const move = (ev) => go(ev.clientY, true);
    const up = () => { drag = null; bar.classList.remove('drag'); bar.removeEventListener('pointermove', move); };
    bar.addEventListener('pointermove', move);
    bar.addEventListener('pointerup', up, { once: true }); bar.addEventListener('pointercancel', up, { once: true });
  });
  measure();
  return { measure, draw };
}
