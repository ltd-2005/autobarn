// Frame-time baseline: scroll the whole page with CPU throttled 4x and count frames over 33 ms.
// usage: node scripts/perf.mjs <url> [desktop|phone]
import { chromium } from 'playwright';
const [url, kind = 'desktop'] = process.argv.slice(2);
const vp = kind === 'phone' ? { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true } : { width: 1440, height: 900 };
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto(url, { waitUntil: 'load' });
await page.waitForTimeout(6000); // intro + car arrives
const cdp = await ctx.newCDPSession(page);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
const res = await page.evaluate(async () => {
  const frames = []; let last = performance.now(), on = true;
  const where = {}; const secAt = () => { const els = [...document.querySelectorAll('main > section, footer')]; const y = scrollY + innerHeight / 2; const e = els.filter((el) => el.offsetTop <= y).pop(); return e ? (e.id || e.className.split(' ')[0]) : 'top'; };
  const loop = (t) => { const d = t - last; frames.push(d); if (d > 33) { const k = secAt(); where[k] = (where[k] || 0) + 1; } last = t; if (on) requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  const H = document.documentElement.scrollHeight - innerHeight;
  for (let y = 0; y <= H; y += 60) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 16)); }
  await new Promise((r) => setTimeout(r, 800));
  on = false;
  const f = frames.slice(2);
  return { frames: f.length, stutter: f.filter((d) => d > 33).length, worst: Math.round(Math.max(...f)), blocked: Math.round(f.filter((d) => d > 50).reduce((a, d) => a + d - 50, 0)), height: document.documentElement.scrollHeight, where };
});
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
console.log(JSON.stringify({ kind, ...res, overflow, errors }));
await browser.close();
