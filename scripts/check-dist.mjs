import { chromium } from 'playwright';
const exe = process.env.CHROME_PATH;
for (const [name, args, opts] of [['built', ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'], {}], ['nowebgl', ['--disable-3d-apis'], {}], ['reduced', ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'], { reducedMotion: 'reduce' }]]) {
  const browser = await chromium.launch({ args });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, ...opts });
  const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await page.goto('http://localhost:4173/');
  await page.waitForTimeout(name === 'built' ? 12000 : 6000);
  await page.screenshot({ path: `/tmp/shots/x-${name}.png` });
  console.log(name, errs, await page.evaluate(() => ({ poster: !document.querySelector('.poster').hidden, done: window.__hero?.done, replay: !document.querySelector('.replay').hidden })));
  await browser.close();
}
