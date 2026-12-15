// CPU profile of the map at one place on the route (real time, CPU slowed down). Prints the busiest functions.
// Usage: node tools/profile.mjs <km on the route | finale> [cpuRate] [seconds]
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const [where = '3700', rate = '4', secs = '3'] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const page = await context.newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
const cdp = await context.newCDPSession(page);
await page.goto(pathToFileURL(resolve('dist/index.html')).href);
await page.waitForTimeout(1500);
if (process.env.HIDE) await page.addStyleTag({ content: `${process.env.HIDE} { display: none !important; }` });
await page.evaluate((w) => {
  const a = window.__app;
  if (w === 'finale') { a.skip('finale'); return; }
  a.jump(1);
  a.skip('refuse');
}, where);
if (where !== 'finale') {
  // Back on the march at the given km: open the gate, then jump there.
  await page.evaluate((km) => { const a = window.__app; a.jumpAny(+km); }, where);
}
await page.waitForTimeout(where === 'finale' ? 6000 : 2500);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: +rate });
await cdp.send('Profiler.enable');
await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
await page.evaluate(() => { window.__ft = []; let last = performance.now(); const t = (n) => { window.__ft.push(n - last); last = n; requestAnimationFrame(t); }; requestAnimationFrame(t); });
await cdp.send('Profiler.start');
if (process.env.MOVE === 'js') {
  // March without input events: shows the cost of drawing alone.
  const t0 = Date.now();
  while (Date.now() - t0 < +secs * 1000) { await page.evaluate(() => window.__app.push(180)); await page.waitForTimeout(600); }
} else if (process.env.MOVE) {
  // Keep the army marching while the profile runs.
  const t0 = Date.now();
  while (Date.now() - t0 < +secs * 1000) {
    await page.mouse.move(214, 625); await page.mouse.down();
    for (let i = 1; i <= 8; i++) { await page.mouse.move(214, 625 - i * 36); await page.waitForTimeout(16); }
    await page.mouse.up(); await page.waitForTimeout(450);
  }
} else await page.waitForTimeout(+secs * 1000);
const { profile } = await cdp.send('Profiler.stop');
const ft = (await page.evaluate(() => window.__ft)).sort((a, b) => a - b);
console.log(`state ${JSON.stringify(await page.evaluate(() => { const s = window.__app.state; return { state: s.state, s: Math.round(s.s), zoom: +s.zoom.toFixed(2) }; }))} frames=${ft.length} p50=${ft[ft.length >> 1].toFixed(1)} p90=${ft[Math.floor(ft.length * 0.9)].toFixed(1)}`);
const self = new Map();
const byId = new Map(profile.nodes.map((n) => [n.id, n]));
const dt = profile.timeDeltas;
const count = new Map();
profile.samples.forEach((id, i) => count.set(id, (count.get(id) || 0) + (dt[i] || 0)));
for (const [id, us] of count) {
  const n = byId.get(id);
  const key = `${n.callFrame.functionName || '(anon)'}:${n.callFrame.lineNumber}`;
  self.set(key, (self.get(key) || 0) + us);
}
const total = [...self.values()].reduce((a, b) => a + b, 0);
[...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 22).forEach(([k, us]) => console.log(`${(us / 1000).toFixed(0).padStart(6)} ms ${(100 * us / total).toFixed(1).padStart(5)}%  ${k}`));
await browser.close();
