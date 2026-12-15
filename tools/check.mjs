// Plays the whole lesson frame by frame (capture mode) with real pointer input and saves screenshots of key moments.
// Usage: node tools/check.mjs [width] [height] [dpr] [outDir] [extraQuery, e.g. lang=ru]
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import { resolve, join } from 'node:path';
import { mkdirSync } from 'node:fs';

const [w = '390', h = '844', dpr = '3', outDir = 'shots', extra = ''] = process.argv.slice(2);
const W = +w, H = +h;
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const mobile = W < 700;
const context = await browser.newContext({
  viewport: { width: W, height: H }, deviceScaleFactor: +dpr, isMobile: mobile, hasTouch: mobile,
});
const page = await context.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
await page.goto(pathToFileURL(resolve('dist/index.html')).href + '?capture=1' + (extra ? '&' + extra : ''));
await page.evaluate(() => window.__cap.ready);

const step = (ms, n = 1) => page.evaluate(([ms, n]) => window.__cap.run(ms, n), [ms, n]);
const secs = (s) => step(1000 / 60, Math.round(s * 60));
const state = () => page.evaluate(() => {
  const s = window.__app.state;
  return { state: s.state, s: Math.round(s.s), gate: Math.round(s.gate), era: s.eraYear, zoom: +s.zoom.toFixed(2), t: +s.now.toFixed(1) };
});
const shot = async (name) => { await page.screenshot({ path: join(outDir, `${name}.png`) }); console.log('shot', name, JSON.stringify(await state())); };

async function swipe(dy = 420, time = 0.3, x = W * 0.5, y0 = H * 0.75) {
  const n = Math.max(2, Math.round(time * 60));
  await page.mouse.move(x, y0);
  await page.mouse.down();
  for (let i = 1; i <= n; i++) {
    await page.mouse.move(x, y0 - (dy * i) / n);
    await step(1000 / 60);
  }
  await page.mouse.up();
}
async function marchTo(km) {
  let guard = 0;
  while (guard++ < 80) {
    const st = await state();
    if (st.s >= km || st.state !== 'march') return;
    await swipe(260, 0.25);
    await secs(0.25);
  }
}
async function marchToGate() {
  let guard = 0;
  while ((await state()).state === 'march' && guard++ < 80) { await swipe(300, 0.3); await secs(0.4); }
}

await secs(2.8);
await shot('01-title');
await swipe(300, 0.3);
await secs(0.5);
await shot('02-swoop');
const keys = await page.evaluate(() => window.__app.state.keys);
await marchTo(keys.sestos - 10);
await secs(1.2);
await shot('03-crossing');
await marchTo(keys.granicus - 4);
await secs(0.2);
await shot('04-granicus');
await secs(1.4);
await shot('04b-granicus-after');
await marchToGate();
await secs(2.6);
await shot('05-knot');
// Slash across the tondo.
const box = await page.locator('#tondo').boundingBox();
const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
await page.mouse.move(cx - box.width * 0.42, cy - box.height * 0.3);
await page.mouse.down();
for (let i = 1; i <= 10; i++) {
  await page.mouse.move(cx - box.width * 0.42 + (box.width * 0.84 * i) / 10, cy - box.height * 0.3 + (box.height * 0.6 * i) / 10);
  await step(1000 / 60);
}
await page.mouse.up();
await secs(0.35);
await shot('06-cut');
await secs(2.2);
await shot('07-result');
await page.click('#stop-next');
await secs(1.8);
await shot('08-march-on');
await marchTo(keys.issus + 2);
await secs(0.5);
await shot('09-issus');
await marchTo(keys.alexandria + 2);
await secs(1.0);
await shot('10-alexandria');
await marchTo(keys.gaugamela + 2);
await secs(0.4);
await shot('11-gaugamela');
await secs(2.4);
await shot('12-flood');
await marchTo(keys.persepolis + 1200);
await secs(1.0);
await shot('13-east');
await marchTo(keys.hydaspes + 2);
await secs(0.6);
await shot('14-india');
await marchToGate();
await secs(1.0);
await shot('15-refuse');
await swipe(300, 0.3);
await secs(0.25);
await shot('16-balk');
await secs(2.0);
await shot('17-refused');
let guard = 0;
while ((await state()).state === 'refuse' && guard++ < 20) await secs(0.5);
await secs(2.2);
await shot('18-return');
guard = 0;
while ((await state()).state === 'return' && guard++ < 40) await secs(0.25);
await secs(2.4);
await shot('19-death');
await secs(1.9);
await shot('20-crack');
await secs(3.0);
await shot('21-kingdoms');
await page.click('#quiz-start');
await secs(0.8);
await shot('22-quiz');
// First answer wrong on purpose, then both right.
const pick = async (i) => { await page.locator('#quiz-options .opt').nth(i).click(); await secs(0.4); };
await pick(0);
await shot('23-wrong');
await secs(2.2);
await pick(2);
await shot('24-right');
await secs(1.6);
await pick(0);
await secs(2.4);
await shot('25-end');

console.log(errors.length ? errors.join('\n') : 'no console errors');
await browser.close();
