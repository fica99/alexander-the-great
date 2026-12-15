// Records a preview video: steps the app frame by frame with scripted touch input and a visible finger.
// Usage: node tools/film.mjs <out.mp4> [width] [height] [dpr] [extraQuery, e.g. lang=ru]
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import { resolve, join } from 'node:path';
import { mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const [out = 'shots/preview.mp4', w = '390', h = '844', dpr = '2', extra = ''] = process.argv.slice(2);
const W = +w, H = +h, FPS = 30;
const dir = resolve('shots/frames');
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const mobile = W < 700;
const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: +dpr, isMobile: mobile, hasTouch: mobile });
const page = await context.newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(pathToFileURL(resolve('dist/index.html')).href + '?capture=1' + (extra ? '&' + extra : ''));
await page.evaluate(() => window.__cap.ready);
// A soft finger mark so viewers can see the gestures.
await page.addStyleTag({ content: `#__finger{position:fixed;left:0;top:0;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;
  background:rgba(243,229,204,.28);border:2px solid rgba(243,229,204,.75);pointer-events:none;z-index:99;opacity:0}` });
await page.evaluate(() => {
  const f = document.createElement('div');
  f.id = '__finger';
  document.body.appendChild(f);
  const at = (e) => { f.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`; };
  window.addEventListener('pointerdown', (e) => { at(e); f.style.opacity = 1; }, true);
  window.addEventListener('pointermove', at, true);
  window.addEventListener('pointerup', () => { f.style.opacity = 0; }, true);
});

let fi = 0;
const frame = async () => {
  await page.evaluate((ms) => window.__cap.run(ms, 1), 1000 / FPS);
  await page.screenshot({ path: join(dir, `f${String(fi++).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 90 });
};
const idle = async (s) => { for (let i = 0; i < Math.round(s * FPS); i++) await frame(); };
const easeOut = (t) => 1 - Math.pow(1 - t, 2);
async function drag(x0, y0, x1, y1, s) {
  const n = Math.max(2, Math.round(s * FPS));
  await page.mouse.move(x0, y0);
  await page.mouse.down();
  for (let i = 1; i <= n; i++) {
    const t = easeOut(i / n);
    await page.mouse.move(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
    await frame();
  }
  await page.mouse.up();
}
const st = () => page.evaluate(() => { const s = window.__app.state; return { state: s.state, s: s.s, keys: s.keys, caption: s.caption, now: s.now }; });
const swipe = () => drag(W * 0.55, H * 0.74, W * 0.52, H * 0.74 - 300, 0.3);
async function tap(sel) {
  const b = await page.locator(sel).boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await frame();
  await page.mouse.up();
}
const marks = [];
const mark = async (name) => { const s = await st(); marks.push(`${name} ${(fi / FPS).toFixed(1)}s`); return s; };
// A quick kid: swipes, and stops for a short look each time a new caption appears.
async function march(until) {
  let seen = (await st()).caption;
  for (let guard = 0; guard < 120; guard++) {
    const s0 = await st();
    if (!until.includes(s0.state)) return;
    await swipe();
    await idle(0.45);
    const s1 = await st();
    if (s1.caption && s1.caption !== seen) { seen = s1.caption; await idle(1.7); }
  }
}

await idle(3.0);
await mark('start');
await march(['title', 'march']);
await mark('knot');
await idle(2.4);
// Cut the knot.
const box = await page.locator('#tondo').boundingBox();
const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
await drag(cx - box.width * 0.45, cy - box.height * 0.32, cx + box.width * 0.45, cy + box.height * 0.3, 0.2);
await idle(3.2);
await tap('#stop-next');
await idle(1.0);
await mark('march on');
await march(['march']);
await mark('river');
await idle(0.8);
await swipe();
for (let guard = 0; guard < 900 && (await page.locator("#cta").isHidden()); guard++) await frame();
await mark('quiz button');
await idle(0.7);
await tap('#quiz-start');
const RIGHT = [1, 2, 0];
for (let q = 0; q < 3; q++) {
  await idle(q ? 1.3 : 1.6);
  await tap(`#quiz-options .opt:nth-child(${RIGHT[q] + 1})`);
  await idle(1.0);
}
for (let guard = 0; guard < 120 && (await st()).state !== 'end'; guard++) await frame();
await mark('end');
await idle(2.5);
console.log(marks.join(' | '));
await browser.close();

execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', String(FPS), '-i', join(dir, 'f%05d.jpg'),
  '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-preset', 'slow', '-movflags', '+faststart', resolve(out)]);
console.log(`saved ${out}: ${fi} frames, ${(fi / FPS).toFixed(1)} s`);
