// Real-time run (no capture mode) on an emulated slow phone: CPU x4 slower. Prints frame-time stats.
// Usage: node tools/perf.mjs [cpuRate] [extraQuery]
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const rate = +(process.argv[2] || 4);
const extra = process.argv[3] || '';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const cdp = await context.newCDPSession(page);
await cdp.send('Emulation.setCPUThrottlingRate', { rate });
await page.goto(pathToFileURL(resolve('dist/index.html')).href + (extra ? '?' + extra : ''));
await page.waitForTimeout(1500);
await page.evaluate(() => {
  window.__ft = [];
  let last = performance.now();
  window.__long = [];
  window.__fs = {};
  const tick = (t) => { const d = t - last; window.__ft.push(d); { const k = window.__app.state.state; (window.__fs[k] = window.__fs[k] || []).push(d); } { const S = window.__app.state; if (S.state !== window.__ps) { window.__long.push("[" + S.state + " t" + S.now.toFixed(2) + "]"); window.__ps = S.state; } if (d > 50) window.__long.push(Math.round(d) + "@" + S.state + ":" + Math.round(S.s) + "/t" + S.now.toFixed(2)); } last = t; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
});
const W = 390, H = 844;
const swipe = async () => {
  await page.mouse.move(W * 0.55, H * 0.74);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) { await page.mouse.move(W * 0.55, H * 0.74 - i * 36); await page.waitForTimeout(16); }
  await page.mouse.up();
};
for (let i = 0; i < 40; i++) {
  const st = await page.evaluate(() => window.__app.state.state);
  if (st === 'stop') break;
  await swipe();
  await page.waitForTimeout(500);
}
await page.waitForTimeout(2500);
const box = await page.locator('#tondo').boundingBox();
if (box) {
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  await page.mouse.move(cx - box.width * 0.45, cy - box.height * 0.3);
  await page.mouse.down();
  for (let i = 1; i <= 6; i++) { await page.mouse.move(cx - box.width * 0.45 + i * box.width * 0.15, cy - box.height * 0.3 + i * box.height * 0.1); await page.waitForTimeout(16); }
  await page.mouse.up();
}
await page.waitForTimeout(3500);
await page.locator('#stop-next').click().catch((e) => errors.push('next: ' + e.message));
await page.waitForTimeout(1000);
for (let i = 0; i < 80; i++) {
  if ((await page.evaluate(() => window.__app.state.state)) !== 'march') break;
  await swipe();
  await page.waitForTimeout(450);
}
await swipe();
await page.locator('#quiz-start').waitFor({ state: 'visible', timeout: 30000 }).catch((e) => errors.push('quiz-start: ' + e.message));
await page.waitForTimeout(500);
await page.locator('#quiz-start').click().catch((e) => errors.push('quiz: ' + e.message));
for (const i of [1, 2, 0]) {
  await page.waitForTimeout(900);
  await page.locator('#quiz-options .opt').nth(i).click().catch((e) => errors.push('answer: ' + e.message));
  await page.waitForTimeout(1500);
}
await page.waitForTimeout(2500);
console.log("knot baked:", await page.evaluate(() => !!document.querySelector("#knot-art image")));
const ft = await page.evaluate(() => window.__ft);
const st = await page.evaluate(() => window.__app.state.state);
ft.sort((a, b) => a - b);
const q = (p) => ft[Math.min(ft.length - 1, Math.floor(p * ft.length))].toFixed(1);
const fps = (1000 / (ft.reduce((a, b) => a + b, 0) / ft.length)).toFixed(1);
console.log(`cpu x${rate} frames=${ft.length} avgFps=${fps} p50=${q(0.5)}ms p90=${q(0.9)}ms p99=${q(0.99)}ms long(>50ms)=${ft.filter((x) => x > 50).length} final=${st}`);
console.log("long:", (await page.evaluate(() => window.__long)).join(" "));
const fs = await page.evaluate(() => window.__fs);
for (const [k, v] of Object.entries(fs)) {
  v.sort((a, b) => a - b);
  const qq = (p) => v[Math.min(v.length - 1, Math.floor(p * v.length))].toFixed(1);
  console.log(`  ${k.padEnd(7)} frames=${String(v.length).padStart(4)} p50=${qq(0.5)}ms p90=${qq(0.9)}ms p99=${qq(0.99)}ms`);
}
console.log(errors.length ? errors.join('\n') : 'no errors');

await browser.close();
