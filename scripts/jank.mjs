// Jank probe: load-time long tasks, then a scroll through the whole page, all at 4x CPU throttle.
// Reports per-section slow frames, worst frame, layout shift and the longest animation frame's script.
// usage: node scripts/jank.mjs <url> [desktop|phone] [fling]
//   fling: big jumps (scrollbar drag / End key) instead of a steady wheel
import { chromium } from 'playwright';
const [url, kind = 'desktop', mode = 'wheel'] = process.argv.slice(2);
const phone = kind === 'phone';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: 1, isMobile: phone, hasTouch: phone, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.addInitScript(() => {
  window.__lt = []; window.__cls = 0;
  new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: 'longtask', buffered: true });
  new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.__cls += e.value; })).observe({ type: 'layout-shift', buffered: true });
});
const cdp = await ctx.newCDPSession(page);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
await page.goto(url, { waitUntil: 'load' });
await page.waitForTimeout(9000); // intro + car arrives
const load = await page.evaluate(() => {
  const lt = window.__lt.filter(([s]) => s < 12000);
  return { longTasks: lt.length, longest: Math.max(0, ...lt.map((x) => x[1])), blockedLoad: lt.reduce((a, [, d]) => a + Math.max(0, d - 50), 0), top5: lt.sort((a, b) => b[1] - a[1]).slice(0, 5) };
});
const res = await page.evaluate(async (mode) => {
  const rows = {}; let last = performance.now(), on = true, prevY = scrollY;
  const secs = [...document.querySelectorAll('.hero-pin, main > section, main > .tape, footer')];
  const sec = () => { const mid = innerHeight / 2; for (const el of secs) { const r = el.getBoundingClientRect(); if (r.top <= mid && r.bottom >= mid) return el.id || String(el.className).split(' ')[0]; } return 'other'; };
  const row = (k) => rows[k] || (rows[k] = { frames: 0, slow: 0, worst: 0, shift: 0, loaf: 0, script: '' });
  const all = [];
  const loop = (now) => { const dt = now - last; last = now; all.push(dt); const r = row(sec()); r.frames++; if (dt > 24) r.slow++; r.worst = Math.max(r.worst, Math.round(dt)); prevY = scrollY; if (on) requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  const watch = (type, fn) => { try { new PerformanceObserver((l) => l.getEntries().forEach(fn)).observe({ type }); } catch (e) {} };
  watch('layout-shift', (e) => { if (!e.hadRecentInput) { const r = row(sec()); r.shift = +(r.shift + e.value).toFixed(3); } });
  watch('long-animation-frame', (e) => { const r = row(sec()); if (e.duration > r.loaf) { r.loaf = Math.round(e.duration); const s = [...(e.scripts || [])].sort((a, b) => b.duration - a.duration)[0]; r.script = s ? (s.sourceURL || '').split('/').pop().slice(0, 18) + ' ' + (s.sourceFunctionName || s.invoker || '').slice(0, 30) + ' ' + Math.round(s.duration) : ''; } });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const H = document.documentElement.scrollHeight - innerHeight;
  if (mode === 'fling') {
    for (const f of [0.5, 1, 0, 0.25, 0.75, 0]) { window.scrollTo(0, H * f); await wait(900); }
  } else {
    for (let y = 0; y <= H; y += 60) { window.scrollTo(0, y); await wait(16); }
    await wait(800);
  }
  on = false;
  const f = all.slice(2);
  return { frames: f.length, stutter: f.filter((d) => d > 33).length, worst: Math.round(Math.max(...f)), blocked: Math.round(f.filter((d) => d > 50).reduce((a, d) => a + d - 50, 0)), height: document.documentElement.scrollHeight, rows };
}, mode);
const cls = await page.evaluate(() => +window.__cls.toFixed(3));
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const { rows, ...sum } = res;
console.log(JSON.stringify({ kind, mode, load, ...sum, cls, overflow, errors }));
console.table(rows);
await browser.close();
