// Plays the built 3D lesson with real mouse, touch and keyboard input and checks every stop, layout and language.
// Usage: node tools/check-3d.mjs
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] })
const problems = []
async function open(file, opts, q = '') {
  const page = await browser.newPage(opts); page.setDefaultTimeout(15000)
  page.on('console', m => { if (['error', 'warning'].includes(m.type())) problems.push(m.text().slice(0, 400)) })
  page.on('pageerror', e => problems.push(e.stack.slice(0, 500)))
  page.on('request', r => { if (/^https?:/.test(r.url())) problems.push('network: ' + r.url()) })
  await page.goto(pathToFileURL(resolve('dist/3d', file)).href + q)
  await page.waitForFunction(() => window.__alx?.ready, null, { timeout: 60000 })
  const step = s => page.evaluate(async n => { for (let i = 0; i < n; i++) { __alx.tick(1 / 30); await 0; await 0; await 0 } }, Math.round(s * 30))
  const state = () => page.evaluate(() => __alx.state)
  const reach = async mode => { for (let k = 0; k < 40 && (await state()).mode !== mode; k++) await step(0.5); await step(3.5); assert.equal((await state()).mode, mode) }
  const bounds = async tag => { for (const b of await page.evaluate(() => {
    const out = [], R = e => e.getBoundingClientRect(), vis = e => e.checkVisibility({ visibilityProperty: true }) && R(e).width > 0
    for (const e of document.querySelectorAll('#panel button, #panel input, #panel h1, #panel p, .tools button, #stops button, .year')) { if (!vis(e)) continue; const r = R(e); if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) out.push('outside: ' + (e.id || e.textContent)); if (e.scrollWidth > e.clientWidth + 1 && e.matches('#panel button')) out.push('text cut: ' + e.textContent); if (e.matches('button,input') && !e.disabled) { const h = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); if (!e.contains(h)) out.push('covered: ' + (e.id || e.textContent) + ' by ' + (h?.id || h?.className)) } if (e.matches('button') && !e.textContent.trim() && !e.ariaLabel) out.push('no name: ' + e.id) }
    const y = R(document.querySelector('.year')), p = R(document.querySelector('#panel')), t = R(document.querySelector('.tools')); if (vis(document.querySelector('.year')) && (y.bottom > p.top && y.left < p.right || y.right > t.left && y.bottom > t.top && y.top < t.bottom)) out.push('year overlaps')
    return out
  })) problems.push(`${tag}: ${b}`) }
  const at = f => page.evaluate(f)
  return { page, step, state, reach, bounds, at }
}
const screenOf = (a, x, y, z) => a.page.evaluate(([x, y, z]) => { const s = __alx.active, v = s.home.clone().set(x, y, z); s.b.g.localToWorld(v); v.project(__alx.fx.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight] }, [x, y, z])

{ // ---- desktop, mouse and keyboard
  const a = await open('ru.html', { viewport: { width: 1440, height: 900 } }, '?capture=1'), { page } = a, note = async () => (await a.state()).note
  await a.step(3); await a.bounds('title'); await page.click('#next'); await a.reach('stop')
  // turn the horse by dragging it, then finish with the keyboard
  let [x, y] = await screenOf(a, 0, 0.5, 0); const v0 = +await page.inputValue('#c-turn')
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x - 120, y, { steps: 6 }); await page.mouse.up(); await a.step(0.2)
  assert.notEqual(+await page.inputValue('#c-turn'), v0, 'drag turns the horse')
  await page.focus('#c-turn'); for (let i = 0; i < 400 && await note() !== 'win'; i++) { const v = +await page.inputValue('#c-turn'); if (Math.abs(v - 57) > 1) await page.keyboard.press(v > 57 ? 'ArrowLeft' : 'ArrowRight'); await a.step(0.1) }
  assert.equal(await note(), 'win')
  // orbit and zoom
  const c0 = (await a.state()).cam; await page.mouse.move(1000, 760); await page.mouse.down(); await page.mouse.move(1150, 700, { steps: 5 }); await page.mouse.up(); await page.mouse.wheel(0, -400); await a.step(1); const c1 = (await a.state()).cam
  assert.ok(Math.abs(c1.az - c0.az) > 0.4 && c1.dist < c0.dist * 0.8, 'orbit and zoom')
  await page.focus('#gl'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('-'); await a.step(1); assert.ok((await a.state()).cam.dist > c1.dist)
  // Granicus: play, pause, drag time back
  await page.click('#next'); await a.step(1); assert.equal((await a.state()).mode, 'march'); await a.bounds('march'); await page.click('#next'); await a.reach('stop')
  await page.click('.round'); await a.step(7); assert.equal(await note(), 'danger'); await page.click('.round'); const p = await page.inputValue('#c-battle'); await a.step(1); assert.equal(await page.inputValue('#c-battle'), p, 'pause')
  const bar = await page.locator('#c-battle').boundingBox(); await page.mouse.click(bar.x + 30, bar.y + bar.height / 2); await a.step(0.5); assert.equal(await note(), 'start', 'time runs backwards')
  // the knot: untie fails, a miss is reported, a swipe cuts
  await page.click('#next'); await a.reach('stop'); await page.click('.soft'); await a.step(0.5); assert.equal(await note(), 'untie'); await a.step(2)
  ;[x, y] = await screenOf(a, 0, 1.02, 0.82)
  const swipe = async (dx, dy, off) => { await page.mouse.move(x - dx, y - dy + off); await page.mouse.down(); await page.mouse.move(x + dx, y + dy + off, { steps: 5 }); await page.mouse.up(); await a.step(0.3) }
  await swipe(70, 0, -105); assert.equal(await note(), 'miss'); await swipe(110, 50, 0); assert.equal(await note(), 'cut'); await a.step(2); assert.ok(await page.locator('.strong').isDisabled())
  // Issus: narrow wins, wide loses
  await page.click('#next'); await a.reach('stop'); await page.click('.strong'); await a.step(5); assert.equal(await note(), 'win')
  await page.locator('#c-width').fill('0.95'); await a.step(2); assert.equal(await note(), 'wide'); await page.click('.strong'); await a.step(5); assert.equal(await note(), 'lose')
  // Tyre to its end
  await page.click('#next'); await a.reach('stop'); await page.click('.round'); await a.step(16); assert.equal(await note(), 'fall')
  // Alexandria grows under the mouse
  await page.click('#next'); await a.reach('stop'); [x, y] = await screenOf(a, 0.5, 0.1, 0.5); await page.mouse.move(x - 200, y); await page.mouse.move(x + 100, y, { steps: 12 }); await a.step(1); assert.equal(await note(), 'grow'); await page.click('.strong'); await a.step(2); assert.equal(await note(), 'done')
  // Gaugamela and Hydaspes: both plans
  await page.click('#next'); await a.reach('stop'); for (const [i, n] of [[0, 'a2'], [1, 'b3']]) { await page.locator('.pick button').nth(i).click(); await a.step(12); assert.equal(await note(), n) }
  await page.click('#next'); await a.reach('stop'); await page.click('.round'); await a.step(11); assert.equal(await note(), 'after')
  await page.click('#next'); await a.reach('stop'); for (const [i, n] of [[0, 'a2'], [1, 'b4']]) { await page.locator('.pick button').nth(i).click(); await a.step(15); assert.equal(await note(), n) }
  await page.click('#next'); await a.reach('stop'); for (let i = 1; i < 4; i++) { await page.click('.strong'); await a.step(1); assert.equal(await note(), 's' + i) } await a.step(3); assert.equal(await note(), 's4')
  await page.click('#next'); await a.reach('stop'); await page.click('.round'); await a.step(16); assert.equal(await note(), 'end'); assert.match(await page.locator('.ctl output').innerText(), /60.*15 из 60/)
  await page.click('#next'); await a.reach('stop'); await page.click('#next'); await a.step(11); assert.ok((await a.state()).splitK > 0.97); await a.bounds('end')
  // pick a kingdom on the plate itself, then the summary
  const before = await page.innerText('#text'); await page.mouse.click(1150, 330); await a.step(1); assert.notEqual(await page.innerText('#text'), before, 'kingdom picked in 3D')
  await page.click('#next'); await a.step(1); await a.bounds('summary')
  // the map: slider, city, language
  await page.click('#b-map'); await a.step(5); assert.equal((await a.state()).splitK, 0); await a.bounds('map')
  await page.locator('#c-army').fill('6.5'); await a.step(3); assert.ok((await a.state()).S > 60); await page.click('#b-map'); await a.reach('stop'); await page.click('#b-map'); await a.step(5)
  await page.locator('#labels button.on', { hasText: 'Персеполь' }).click(); await a.reach('stop'); assert.equal((await a.state()).at, 7)
  await page.click('#b-lang'); await a.step(1); assert.equal(await page.innerText('#title'), 'The night of the fire'); assert.equal(await page.evaluate(() => document.documentElement.lang), 'en')
  // interrupting a flight must not break anything
  for (const i of [2, 9, 0, 5]) { await page.locator('#stops button').nth(i).click(); await a.step(0.7) } await a.reach('stop'); assert.equal((await a.state()).at, 5); assert.equal(await a.at(() => [...__alx.stages.values()].filter(s => s.b.g.visible).length), 1)
  await page.close(); console.log('desktop journey ok')
}
for (const [file, vp] of [['ru.html', [390, 844]], ['index.html', [360, 640]], ['ru.html', [360, 640]], ['ru.html', [820, 1180]], ['ru.html', [1024, 700]], ['index.html', [1920, 1080]], ['ru.html', [844, 390]]]) {
  const touch = vp[0] < 900, a = await open(file, { viewport: { width: vp[0], height: vp[1] }, hasTouch: touch, isMobile: touch }, '?capture=1&reduced=1&low=1')
  await a.step(1); await a.bounds(`${file} ${vp} title`)
  for (let i = 0; i < 12; i++) {
    await a.page.evaluate(i => __alx.go(i), i); await a.reach('stop')
    const longest = await a.page.evaluate(() => { const t = document.getElementById('text'), keep = t.textContent; return keep.length }); assert.ok(longest > 20)
    await a.bounds(`${file} ${vp} stop ${i}`)
    for (const n of await a.page.evaluate(() => [0.2, 0.4, 0.7, 1].filter(() => __alx.active.controls.some(c => c.type === 'scrub')))) { await a.page.evaluate(v => __alx.active.controls.find(c => c.type === 'scrub').set(v), n); await a.step(0.5); await a.bounds(`${file} ${vp} stop ${i} at ${n}`) }
  }
  await a.page.evaluate(() => __alx.finale()); await a.step(6); await a.bounds(`${file} ${vp} end`); await a.page.click('#next'); await a.step(1); await a.bounds(`${file} ${vp} sum`)
  await a.page.close(); console.log('layout ok', file, vp.join('x'))
}
await browser.close()
if (problems.length) { console.log([...new Set(problems)].join('\n')); process.exit(1) }
console.log('all checks passed')
