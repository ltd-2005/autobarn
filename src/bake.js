// One long-lived worker that bakes textures to PNG blobs (bake.worker.js). Each call resolves to an
// object URL. Without OffscreenCanvas or workers, `fallback` draws the same thing on the page.
let wk = null, ok = typeof OffscreenCanvas !== 'undefined' && typeof Worker !== 'undefined', seq = 0;
const waiting = new Map();
function worker() {
  if (wk || !ok) return wk;
  try {
    wk = new Worker(new URL('./bake.worker.js', import.meta.url), { type: 'module' });
    wk.onmessage = ({ data: { id, blob, error } }) => { const w = waiting.get(id); if (!w) return; waiting.delete(id); error || !blob ? w.fail() : w.done(URL.createObjectURL(blob)); };
    wk.onerror = (e) => { e.preventDefault?.(); ok = false; wk = null; waiting.forEach((w) => w.fail()); waiting.clear(); };
  } catch { ok = false; wk = null; }
  return wk;
}
export function bakeOff(kind, args, fallback) {
  return new Promise((resolve) => {
    const w = worker();
    if (!w) { fallback().then(resolve); return; }
    const id = ++seq;
    waiting.set(id, { done: resolve, fail: () => fallback().then(resolve) });
    w.postMessage({ id, kind, args });
  });
}
