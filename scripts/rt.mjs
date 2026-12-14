import { chromium } from 'playwright';
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('pageerror', e => console.log('pageerror', e.message));
page.on('console', m => m.type()==='error' && console.log('console', m.text()));
const t0 = Date.now();
await page.goto('http://localhost:5173/' + (process.argv[2]||''));
for (let i = 0; i < 8; i++) { await page.waitForTimeout(1000); await page.screenshot({ path: `/tmp/shots/rt-${i}.png` }); }
console.log(await page.evaluate(() => ({ done: window.__hero?.done, replay: !document.querySelector('.replay').hidden, top: document.querySelector('.headline').style.top })));
// frame time measurement
await browser.close();
