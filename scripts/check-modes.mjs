// QA: console errors and horizontal overflow at phone widths, plus reduced motion and no-WebGL fallbacks.
import { chromium } from 'playwright';
const url = process.argv[2] || 'http://localhost:8082/';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [w, h, rm] of [[375, 740], [390, 844], [430, 932], [1440, 900, 'reduce'], [390, 844, 'reduce']]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 600, hasTouch: w < 600, reducedMotion: rm || 'no-preference', serviceWorkers: 'block' });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await page.goto(url); await page.waitForTimeout(2500);
  const H = await page.evaluate(() => document.documentElement.scrollHeight);
  let worst = 0;
  for (let y = 0; y < H; y += 700) { await page.evaluate((y) => scrollTo(0, y), y); await page.waitForTimeout(150); worst = Math.max(worst, await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)); }
  if (rm) await page.screenshot({ path: `/tmp/shots/rm-${w}.png`, fullPage: true });
  console.log(w, rm || '', 'overflow', worst, 'errors', errs);
  await ctx.close();
}
await browser.close();
