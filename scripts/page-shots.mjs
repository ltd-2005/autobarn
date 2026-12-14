// QA: hero end state, then screenshots while wheel-scrolling down the page.
import { chromium } from 'playwright';
const [w, h, prefix, steps = 12, url = 'http://localhost:5173/'] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: +w, height: +h }, colorScheme: process.env.SCHEME || 'light', isMobile: +w < 600, hasTouch: +w < 600 });
page.on('pageerror', (e) => console.log('pageerror', e.message));
page.on('console', (m) => m.type() === 'error' && console.log('console', m.text()));
await page.goto(url + '?debug');
await page.waitForFunction(() => window.__hero, null, { timeout: 60000 });
await page.waitForTimeout(1800);
await page.evaluate(() => window.__hero.debugSeek(8));
await page.screenshot({ path: `/tmp/shots/${prefix}-00.png` });
const total = await page.evaluate(() => document.documentElement.scrollHeight);
for (let i = 1; i <= +steps; i++) {
  await page.mouse.move(+w / 2, +h / 2);
  for (let k = 0; k < 6; k++) { await page.mouse.wheel(0, total / +steps / 6); await page.waitForTimeout(60); }
  await page.waitForTimeout(1400);
  await page.screenshot({ path: `/tmp/shots/${prefix}-${String(i).padStart(2, '0')}.png` });
}
await browser.close();
