// Ties everything together: camera, journey, words, controls and the main loop.
import * as T from 'three'
import { PI, TAU, clamp, lerp, smooth, inOut, outBack } from './kit.js'
import { buildWorld, route, u as wu, W, R } from './world.js'
import { createFx } from './fx.js'
import { tickWater, SR } from './stage.js'
import { MAP_MOOD, END_MOOD } from './common.js'
import * as west from './scenes-west.js'
import * as east from './scenes-east.js'
import { createAudio } from './audio.js'
import { TEXT, ORDER, YEARS } from './texts.js'

const $ = id => document.getElementById(id), params = new URLSearchParams(location.search)
const CAPTURE = params.has('capture'), reduced = params.has('reduced') || matchMedia('(prefers-reduced-motion: reduce)').matches
const coarse = matchMedia('(pointer: coarse)').matches, low = params.has('low') || (coarse && Math.min(screen.width, screen.height) < 900)
let lang = ['ru', 'en'].includes(params.get('lang')) ? params.get('lang') : window.PAGE_LANG, L = TEXT[lang]
const canvas = $('gl'), body = document.body
const builders = { ...west, ...east }, stopS = ORDER.map(k => route.key[k] ?? 0)
stopS[0] = 0.02

function boot() {
  let fx
  try { fx = createFx(canvas, low) } catch (e) { console.error(e); $('loading').firstElementChild.textContent = L.nogl; return }
  const { scene, camera } = fx, world = buildWorld(scene, low), audio = createAudio()

  // ================================================================ state
  let mode = 'title', at = -1, active = null, S = stopS[0], now = 0, job = 0, rush = 1, playing = null
  let noteKey = '', controls = [], dirty = false, flash = 0, storm = 0, shake = 0, crackK = 0, splitK = 0, splitGoal = 0, kingdom = null, trailFade = 1
  const stages = new Map()

  // ================================================================ camera: one spring per value, so any flight can be interrupted
  const V = ['x', 'y', 'z', 'az', 'pol', 'dist', 'sx', 'sy'], cam = {}, goal = {}, vel = {}
  let stiff = 2.6, limits = [4, 120]
  for (const k of V) cam[k] = goal[k] = vel[k] = 0
  const set = (o, w) => { Object.assign(goal, o); if (w) stiff = w }
  const jump = () => V.forEach(k => { cam[k] = goal[k]; vel[k] = 0 })
  const fit = () => Math.max(1, innerWidth > 820 || innerWidth > innerHeight ? 1.36 * innerHeight / (innerWidth - Math.min(360, innerWidth * 0.26)) : 1.2 * innerHeight / innerWidth)
  const springs = dt => {
    const w = reduced ? 14 : stiff
    for (const k of V) { // critically damped, exact step; distance moves on a log scale
      const lg = k === 'dist', c = lg ? Math.log(cam[k]) : cam[k], g = lg ? Math.log(goal[k]) : goal[k], ww = k === 'sx' || k === 'sy' ? 4 : w
      const d = c - g, e = Math.exp(-ww * dt), t = (vel[k] + ww * d) * dt, n = g + (d + t) * e
      vel[k] = (vel[k] - ww * t) * e; cam[k] = lg ? Math.exp(n) : n
    }
  }
  const spin = (dx, dy) => { for (const c of [cam, goal]) { c.az -= dx; c.pol = clamp(c.pol - dy, 0.12, 1.45) } }
  const zoom = k => { goal.dist = clamp(goal.dist * k, limits[0], limits[1]); stiff = Math.max(stiff, 5) }
  const pan = (dx, dy) => { const k = cam.dist * 0.00062 * 900 / innerHeight, c = Math.cos(cam.az), s = Math.sin(cam.az); for (const q of [cam, goal]) { q.x -= (dx * c + dy * s) * k; q.z -= (-dx * s + dy * c) * k; const r = Math.hypot(q.x, q.z); if (r > R) { q.x *= R / r; q.z *= R / r } } }

  const bulbs = [0, 1].map(() => { const l = new T.PointLight(0xffffff, 0, 5, 1.7); scene.add(l); return l })
  const lights = () => { // two real lights serve whichever lamps are in view
    const on = active ? active.lamps : world.army.visible ? [world.light] : []
    bulbs.forEach((b, i) => { const l = on[i]; b.intensity = l ? l.intensity * (active ? clamp(active.k) ** 2 : 1) : 0; if (l) { l.getWorldPosition(b.position); b.color.copy(l.color); b.distance = l.distance; b.decay = l.decay } })
  }

  // ================================================================ stages
  const tv = new T.Vector3()
  const emit = (pool, g, o) => { if (g) { tv.set(o.x, o.y, o.z); g.localToWorld(tv); pool.spawn({ ...o, x: tv.x, y: tv.y, z: tv.z }) } else pool.spawn(o) }
  const ctx = {
    meanderMat: world.meanderMat, glazeMat: world.glazeMat, low, reduced, camera,
    t: (k, ...a) => L[k](...a), note: k => { if (noteKey !== k) { noteKey = k; showNote() } }, sync: () => { dirty = true },
    puff: (g, o) => emit(fx.dust, g, o), spark: (g, o) => emit(fx.glow, g, o), sound: k => audio.play(k), ambience: (k, v) => audio.set(k, v),
    flash: v => { if (!reduced) flash = v }, storm: v => { storm = v },
  }
  const stageAt = i => {
    if (stages.has(i)) return stages.get(i)
    const s = builders[ORDER[i]](ctx), p = route.pos(stopS[i]), g = s.b.g
    let top = 0
    for (let a = 0; a < 40; a++) for (const r of [0, 1, 2, 3]) top = Math.max(top, world.heightAt(p[0] + Math.cos(a / 40 * TAU) * r, p[1] + Math.sin(a / 40 * TAU) * r))
    s.home = new T.Vector3(p[0], Math.max(1.6, top + 0.75), p[1]); s.k = 0; s.kv = 0; s.i = i
    g.position.copy(s.home); s.lamps = g.children.filter(o => o.isLamp); g.visible = false; scene.add(g)
    if (!CAPTURE) fx.renderer.compileAsync(g, camera, scene).catch(() => {})
    stages.set(i, s)
    return s
  }

  // ================================================================ journey
  const wait = (sec, id) => new Promise((res, rej) => { timers.push({ t: sec, res, rej, id }) }), timers = []
  const alive = id => { if (id !== job) throw 0 }
  const run = f => { const id = ++job; timers.splice(0).forEach(t => t.rej(0)); rush = 1; f(id).catch(e => { if (e !== 0) throw e }) }
  const armyGoal = () => { const p = route.pos(S), q = route.pos(S + 0.8); return { x: lerp(p[0], q[0], 0.5), y: world.heightAt(...p), z: lerp(p[1], q[1], 0.5) } }
  const setMode = m => { mode = m; for (const k of ['title', 'march', 'stop', 'map', 'end', 'sum']) { body.classList.toggle('is-' + k, k === m); $('panel').classList.toggle(k, k === m) } $('b-map').setAttribute('aria-pressed', m === 'map') }
  const close = () => { active = null; playing = null; storm = 0; noteKey = '' }

  const open = i => {
    const s = stageAt(i), c = s.cam
    active = s; at = i; setMode('stop'); noteKey = ''
    try { history.replaceState(null, '', '#' + ORDER[i]) } catch { /* some viewers forbid it */ }
    s.enter(); s.p0 = true
    let d = (c.az - cam.az + PI) % TAU; if (d < 0) d += TAU
    set({ x: s.home.x, y: s.home.y + c.y, z: s.home.z, az: cam.az + d - PI, pol: c.pol, dist: c.dist * fit() }, 2.5)
    limits = [2.2, 20 * fit()]
    audio.play('open'); showStop(); tip()
    const n = i + 1; if (n < ORDER.length) setTimeout(() => stageAt(n), 2600)
  }
  const go = i => run(async id => {
    audio.start(); const from = S, to = stopS[i], far = Math.abs(to - from), first = mode === 'title'
    splitGoal = 0; kingdom = null; close()
    if (far < 0.5) { if (first || mode === 'end' || mode === 'sum') { setMode('march'); showMarch(i, true); set({ ...armyGoal(), pol: 0.8, dist: 24 * fit() }, 1.9); await wait(reduced ? 0.2 : 1.5, id); alive(id) } open(i); return }
    setMode('march'); showMarch(i, false); at = i; audio.play('whoosh')
    const d = clamp(far * 0.42 + 6, 9, 27) * fit(), T0 = reduced ? 1.2 : clamp(far * 0.16 + 3.4, 4.2, 8.5)
    limits = [4, 120]
    set({ ...armyGoal(), az: cam.az - Math.sin(cam.az) * 0.7, pol: 0.86, dist: d }, 2.2)
    await wait(reduced ? 0.1 : 0.75, id)
    for (let k = 0; k < 1;) { await wait(0, id); alive(id); k = Math.min(1, k + frame * rush / T0); S = lerp(from, to, inOut(k) * 0.55 + k * 0.45); const a = armyGoal(); set({ x: a.x, y: a.y, z: a.z, dist: d * (k > 0.8 ? lerp(1, 0.7, (k - 0.8) * 5) : 1) }) }
    open(i)
  })
  const toMap = () => run(async () => {
    audio.start(); if (at < 0) at = 0; splitGoal = 0; kingdom = null; close(); setMode('map'); audio.play('whoosh')
    limits = [3.5, 110 * fit()]
    set({ x: -2, y: 0, z: 1.5, az: 0, pol: 0.72, dist: 78 * Math.min(2, fit()) }, 1.9); showMap(); tip()
  })
  const finale = () => run(async id => {
    close(); setMode('end'); S = stopS[11]; at = 11; crackK = 0; splitGoal = 0; showEnd(null); audio.play('whoosh')
    limits = [8, 130 * fit()]
    const b = world.cities.babylon
    set({ x: b.x - 4, y: 0, z: b.z, az: 0.25, pol: 0.62, dist: 40 * fit() }, 1.7)
    await wait(reduced ? 0.2 : 2, id); audio.play('crack'); cracking = true; shake = 1
    await wait(reduced ? 0.4 : 3, id); splitGoal = 1
    set({ x: -2, y: 0, z: 2, az: 0.18, pol: 0.74, dist: 88 * Math.min(2.4, fit()) }, 1.5)
    await wait(1.2, id); showKingdoms()
  })
  let cracking = false, frame = 1 / 60

  // ================================================================ words
  const el = (tag, o = {}, ...kids) => { const e = document.createElement(tag); for (const k in o) k in e && k !== 'list' ? e[k] = o[k] : e.setAttribute(k, o[k]); e.append(...kids); return e }
  const stopText = () => L.stops_[ORDER[active.i]]
  let swapT = 0, swapF = null
  const words = (title, text, after) => { // fade out, change, fade in
    const p = $('panel'); p.classList.add('swap')
    swapF = () => { $('title').textContent = title; $('text').hidden = !text; $('text').textContent = text; $('text').classList.remove('swap'); $('extra').replaceChildren(); $('controls').replaceChildren(); controls = []; after?.(); p.classList.remove('swap'); dirty = true }
    swapT = 0.17
  }
  let noteT = 0
  const showNote = () => { if (active && !swapF) { $('text').classList.add('swap'); noteT = 0.2 } }
  const nextButton = (text, f, quiet, qf) => { const n = $('next'), s = $('second'); n.textContent = text; n.onclick = f; n.hidden = !text; s.hidden = !quiet; s.textContent = quiet || ''; s.onclick = qf || null }
  const marks = i => [...$('stops').querySelectorAll('li')].forEach((li, k) => { li.classList.toggle('past', k <= i); const b = li.firstElementChild; k === i ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current') })

  const showTitle = () => words(L.h1, L.intro, () => nextButton(L.start, () => go(0), L.look, toMap))
  const showMarch = (i, short) => { words('', short ? '' : L.stops_[ORDER[i]].leg || '', () => { nextButton(short ? '' : L.faster, () => { rush = 4 }) }); marks(i) }
  const showStop = () => {
    const s = active, t = stopText(), i = s.i
    words(t.title, t.n[noteKey] || t.n.start || Object.values(t.n)[0], () => {
      if (active !== s) return
      if (noteKey) $('text').textContent = t.n[noteKey]
      buildControls(s, t.c || {})
      i < 11 ? nextButton(`${L.next}: ${L.stops_[ORDER[i + 1]].name}`, () => go(i + 1)) : nextButton(L.endGo, finale)
    }); marks(i)
  }
  const showMap = () => {
    words(L.mapTitle, coarse ? L.mapTouch : L.mapMouse, () => {
      const c = { type: 'range', key: 'army', min: 0, max: 11, step: 0.005, get: () => frac(S), set: v => { const a = Math.min(10, Math.floor(v)); S = lerp(stopS[a], stopS[a + 1], v - a); at = Math.round(v); marks(at); $('next').textContent = L.back(L.stops_[ORDER[at]].name); stiff = 3; const g = armyGoal(); set({ x: g.x, z: g.z, dist: Math.min(goal.dist, 34 * fit()) }) }, fmt: () => L.km(km()) }
      control(c, L.army)
      nextButton(L.back(L.stops_[ORDER[at]].name), () => go(at))
    }); marks(at)
  }
  const showEnd = () => { words(L.endTitle, L.endText, () => nextButton('', null)); marks(11) }
  const showKingdoms = () => {
    const box = el('div', { className: 'acts' })
    for (const k of ['macedonia', 'egypt', 'seleucid']) { const b = el('button', { type: 'button', className: 'soft', textContent: L.kingdoms[k][0], onclick: () => pickKingdom(k) }); b.dataset.k = k; box.append(b) }
    $('controls').replaceChildren(box); nextButton(L.sumBtn, showSum, L.again, () => { S = stopS[0]; go(0) })
  }
  const pickKingdom = k => { if (mode !== 'end' || splitGoal < 1) return; kingdom = k; audio.play('open'); $('text').textContent = L.kingdoms[k][1]; document.querySelectorAll('[data-k]').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === k)) }
  const showSum = () => { setMode('sum'); kingdom = null; words(L.sumTitle, '', () => { const col = (c, h, l) => el('section', { className: c }, el('h2', { textContent: h }), el('ul', {}, ...l.map(x => el('li', { textContent: x })))); $('extra').append(el('div', { className: 'balance' }, col('good', L.gain, L.gains), col('bad', L.cost, L.costs))); nextButton(L.again, () => { S = stopS[0]; go(0) }, L.look, toMap) }) }

  // ================================================================ controls
  const control = (c, label, names = {}) => {
    const box = $('controls')
    if (c.type === 'range' || c.type === 'scrub') {
      const input = el('input', { type: 'range', min: c.min ?? 0, max: c.max ?? 1, step: c.step ?? 0.001, id: 'c-' + c.key }), out = el('output'), lab = el('label', { htmlFor: input.id }, label, out)
      const row = el('div', { className: 'row' }), wrap = el('div', { className: 'ctl' }, lab, row)
      out.setAttribute('for', input.id)
      if (c.type === 'scrub') {
        const b = el('button', { type: 'button', className: 'round' }); row.append(b)
        c.play = () => { if (c.get() >= 0.999) c.set(0); playing = c; audio.play('drum'); dirty = true }
        b.onclick = () => { playing === c ? (playing = null, dirty = true) : c.play() }
        c.paint = () => { b.textContent = playing === c ? L.pause : c.get() >= 0.999 ? L.replay : c.get() > 0.001 ? L.play : names[c.go] }
      }
      row.append(input)
      input.oninput = () => { if (playing === c) playing = null; c.set(+input.value); dirty = true }
      const paint = c.paint
      c.paint = () => { paint?.(); const v = c.get(); if (document.activeElement !== input || Math.abs(input.value - v) > 0.002) input.value = v; input.style.setProperty('--v', (v - input.min) / (input.max - input.min) * 100 + '%'); const f = c.fmt?.(v) ?? ''; if (out.textContent !== f) { out.textContent = f; input.setAttribute('aria-valuetext', f || Math.round(v * 100) + '%') } input.disabled = !!c.off?.() }
      box.append(wrap)
    } else if (c.type === 'choice') {
      const fs = el('fieldset', { className: 'ctl' }, el('legend', { textContent: label })), g = el('div', { className: 'pick' })
      c.items.forEach((k, i) => g.append(el('button', { type: 'button', textContent: names[k], onclick: () => { c.set(i); dirty = true } })))
      fs.append(g); box.append(fs)
      c.paint = () => [...g.children].forEach((b, i) => b.setAttribute('aria-pressed', c.get() === i))
    } else {
      let acts = box.querySelector('.acts'); if (!acts) box.append(acts = el('div', { className: 'acts ctl' }))
      const b = el('button', { type: 'button', className: c.strong ? 'strong' : 'soft', textContent: label, onclick: () => { c.on(); dirty = true } }); acts.append(b)
      const out = c.fmt && el('output'); if (out) acts.append(out)
      c.paint = () => { b.disabled = !!c.off?.(); if (out) out.textContent = c.fmt() }
    }
    controls.push(c); dirty = true
  }
  const buildControls = (s, names) => { controls = []; s.controls.forEach(c => { delete c.paint; control(c, names[c.key], names) }) }

  // ================================================================ chrome
  const frac = s => { for (let i = 0; i < 11; i++) if (s <= stopS[i + 1]) return i + clamp((s - stopS[i]) / (stopS[i + 1] - stopS[i])); return 11 }
  const km = () => Math.round((S - stopS[0]) * 100 / 50) * 50
  const labels = []
  const chrome = () => {
    document.documentElement.lang = lang; document.title = L.doc
    $('bc').textContent = L.bc; canvas.setAttribute('aria-label', L.scene); $('stops').setAttribute('aria-label', L.stops)
    $('b-map').lastElementChild.textContent = L.map; $('b-map').setAttribute('aria-label', L.map); $('b-lang').textContent = L.lang; $('b-lang').setAttribute('aria-label', L.langLabel); $('b-lang').lang = lang === 'ru' ? 'en' : 'ru'; $('b-sound').setAttribute('aria-label', L.sound)
    $('stops').firstElementChild.replaceChildren(...ORDER.map((k, i) => { const b = el('button', { type: 'button', textContent: L.stops_[k].name, onclick: () => go(i) }); b.setAttribute('aria-label', `${L.stops_[k].name}, ${YEARS[i]} ${L.bc}`); return el('li', {}, b) }))
    $('labels').replaceChildren(); labels.length = 0
    const add = (e, x, z, o) => { $('labels').append(e); labels.push({ e, x, z, y: world.heightAt(x, z) + 0.12, w: 0, ...o }) }
    ORDER.forEach((k, i) => { const p = route.pos(stopS[i]); add(el('button', { type: 'button', textContent: L.stops_[k].name, onclick: () => go(i), tabIndex: -1 }), p[0], p[1], { pin: i, pr: 2 }) })
    for (const l of window.MAP_DATA.labels) {
      if (!['region', 'sea', 'kingdom'].includes(l.kind)) continue
      const [x, z] = W(l.at), e = el(l.kind === 'kingdom' ? 'span' : 'span', { className: l.kind, textContent: l.kind === 'kingdom' ? L.kingdoms[l.id.slice(2)][0] : l[lang] })
      add(e, x, z, { kind: l.kind, id: l.id, pr: l.kind === 'region' ? 1 : 0, mid: true })
    }
    marks(at); measure = true
  }
  let measure = true
  const refreshWords = () => { if (mode === 'title') showTitle(); else if (mode === 'stop') showStop(); else if (mode === 'map') showMap(); else if (mode === 'march') showMarch(at, false); else if (mode === 'sum') showSum(); else { showEnd(); if (splitGoal) setTimeout(showKingdoms, 260) } }
  $('b-map').onclick = () => mode === 'map' ? go(at) : toMap()
  $('b-sound').onclick = () => $('b-sound').setAttribute('aria-pressed', audio.toggle())
  $('b-lang').onclick = () => { lang = lang === 'ru' ? 'en' : 'ru'; L = TEXT[lang]; chrome(); refreshWords() }
  let tips = 0, tipT = 0
  const tip = () => { if (tips++) return; $('hint').textContent = coarse ? L.hintTouch : L.hintMouse; $('hint').classList.add('on'); tipT = 9 }
  const untip = () => { if (tipT > 0 && tipT < 8) { tipT = 0; $('hint').classList.remove('on') } }

  // ================================================================ pointer and keys
  const ray = new T.Raycaster(), ndc = new T.Vector2(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0), ptr = new Map(), hit = new T.Vector3()
  let held = false, pinch = 0, mid = null, moved = 0
  const local = e => { ndc.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(ndc, camera); if (!active) return null; plane.constant = -(active.b.g.position.y + 0.1); return ray.ray.intersectPlane(plane, hit) ? active.b.g.worldToLocal(hit.clone()) : null }
  canvas.addEventListener('pointerdown', e => {
    audio.start(); canvas.focus({ preventScroll: true }); canvas.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button }); moved = 0
    if (ptr.size > 1) { if (held) { active?.drop?.(null); held = false } pinch = 0; mid = null; return }
    const l = local(e); held = e.button === 0 && !!active?.grab?.(l, ray.ray)
    canvas.classList.add('hold')
  })
  canvas.addEventListener('pointermove', e => {
    const p = ptr.get(e.pointerId)
    if (!p) { if (active?.hover && e.pointerType === 'mouse') active.hover(local(e)); return }
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy)
    if (ptr.size === 2) {
      const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      if (pinch) zoom(pinch / d); if (mid) spin((m.x - mid.x) * 0.006, (m.y - mid.y) * 0.005); pinch = d; mid = m
    } else if (held) active?.drag(local(e), { x: dx, y: dy })
    else if (mode === 'map' && p.b === 0 && !e.shiftKey) pan(dx, dy)
    else spin(dx * 0.0062, dy * 0.005)
    if (moved > 30) untip()
  })
  const up = e => {
    if (!ptr.delete(e.pointerId)) return
    pinch = 0; mid = null; if (!ptr.size) canvas.classList.remove('hold')
    if (held) { local(e); active?.drop?.(e.type === 'pointerup' ? ray.ray.clone() : null); held = false } else if (moved < 7 && mode === 'end' && splitGoal) {
      local(e); plane.constant = 0; if (ray.ray.intersectPlane(plane, hit)) { let best = null, bd = 1e9; world.groups.forEach(g => { const p = g.userData, c = p.centre ??= centreOf(p), d = Math.hypot(c[0] + g.position.x - hit.x, c[1] + g.position.z - hit.z); if (d < bd) { bd = d; best = p } }); if (Math.hypot(hit.x, hit.z) < R + 6) pickKingdom(best.id) }
    }
  }
  const centreOf = p => { let x = 0, z = 0, n = 0; for (const [a, b] of p.poly) { const r = Math.hypot(a, b), k = r > R ? R / r : 1; x += a * k; z += b * k; n++ } return [x / n, z / n] }
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up)
  canvas.addEventListener('contextmenu', e => e.preventDefault())
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(clamp(e.deltaY * (e.deltaMode ? 30 : 1), -240, 240) * 0.0013)); untip() }, { passive: false })
  canvas.addEventListener('keydown', e => {
    const k = { ArrowLeft: () => spin(-0.12, 0), ArrowRight: () => spin(0.12, 0), ArrowUp: () => spin(0, 0.08), ArrowDown: () => spin(0, -0.08), '+': () => zoom(0.85), '=': () => zoom(0.85), '-': () => zoom(1.18) }[e.key]
    if (k) { e.preventDefault(); k() }
  })
  document.addEventListener('visibilitychange', () => audio.quiet(document.hidden))

  // ================================================================ layout
  let ratio = Math.min(devicePixelRatio || 1, low ? 1.6 : 2)
  const wide = () => innerWidth > 820 || innerHeight <= 480 && innerWidth >= 560
  const layout = () => { fx.resize(innerWidth, innerHeight, ratio); measure = true; if (active) goal.dist = active.cam.dist * fit() }
  addEventListener('resize', layout)
  const centre = () => { // keep the subject in the free part of the screen
    const p = $('panel').getBoundingClientRect()
    if (wide()) { goal.sx = Math.min(0.2, (p.right / innerWidth) * (mode === 'title' ? 0.46 : 0.47)); goal.sy = mode === 'stop' ? 0.035 : 0.01 } else { goal.sx = 0; goal.sy = clamp((innerHeight - p.top) / innerHeight / 2 - 0.03, 0.06, 0.3) }
  }

  // ================================================================ loop
  const pv = new T.Vector3(), boxes = []
  const drawLabels = () => {
    if (measure) { for (const l of labels) { l.w = l.e.offsetWidth; l.h = l.e.offsetHeight } measure = false }
    const show = mode === 'map' || mode === 'march', end = (mode === 'end' || mode === 'sum') && splitK > 0.6, d = cam.dist / fit()
    boxes.length = 0
    if (show || end) { const p = $('panel').getBoundingClientRect(); boxes.push([p.left, p.top, p.right, p.bottom]) }
    for (const l of [...labels].sort((a, b) => (b.pin === at) - (a.pin === at) || b.pr - a.pr)) {
      let on = l.kind === 'kingdom' ? end : show && (l.pin !== undefined ? mode === 'map' || Math.abs(l.pin - at) < 2 : l.kind === 'region' ? d > 12 && !(l.id === 'persia' && S > stopS[7]) : d > 9 && d < 62)
      if (on) {
        pv.set(l.x, l.y, l.z)
        if (l.kind === 'kingdom') { const g = world.groups.find(g => g.userData.id === l.id.slice(2)); pv.y += 0.8; g.localToWorld(pv) }
        pv.project(camera)
        const x = (pv.x + 1) / 2 * innerWidth, y = (1 - pv.y) / 2 * innerHeight, w = l.w || 90, h = l.h || 24, x0 = l.mid ? x - w / 2 : x - 8
        on = pv.z < 1 && x > 4 && x < innerWidth - 4 && y > 70 && y < innerHeight - 70
        if (on) {
          let b = [x0, y - h / 2, x0 + w, y + h / 2], clash = boxes.some(q => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1])
          if (l.pin !== undefined) { if (clash) { b = [x - 8, y - 8, x + 8, y + 8]; clash = boxes.some((q, i) => i === 0 && b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]); l.mini = true } else l.mini = false; if (l.mini !== l.was) { l.e.classList.toggle('mini', l.mini); l.was = l.mini } }
          if (clash) on = false; else { boxes.push(b); l.e.style.transform = `translate(${x0.toFixed(1)}px,${(y - (l.pin !== undefined ? 0 : h / 2)).toFixed(1)}px)` }
        }
      }
      if (on !== l.on) { l.on = on; l.e.classList.toggle('on', on); if (l.pin !== undefined) l.e.tabIndex = on && mode === 'map' ? 0 : -1 }
    }
  }
  let yearShown = 0, kmShown = -1, slow = 0, good = 0
  const tick = dt => {
    dt = Math.min(dt, 0.05); frame = dt; now += dt
    for (let i = timers.length - 1; i >= 0; i--) if ((timers[i].t -= dt) <= 0) timers.splice(i, 1)[0].res()
    if (swapF && (swapT -= dt) <= 0) { const f = swapF; swapF = null; f() }
    if (noteT > 0 && (noteT -= dt) <= 0 && active) { const t = stopText().n[noteKey]; if (t) $('text').textContent = t; $('text').classList.remove('swap') }
    if (tipT > 0 && (tipT -= dt) <= 0) $('hint').classList.remove('on')

    // stories
    if (playing && active) { const v = Math.min(1, playing.get() + dt / playing.dur * (playing.speed?.() ?? 1)); playing.set(v); if (v >= 1) playing = null; dirty = true }
    for (const s of stages.values()) {
      const want = s === active ? 1 : 0
      if (want || s.k > 0.002) {
        if (reduced) s.k = want; else if (want) { s.kv += ((1 - s.k) * 46 - s.kv * 8.4) * dt; s.k += s.kv * dt } else { s.k = Math.max(0, s.k - dt * 3.4); s.kv = 0 }
        const g = s.b.g, k = Math.max(0.0001, want ? s.k : smooth(0, 1, s.k)); g.visible = s.k > 0.002
        g.scale.setScalar(k); g.position.y = s.home.y - (1 - Math.min(1, k)) * 1.1; g.rotation.y = (1 - k) * -1.5
        if (want) s.update(dt, now, !!playing)
      } else s.b.g.visible = false
    }
    if (dirty) { dirty = false; controls.forEach(c => c.paint?.()) }

    // the end of the empire
    if (cracking) { crackK = Math.min(1, crackK + dt / (reduced ? 0.3 : 2.9)); if (crackK >= 1 || (mode !== 'end' && mode !== 'sum')) cracking = false }
    if (mode !== 'end' && mode !== 'sum') crackK = Math.max(0, crackK - dt * 1.6)
    world.crackMat.uniforms.uK.value = crackK * (world.crackLen + 3)
    splitK += (splitGoal - splitK) * (1 - Math.exp(-dt * (splitGoal ? 1.5 : 4))); if (splitGoal === 0 && splitK < 0.003) splitK = 0
    world.groups.forEach(g => { const p = g.userData; p.lift = (p.lift || 0) + ((kingdom === p.id ? 1 : 0) - (p.lift || 0)) * (1 - Math.exp(-dt * 5)) })
    world.split(splitK)
    const ending = mode === 'end' || mode === 'sum'
    trailFade += ((ending || splitK > 0.01 ? 0 : 1) - trailFade) * (1 - Math.exp(-dt * 4)); world.trailMat.uniforms.uFade.value = trailFade; world.trail.visible = trailFade > 0.02

    // camera
    if (!swapF) centre()
    const idle = reduced || ptr.size ? 0 : 1, sway = mode === 'title' ? dt * 0.022 : mode === 'stop' ? Math.cos(now * 0.32) * 0.014 * dt : splitGoal ? dt * 0.012 : 0
    goal.az += sway * idle; cam.az += sway * idle
    springs(dt)
    shake *= Math.exp(-dt * 0.75); const sh = reduced ? 0 : shake * cam.dist * 0.0022 * (cracking ? 1 : 0.2)
    const sp = Math.sin(cam.pol), tx = cam.x + Math.sin(now * 47) * sh, ty = cam.y + Math.sin(now * 39) * sh, tz = cam.z
    camera.position.set(tx + cam.dist * sp * Math.sin(cam.az), ty + cam.dist * Math.cos(cam.pol), tz + cam.dist * sp * Math.cos(cam.az))
    const ground = world.heightAt(camera.position.x, camera.position.z) + 0.35; if (Math.hypot(camera.position.x, camera.position.z) < R && camera.position.y < ground) camera.position.y = ground
    camera.lookAt(tx, ty, tz); camera.near = clamp(cam.dist * 0.04, 0.08, 2); camera.far = 420
    camera.setViewOffset(innerWidth, innerHeight, -cam.sx * innerWidth, cam.sy * innerHeight, innerWidth, innerHeight); camera.updateMatrixWorld()

    // map
    const d = cam.dist / fit(), open1 = active ? clamp(active.k) : 0
    wu.uTime.value = now; wu.uS.value = S - stopS[0]; wu.uDim.value += ((active ? 0.72 : 0) - wu.uDim.value) * (1 - Math.exp(-dt * 3)); tickWater(now)
    if (active) wu.uFocus.value.set(active.home.x, active.home.z, 3.4, 0)
    world.army.visible = !ending && open1 < 0.5 && mode !== 'title' || mode === 'title'
    if (world.army.visible) { world.updateArmy(S, clamp(d * 0.026 + 0.1, 0.35, 1.5) * (1 - open1 * 2 > 0 ? 1 - open1 * 2 : 0.001), dt); world.light.intensity = 5 }
    fx.setMood(active ? active.mood : ending ? END_MOOD : MAP_MOOD, 1 - Math.exp(-dt * (reduced ? 20 : 2.4)))
    fx.applyMood(pv.set(cam.x, cam.y, cam.z), active ? cam.dist / Math.sqrt(fit()) : cam.dist, active && d < 16 ? 4.8 : clamp(d * 0.6, 6, 40))
    flash *= Math.exp(-dt * 7); fx.tilt.flash.value = flash * 0.4 + storm * 0.06; if (storm > 0) fx.sun.intensity += storm * 5
    fx.tilt.mid.value = 0.5 + cam.sy; fx.tilt.band.value = active ? 0.3 : lerp(0.16, 0.34, smooth(20, 70, d)); fx.tilt.amt.value = active ? 0.85 : mode === 'march' ? 1 : 0.55

    const f = frac(S), i = Math.min(10, Math.floor(f)), y = Math.round(lerp(YEARS[i], YEARS[i + 1], f - i)); if (y !== yearShown) $('year-n').textContent = yearShown = y
    const k = km(); if (k !== kmShown || measure) { kmShown = k; $('km').textContent = k > 0 ? L.km(k) : '' }
    lights(); drawLabels(); audio.tick(dt, mode === 'march'); fx.render(dt, now)
  }

  chrome(); layout(); showTitle(); setMode('title')
  set({ x: -1, y: 0, z: 2, az: -0.3, pol: 0.98, dist: 84 * Math.min(2, fit()) }); jump()
  if (!reduced) { cam.dist = goal.dist * 2.2; cam.pol = 0.35; stiff = 1.15 }
  const warm = stageAt(0); warm.enter(); warm.update(0.016, 0, false); warm.b.g.visible = true; fx.render(0.016, 0); warm.b.g.visible = false; noteKey = '' // compile everything behind the loading screen
  const linked = ORDER.indexOf(location.hash.slice(1)); if (linked > 0) { S = stopS[linked]; go(linked) }
  const api = window.__alx = { tick, go, toMap, finale, get state() { return { mode, at, S, note: noteKey, playing: !!playing, cam: { ...cam }, splitK, drawCalls: fx.renderer.info.render.calls, ratio } }, get active() { return active }, stages, ORDER, cam, goal, jump, world, fx }
  const ready = () => { $('loading').classList.add('gone'); api.ready = true }
  if (CAPTURE) { tick(1 / 60); ready(); return }
  let last = performance.now(), n = 0
  const loop = t => {
    const ms = t - last; last = t; tick(ms / 1000)
    if (++n === 3) ready()
    // keep it smooth on slow machines: lower the resolution step by step
    if (n > 60 && ms < 200) { ms > 25 ? slow++ : good++; if (slow + good > 90) { if (slow > 45 && ratio > 0.7) { ratio = Math.max(0.7, ratio * 0.82); layout() } slow = good = 0 } }
    requestAnimationFrame(loop)
  }
  requestAnimationFrame(loop)
}

$('loading').firstElementChild.textContent = L.loading
document.documentElement.lang = lang
const begin = () => setTimeout(boot, 30)
document.fonts?.ready ? document.fonts.ready.then(begin) : begin()
