// Starts the landscape build in a worker as early as possible. If workers are unavailable or the
// worker fails, the same code runs on the main thread, so the hero always gets its hill.
let job = null;
export function startWorld({ lowPower = false } = {}) {
  if (job) return job;
  job = new Promise((resolve, reject) => {
    const inline = () => import('./world-data.js').then((m) => resolve(m.buildWorldData({ lowPower }).data), reject);
    let wk;
    try { wk = new Worker(new URL('./world.worker.js', import.meta.url), { type: 'module' }); } catch { inline(); return; }
    wk.onmessage = ({ data }) => { wk.terminate(); resolve(data); };
    wk.onerror = (e) => { e.preventDefault?.(); wk.terminate(); inline(); };
    wk.postMessage({ lowPower });
  });
  return job;
}
