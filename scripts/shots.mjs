import { chromium } from 'playwright';
const [w, h, prefix, query] = [+process.argv[2], +process.argv[3], process.argv[5], process.argv[6] || "debug"];
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
page.on('console', m => console.log('console:', m.type(), m.text()));
page.on('pageerror', e => console.log('pageerror', e.message));
await page.goto('http://localhost:5173/?' + query);
await page.waitForFunction(() => window.__hero, null, { timeout: 60000 });
await page.waitForTimeout(+process.env.WAIT || 1500);
for (const spec of process.argv[4].split(",")) {
  const [t, lift = 0] = spec.split(":").map(Number);
  if (query.includes("debug")) await page.evaluate(([t, l]) => window.__hero.debugSeek(t, l), [t, lift]);
  await page.screenshot({ path: `/tmp/shots/${prefix}-${spec.replace(":", "_")}.png` });
}
await browser.close();
