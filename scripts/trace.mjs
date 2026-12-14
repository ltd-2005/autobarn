// Trace split while scrolling (or during load): time per main-thread event type and the hottest JS functions.
// usage: node scripts/trace.mjs <url> [desktop|phone] [load|scroll] [from] [to]   (from/to: 0..1 of the page)
import { chromium } from 'playwright';
const [url, kind = 'desktop', what = 'scroll', from = '0', to = '1'] = process.argv.slice(2);
const phone = kind === 'phone';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: 1, isMobile: phone, hasTouch: phone, serviceWorkers: 'block' });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
const events = [];
cdp.on('Tracing.dataCollected', (d) => events.push(...d.value));
const done = new Promise((r) => cdp.on('Tracing.tracingComplete', r));
const start = () => cdp.send('Tracing.start', { categories: 'devtools.timeline,disabled-by-default-devtools.timeline,v8.execute,disabled-by-default-v8.cpu_profiler', transferMode: 'ReportEvents' });
if (what === 'load') { await start(); await page.goto(url, { waitUntil: 'load' }); await page.waitForTimeout(9000); }
else {
  await page.goto(url, { waitUntil: 'load' }); await page.waitForTimeout(9000);
  // jump to the start, then scroll with real wheel input (the smooth-scroll path a mouse user takes)
  const H = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  await page.evaluate((y) => scrollTo(0, y), H * +from); await page.waitForTimeout(1500);
  await page.mouse.move(700, 450);
  await start();
  if (phone) await page.evaluate(async ([a, b, H]) => { for (let y = H * a; y <= H * b; y += 40) { scrollTo(0, y); await new Promise((r) => requestAnimationFrame(r)); } }, [+from, +to, H]); // touch scrolling is native
  else for (let i = 0; i < 400 && (await page.evaluate(() => scrollY)) < H * +to - 10; i++) { await page.mouse.wheel(0, 120); await page.waitForTimeout(40); }
  await page.waitForTimeout(800);
}
await cdp.send('Tracing.end'); await done;
// main renderer thread = the one with the most RunTask time
const byTid = {};
for (const e of events) if (e.name === 'RunTask' && e.dur) byTid[e.tid] = (byTid[e.tid] || 0) + e.dur;
const main = +Object.entries(byTid).sort((a, b) => b[1] - a[1])[0][0];
const mainProfiles = new Set(events.filter((e) => e.name === 'Profile' && e.tid === main).map((e) => e.id));
const isMainChunk = (e) => mainProfiles.has(e.id);
const names = {};
const want = ['FunctionCall', 'EvaluateScript', 'v8.compile', 'TimerFire', 'FireAnimationFrame', 'EventDispatch', 'UpdateLayoutTree', 'Layout', 'PrePaint', 'Paint', 'Layerize', 'Commit', 'RasterTask', 'DecodeImage', 'GPUTask', 'MajorGC', 'MinorGC', 'V8.GC_SCAVENGER', 'HitTest', 'IntersectionObserverController::computeIntersections', 'UpdateLayer', 'ParseHTML', 'ScheduleStyleRecalculation'];
for (const e of events) if (e.tid === main && e.dur && want.includes(e.name)) names[e.name] = (names[e.name] || 0) + e.dur / 1000;
const rt = byTid[main] / 1000;
const cnt = (n) => events.filter((e) => e.tid === main && e.name === n).length;
const framesN = cnt('PrePaint') || 1;
const perFrame = { frames: framesN, styleRecalcsPerFrame: +(cnt('UpdateLayoutTree') / framesN).toFixed(2), layoutsPerFrame: +(cnt('Layout') / framesN).toFixed(2) };
console.log(JSON.stringify({ kind, what, mainBusyMs: Math.round(rt), ...perFrame, split: Object.fromEntries(Object.entries(names).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, Math.round(v)])) }));
// hottest functions from the sampling profile
const nodes = new Map(), self = new Map();
let prof = null;
for (const e of events) {
  if (e.name === 'ProfileChunk' && isMainChunk(e) && e.args?.data?.cpuProfile) {
    const cp = e.args.data.cpuProfile;
    (cp.nodes || []).forEach((n) => nodes.set(n.id, n));
    const td = e.args.data.timeDeltas || [];
    (cp.samples || []).forEach((s, i) => self.set(s, (self.get(s) || 0) + (td[i] || 0)));
  }
}
const agg = {};
for (const [id, us] of self) { const n = nodes.get(id); if (!n) continue; const cf = n.callFrame; const k = `${cf.functionName || '(anon)'} ${String(cf.url || '').split('/').pop()}:${cf.lineNumber}`; agg[k] = (agg[k] || 0) + us / 1000; }
// long tasks: top functions inside each
const prof0 = events.find((e) => e.name === 'Profile' && e.tid === main);
let t = prof0?.args?.data?.startTime || 0; const samples = [];
for (const e of events) if (e.name === 'ProfileChunk' && isMainChunk(e) && e.args?.data?.cpuProfile) { const td = e.args.data.timeDeltas || []; (e.args.data.cpuProfile.samples || []).forEach((sId, i) => { t += td[i] || 0; samples.push([t, sId]); }); }
const longs = events.filter((e) => e.tid === main && e.name === 'RunTask' && e.dur > 150000).sort((a, b) => a.ts - b.ts);
for (const L of longs) {
  const c = {}; for (const [ts, id] of samples) if (ts >= L.ts && ts <= L.ts + L.dur) { const n = nodes.get(id); if (!n) continue; let k = n.callFrame.functionName || '(anon)'; c[k] = (c[k] || 0) + 1; }
  console.log('task', Math.round(L.dur / 1000) + 'ms', Object.entries(c).filter(([k]) => !/^\((idle|program|garbage)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => k + ':' + v).join(' '));
}
console.table(Object.entries(agg).filter(([k]) => !/^\((idle|program|garbage)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 18).map(([k, v]) => ({ fn: k.slice(0, 70), ms: Math.round(v) })));
await browser.close();
