// The swipe that reaches the river must not leave the hint stuck on screen.
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(pathToFileURL(resolve('dist/index.html')).href + '?capture=1');
await page.evaluate(() => window.__cap.ready);
const secs = (s) => page.evaluate((n) => window.__cap.run(1000 / 60, n), Math.round(s * 60));
await secs(0.5);
await page.evaluate(() => window.__app.jumpAny(12900));
await secs(1.0);
// One long swipe that crosses into the river scene and keeps going.
await page.mouse.move(720, 700); await page.mouse.down();
for (let i = 1; i <= 100; i++) { await page.mouse.move(720, 700 - i * 6); await secs(1 / 60); }
await page.mouse.up();
const st = () => page.evaluate(() => ({ state: window.__app.state.state, hint: +getComputedStyle(document.getElementById('hint')).opacity, caption: window.__app.state.caption, s: Math.round(window.__app.state.s), target: Math.round(window.__app.state.target) }));
console.log('after arrival swipe', JSON.stringify(await st()));
await secs(1.0);
await page.mouse.move(720, 700); await page.mouse.down();
for (let i = 1; i <= 10; i++) { await page.mouse.move(720, 700 - i * 30); await secs(1 / 60); }
await page.mouse.up();
await secs(1.0);
console.log('after a real try   ', JSON.stringify(await st()));
await secs(12);
console.log('finale             ', JSON.stringify(await st()));
await browser.close();
