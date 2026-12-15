// Checks the keyboard-only flow, tap-to-step and reduced motion in real time (no capture mode).
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const url = pathToFileURL(resolve('dist/index.html')).href;
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = [];
const watch = (page) => { page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); };
const st = (page) => page.evaluate(() => { const s = window.__app.state; return `${s.state} s=${Math.round(s.s)}`; });
const stateOf = (page) => page.evaluate(() => window.__app.state.state);
const focused = (page) => page.evaluate(() => { const a = document.activeElement; return a ? a.id || a.className || a.tagName : null; });
async function until(page, fn, ms = 30000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (await fn()) return true; await page.waitForTimeout(100); }
  return false;
}
const RIGHT = [1, 2, 0];

// 1. Keyboard only, desktop: the whole lesson and the quiz.
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage(); watch(page);
  await page.goto(url); await page.waitForTimeout(2500);
  let n = 0;
  while ((await stateOf(page)) !== 'stop' && n++ < 80) { await page.keyboard.press('Space'); await page.waitForTimeout(250); }
  console.log('keyboard: after', n, 'presses ->', await st(page));
  await page.waitForTimeout(3000);
  console.log('keyboard: focus on', await focused(page));
  await page.keyboard.press('Enter'); await page.waitForTimeout(3500);
  console.log('keyboard: knot cut, focus on', await focused(page));
  await page.keyboard.press('Enter'); await page.waitForTimeout(1200);
  console.log('keyboard: march on ->', await st(page));
  n = 0;
  while ((await stateOf(page)) === 'march' && n++ < 120) { await page.keyboard.press('Space'); await page.waitForTimeout(250); }
  console.log('keyboard: after', n, 'more presses ->', await st(page));
  await page.keyboard.press('Space');
  await until(page, async () => (await stateOf(page)) === 'finale');
  console.log('keyboard: finale, caption:', (await page.textContent('#caption-main')).slice(0, 40));
  await until(page, async () => (await focused(page)) === 'quiz-start', 15000);
  console.log('keyboard: focus on', await focused(page));
  await page.keyboard.press('Enter'); await page.waitForTimeout(900);
  for (let q = 0; q < 3; q++) {
    console.log(`keyboard: question ${q + 1}, focus on`, await focused(page), '|', await page.textContent('#quiz-q'));
    for (let i = 0; i < RIGHT[q]; i++) await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    console.log('keyboard: feedback:', await page.textContent('#quiz-feedback'));
    await page.waitForTimeout(1500);
  }
  await until(page, async () => (await focused(page)) === 'restart', 5000);
  console.log('keyboard: end ->', await st(page), '|', await page.textContent('#end-h'), '| focus on', await focused(page));
  await page.keyboard.press('Enter'); await page.waitForTimeout(2500);
  console.log('keyboard: after restart ->', await st(page));
  await ctx.close();
}
// 2. Taps on a phone.
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); watch(page);
  await page.goto(url); await page.waitForTimeout(2500);
  for (let i = 0; i < 4; i++) { await page.touchscreen.tap(200, 500); await page.waitForTimeout(700); }
  console.log('taps: after 4 taps ->', await st(page));
  await ctx.close();
}
// 3. Reduced motion: the whole run with swipes and the quiz must still work.
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const page = await ctx.newPage(); watch(page);
  await page.goto(url); await page.waitForTimeout(1500);
  const swipe = async () => {
    await page.mouse.move(210, 620); await page.mouse.down();
    for (let k = 1; k <= 6; k++) { await page.mouse.move(210, 620 - k * 45); await page.waitForTimeout(16); }
    await page.mouse.up(); await page.waitForTimeout(400);
  };
  for (let i = 0; i < 40 && (await stateOf(page)) !== 'stop'; i++) await swipe();
  await page.waitForTimeout(1200);
  const box = await page.locator('#tondo').boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(2000);
  await page.click('#stop-next'); await page.waitForTimeout(800);
  for (let i = 0; i < 80 && (await stateOf(page)) === 'march'; i++) await swipe();
  console.log('reduced: river ->', await st(page));
  await until(page, async () => !(await page.locator('#cta').isHidden()), 30000);
  console.log('reduced: finale ->', await st(page));
  await page.click('#quiz-start'); await page.waitForTimeout(600);
  for (let q = 0; q < 3; q++) {
    await page.locator('#quiz-options .opt').nth(RIGHT[q]).click();
    await page.waitForTimeout(1700);
  }
  await page.waitForTimeout(800);
  console.log('reduced: final ->', await st(page), '|', await page.textContent('#end-h'));
  await page.screenshot({ path: 'shots/reduced-end.png' });
  await ctx.close();
}
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no errors');
await browser.close();
