// Renders the section stills into public/img (needs `npm run dev` on :5173).
import { chromium } from 'playwright';
import sharp from 'sharp';
import fs from 'node:fs';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.on('pageerror', e => console.log(e.message));
await page.goto('http://localhost:5173/tools/render.html');
await page.waitForFunction(() => window.ready, null, { timeout: 60000 });
fs.mkdirSync('public/img', { recursive: true });
const shots = {
  // front three-quarter close-up of the headlights and grille
  headlight: { w: 1600, h: 1100, pos: [1.9, 0.75, 3.9], target: [0.3, 0.62, 2.0], fov: 32, keyPos: [-3, 5, 6], rimPos: [4, 2, -4], env: 0.6, exposure: 1.0, shadow: 0.4 },
  // long side profile for the dark restoration band
  profile: { w: 2000, h: 900, pos: [8.2, 0.85, 0.0], target: [0, 0.6, 0.0], fov: 21.5, keyPos: [3, 6, -6], rimPos: [-4, 3, 5], env: 0.25, exposure: 1.05, shadow: 0.0 },
  // tail fin from behind
  fin: { w: 1200, h: 1300, pos: [-2.6, 1.15, -5.6], target: [-0.2, 0.62, -1.9], fov: 30, keyPos: [5, 4, 4], rimPos: [-3, 2, -5], env: 0.6, exposure: 1.0, shadow: 0.45 },
};
for (const [name, opt] of Object.entries(shots)) {
  const url = await page.evaluate((o) => window.shot(o), opt);
  await sharp(Buffer.from(url.split(',')[1], 'base64')).webp({ quality: 82, alphaQuality: 90 }).toFile(`public/img/${name}.webp`);
  console.log(name);
}
await browser.close();
