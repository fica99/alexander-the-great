// Jumps straight to the finale (capture mode) and saves frames of the plate breaking and the quiz.
// Usage: node tools/finale.mjs [width] [height] [outDir] [extraQuery]
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import { resolve, join } from 'node:path';
import { mkdirSync } from 'node:fs';
const [w = '390', h = '844', outDir = 'shots/finale', extra = ''] = process.argv.slice(2);
const W = +w, H = +h;
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const mobile = W < 700;
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: mobile, hasTouch: mobile });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(pathToFileURL(resolve('dist/index.html')).href + '?capture=1' + (extra ? '&' + extra : ''));
await page.evaluate(() => window.__cap.ready);
const secs = (s) => page.evaluate((n) => window.__cap.run(1000 / 60, n), Math.round(s * 60));
const shot = (name) => page.screenshot({ path: join(outDir, `${name}.png`) });
await secs(0.5);
await page.evaluate(() => window.__app.skip('finale'));
for (const [t, name] of [[3.0, 'a-death'], [1.15, 'b-crack1'], [0.25, 'c-crack2'], [0.3, 'd-crack3'], [0.5, 'e-split'], [3.0, 'f-kingdoms']]) { await secs(t); await shot(name); }
await page.click('#quiz-start');
await secs(0.8);
await shot('g-quiz');
console.log(errors.length ? errors.join('\n') : 'no console errors');
await browser.close();
