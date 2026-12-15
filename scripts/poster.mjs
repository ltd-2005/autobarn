// Renders the parked car in the garage (both canvas layers, no page text) to public/poster.webp, used when WebGL is unavailable.
import { chromium } from 'playwright';
import sharp from 'sharp';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
await page.goto('http://localhost:5173/?debug');
await page.waitForFunction(() => window.__hero, null, { timeout: 60000 });
const url = await page.evaluate(() => {
  window.__hero.debugSeek(8);
  const front = document.querySelector('.stage'), back = document.querySelector('.stage-back');
  const c = document.createElement('canvas'); c.width = back.width; c.height = back.height;
  const ctx = c.getContext('2d'); ctx.drawImage(back, 0, 0); ctx.drawImage(front, 0, 0);
  return c.toDataURL('image/png');
});
await sharp(Buffer.from(url.split(',')[1], 'base64')).webp({ quality: 80, alphaQuality: 90 }).toFile('public/poster.webp');
await browser.close();
