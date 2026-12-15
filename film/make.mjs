// Makes the film from the 3D lesson.
//   node film/make.mjs ui                       photograph the lesson's real controls -> film/assets/ui
//   node film/make.mjs still <dir> <samples> <t,t,...>   single frames for a look
//   node film/make.mjs render <out.mp4> [samples] [from] [to]   the picture, without sound (start only at 0 or at a cut from plan.js)
import { build } from 'esbuild'
import { chromium } from 'playwright-core'
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync, readdirSync, existsSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), here = join(root, 'film'), uiDir = join(here, 'assets/ui')
const [mode, ...a] = process.argv.slice(2)
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--force-color-profile=srgb'] })

if (mode === 'ui') {
  rmSync(uiDir, { recursive: true, force: true }); mkdirSync(uiDir, { recursive: true })
  const dpr = 3, page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: dpr }), meta = {}
  await page.goto(pathToFileURL(join(root, 'dist/3d/index.html')).href + '?capture=1'); await page.waitForFunction(() => window.__alx?.ready)
  const step = s => page.evaluate(async n => { for (let i = 0; i < n; i++) { __alx.tick(1 / 30); await 0; await 0 } }, Math.round(s * 30))
  const only = () => page.addStyleTag({ content: 'html,body{background:transparent!important}#gl,.scrim,.hud,#stops,#labels,#hint,#loading{visibility:hidden!important}*{transition:none!important}' })
  const snap = async (sel, name, i) => page.locator(sel).screenshot({ path: join(uiDir, `${name}-${String(i).padStart(3, '0')}.png`), omitBackground: true })
  await step(6); await only(); await snap('#next', 'start', 0); meta.start = { dpr, n: 1 }
  const stop = async i => { await page.evaluate(i => __alx.go(i), i); for (let k = 0; k < 60 && (await page.evaluate(() => __alx.state.mode)) !== 'stop'; k++) await step(0.5); await step(2) }
  // a slider, photographed at n positions
  for (const [name, i, key, n] of [['turn', 0, 'turn', 91], ['charge', 1, 'battle', 46], ['field', 3, 'width', 31], ['siege', 4, 'months', 91], ['night', 7, 'night', 46], ['days', 10, 'days', 61]]) {
    await stop(i)
    for (let k = 0; k < n; k++) { await page.evaluate(([key, v]) => { const c = __alx.active.controls.find(c => c.key === key); c.set((c.max ?? 1) * v); __alx.active.controls.forEach(c => c.paint?.()) }, [key, k / (n - 1)]); if (name === 'field') await step(k ? 0.5 : 2); await snap('#controls .ctl >> nth=0', name, k) }
    const g = await page.evaluate(() => { const b = document.querySelector('#controls .ctl').getBoundingClientRect(), r = document.querySelector('#controls input[type=range]').getBoundingClientRect(); return { k0: (r.left - b.left + 10) / b.width, k1: (r.right - b.left - 10) / b.width, ky: (r.top + r.height / 2 - b.top) / b.height } })
    meta[name] = { dpr, n, ...g }
  }
  // a choice of two plans
  for (const [name, i] of [['plan', 6], ['cross', 8]]) { await stop(i); for (const [k, v] of [[0, 1], [1, 0]]) { await page.evaluate(v => { const c = __alx.active.controls.find(c => c.key === 'plan'); c.set(v); __alx.active.controls.forEach(c => c.paint?.()) }, v); await snap('#controls fieldset', name, k) } meta[name] = { dpr, n: 2 } }
  // plain buttons
  for (const [name, i] of [['knot', 2], ['city', 5], ['go', 9]]) { await stop(i); await snap('#controls .acts', name, 0); meta[name] = { dpr, n: 1 } }
  await stop(11); await page.evaluate(() => document.querySelector('#next').click()); for (let k = 0; k < 40 && (await page.evaluate(() => document.querySelector('#next').textContent)) !== 'Summary'; k++) await step(0.5)
  await page.evaluate(() => document.querySelector('#next').click()); await step(1); await page.waitForTimeout(600); await step(1)
  for (const [k, c] of [[0, 'good'], [1, 'bad']]) { await snap(`#extra .${c}`, c, 0); meta[c] = { dpr, n: 1 } }
  writeFileSync(join(uiDir, 'meta.json'), JSON.stringify(meta, null, 1)); console.log(meta); await browser.close(); process.exit()
}

const fonts = readFileSync(join(root, 'src/style.css'), 'utf8').match(/@font-face\s*{[^}]+}/g).join('\n').replace(/url\("fonts\/([^"]+)"\)/g, (_, f) => `url("data:font/woff2;base64,${readFileSync(join(root, 'src/fonts', f)).toString('base64')}")`)
const js = (await build({ entryPoints: [join(here, 'film.js')], bundle: true, minify: false, write: false, format: 'iife', target: 'es2022', loader: { '.json': 'json' } })).outputFiles[0].text
const html = `<!doctype html><meta charset="utf-8"><style>${fonts}body{margin:0;background:#000}</style><canvas id="gl"></canvas><script>${readFileSync(join(root, 'src/map-data.js'), 'utf8')}</script><script src="/film.js"></script>`
let sink = null
const server = createServer((q, r) => {
  if (q.method === 'POST') { const b = []; q.on('data', d => b.push(d)); q.on('end', () => { const ok = sink(Buffer.concat(b)); const end = () => r.end('ok'); ok ? end() : sink.drain(end) }); return }
  if (q.url.startsWith('/film.js')) { r.setHeader('content-type', 'text/javascript'); r.end(js) } else if (q.url.startsWith('/ui/')) r.end(readFileSync(join(uiDir, q.url.slice(4)))); else { r.setHeader('content-type', 'text/html'); r.end(html) }
}).listen(0, '127.0.0.1')
await new Promise(r => server.on('listening', r))
const url = `http://127.0.0.1:${server.address().port}`, W = 1920, H = 1080
const page = await browser.newPage({ viewport: { width: 1000, height: 600 } })
page.on('console', m => { if (['error', 'warning'].includes(m.type())) console.log(`[${m.type()}]`, m.text().slice(0, 900)) }); page.on('pageerror', e => console.log('[pageerror]', e.stack.slice(0, 900)))
await page.goto(url); await page.waitForFunction(() => window.film?.ready, null, { timeout: 120000 })
if (existsSync(join(uiDir, 'meta.json'))) await page.evaluate(async m => { for (const k in m) { const s = window.SPRITES[k] = { ...m[k], frames: [] }; s.frames = await Promise.all(Array.from({ length: s.n }, (_, i) => createImageBitmap2(`/ui/${k}-${String(i).padStart(3, '0')}.png`))) } function createImageBitmap2(u) { return fetch(u).then(r => r.blob()).then(b => createImageBitmap(b)) } }, JSON.parse(readFileSync(join(uiDir, 'meta.json'), 'utf8')))
const ff = (args, size) => { const p = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', size, '-r', '60', '-i', '-', '-vf', 'vflip', ...args], { stdio: ['pipe', 'inherit', 'inherit'] }); sink = b => p.stdin.write(b); sink.drain = f => p.stdin.once('drain', f); return () => new Promise(r => { p.on('close', r); p.stdin.end() }) }

if (mode === 'still') {
  const [dir, n, list] = a; mkdirSync(dir, { recursive: true })
  for (const t of list.split(',')) {
    const end = ff(['-frames:v', '1', join(dir, `t${(+t).toFixed(2).padStart(5, '0')}.png`)], `${W}x${H}`)
    const ms = await page.evaluate(async ([t, n, url]) => { const f = Math.round(t * 60), a = performance.now(), T = Object.keys(film.MELT).map(Number).find(k => t >= k && t < k + film.MELT[k]); if (T) { film.seek(T * 60 - 1); film.renderFrame(T * 60 - 1, 4) } else film.seek(f); for (let g = T ? T * 60 : f; g < f; g++) film.renderFrame(g, 1); film.renderFrame(f, n); await film.send(url); return performance.now() - a }, [+t, +n, url])
    await end(); console.log(t, Math.round(ms) + ' ms')
  }
} else if (mode === 'render') {
  const [out, n = 32, from = 0, to = 72] = a, F0 = Math.round(from * 60), F1 = Math.round(to * 60), t0 = Date.now()
  const end = ff(['-c:v', 'libx264', '-preset', 'medium', '-crf', '12', '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-vf', 'vflip,scale=out_color_matrix=bt709', out], `${W}x${H}`)
  await page.evaluate(f => { if (f / 60 in film.MELT) { film.seek(f - 2); film.renderFrame(f - 2, 16); film.renderFrame(f - 1, 48) } else film.seek(f) }, F0) // some transitions need the picture before the cut
  for (let f = F0; f < F1; f += 20) { await page.evaluate(async ([a, b, n, url]) => { for (let f = a; f < b; f++) { film.renderFrame(f, n); await film.send(url) } }, [f, Math.min(F1, f + 20), +n, url]); if ((f - F0) % 240 === 0) console.log(`${(f / 60).toFixed(1)} s of film, ${Math.round((Date.now() - t0) / 1000)} s spent`) }
  await end(); console.log('done', Math.round((Date.now() - t0) / 1000) + ' s')
}
await browser.close(); server.close()
