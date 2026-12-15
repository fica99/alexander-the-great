// Steps the 3D lesson frame by frame and saves screenshots.
// Usage: node tools/shot-3d.mjs <outDir> <width> <height> <what,what...> [ru|en]   what = title | map | end | sum | <stop>[@p][:plan]
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { resolve, join } from 'node:path'
import { mkdirSync } from 'node:fs'
const [out = 'shots/3d', w = '1440', h = '900', list = 'title', lang = 'ru', extra = ''] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] })
const touch = +w < 700, page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: touch ? 2 : 1, hasTouch: touch, isMobile: touch })
page.on('console', m => { if (['error', 'warning'].includes(m.type())) console.log(`[${m.type()}]`, m.text().slice(0, 1500)) })
page.on('pageerror', e => console.log('[pageerror]', e.stack.slice(0, 900)))
const t0 = Date.now()
await page.goto(pathToFileURL(resolve(`dist/3d/${lang === 'ru' ? 'ru' : 'index'}.html`)).href + '?capture=1' + extra)
await page.waitForFunction(() => window.__alx?.ready, null, { timeout: 60000 })
console.log('ready', Date.now() - t0, 'ms', await page.evaluate(() => { const g = document.getElementById('gl').getContext('webgl2'), e = g.getExtension('WEBGL_debug_renderer_info'); return e && g.getParameter(e.UNMASKED_RENDERER_WEBGL) }))
const step = s => page.evaluate(async n => { for (let i = 0; i < n; i++) { __alx.tick(1 / 30); await 0; await 0; await 0 } }, Math.round(s * 30))
for (const what of list.split(',')) {
  const [, id, p, plan] = what.match(/^([a-z]+)(?:@([\d.]+))?(?::(\d))?$/)
  if (id === 'title') await step(9)
  else if (id === 'map') { await page.evaluate(() => __alx.toMap()); await step(6) }
  else if (id === 'end') { await page.evaluate(() => __alx.finale()); await step(+(p ?? 10)) }
  else if (id === 'sum') { await page.click('#next'); await step(2) }
  else if (id === 'march') { await page.evaluate(i => __alx.go(i), +plan); await step(+(p ?? 3)) }
  else {
    const i = await page.evaluate(id => __alx.ORDER.indexOf(id), id)
    if (await page.evaluate(i => __alx.state.mode !== 'stop' || __alx.state.at !== i, i)) { await page.evaluate(i => __alx.go(i), i); for (let k = 0; k < 40 && (await page.evaluate(() => __alx.state.mode)) !== 'stop'; k++) await step(0.5); await step(4) }
    if (plan !== undefined) await page.evaluate(v => __alx.active.controls.find(c => c.type === 'choice').set(v), +plan)
    if (p !== undefined) { // play up to p so that walking and particles look right
      await page.evaluate(v => { const c = __alx.active.controls.find(c => c.type === 'scrub'); window.__c = c; if (c && c.get() > v) c.set(0) }, +p)
      if (await page.evaluate(() => !!window.__c)) { for (let k = 0; k < 200 && await page.evaluate(v => __c.get() < v, +p); k++) await page.evaluate(async v => { for (let i = 0; i < 6; i++) { __c.set(Math.min(v, __c.get() + 1 / 30 / __c.dur)); __alx.tick(1 / 30); await 0 } }, +p); await step(0.3) } else { await page.evaluate(() => __alx.active.solve?.()); await step(+p) }
    }
  }
  await page.waitForTimeout(450); await step(0.1)
  await page.screenshot({ path: join(out, what.replace(/[@:]/g, '-') + '.png') })
  console.log(what, JSON.stringify(await page.evaluate(() => { const s = __alx.state; return [s.mode, s.at, +s.S.toFixed(1), s.note, s.drawCalls] })))
}
await browser.close()
