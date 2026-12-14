// Triangle budget and frame cost of the hero: per-object triangles, draw calls and the mean time
// of a full render (GPU flushed each frame). Also saves a screenshot of the hero for comparison.
// usage: node scripts/polys.mjs <url> [desktop|phone] [shot.png]
import { chromium } from 'playwright';
const [url, kind = 'desktop', shot] = process.argv.slice(2);
const phone = kind === 'phone';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: 1, isMobile: phone, hasTouch: phone, serviceWorkers: 'block' });
const page = await ctx.newPage();
// a desktop here reports few cores; pretend it is a full desktop so the scene is built at full size
if (!phone) await page.addInitScript(() => { Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 }); Object.defineProperty(navigator, 'deviceMemory', { get: () => 8 }); });
page.on('pageerror', (e) => console.error('pageerror', e.message));
await page.goto(url, { waitUntil: 'load' });
await page.waitForFunction(() => window.__hero?.stats, null, { timeout: 60000 });
await page.waitForTimeout(12000); // car settles, foliage joins
const { rows, info } = await page.evaluate(() => window.__hero.stats());
const ms = await page.evaluate(() => window.__hero.bench(20));
const groups = {};
for (const r of rows) { const k = `${r.name} (${r.tris} x ${r.inst})`; groups[k] = (groups[k] || 0) + r.total; }
const top = Object.entries(groups).sort((a, b) => b[1] - a[1]).slice(0, 30);
const total = rows.reduce((a, r) => a + r.total, 0);
console.log(JSON.stringify({ kind, triangles: Math.round(total), drawn: info.triangles, calls: info.calls, frameMs: +ms.toFixed(1) }));
for (const [k, v] of top) console.log(String(Math.round(v)).padStart(10), k);
if (shot) await page.screenshot({ path: shot });
await browser.close();
