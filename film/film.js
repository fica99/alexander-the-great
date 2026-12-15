// The film: 72 seconds, cut to 120 beats a minute (1 beat = 0.5 s, 1 bar = 2 s).
import * as T from 'three'
import { FontLoader } from 'three/addons/loaders/FontLoader.js'
import { PI, TAU, clamp, lerp, smooth, inOut, rng } from '../src3d/kit.js'
import { buildWorld, route, u as wu } from '../src3d/world.js'
import { createFx } from '../src3d/fx.js'
import { tickWater } from '../src3d/stage.js'
import { MAP_MOOD, END_MOOD, MOOD } from '../src3d/common.js'
import * as west from '../src3d/scenes-west.js'
import * as east from '../src3d/scenes-east.js'
import { ORDER } from '../src3d/texts.js'
import { createEngine } from './engine.js'
import { drawWords } from './words.js'
import { SCENES, CH_AT, CHAPTERS, CUTS, MELT, DUR, at } from './plan.js'
import FONT from './assets/geologica-100.json'

const q = new URLSearchParams(location.search), W = +(q.get('w') || 1920), H = +(q.get('h') || 1080)
const FPS = 60
let seed = rng(77); Math.random = () => seed()

const canvas = document.getElementById('gl'); canvas.width = W; canvas.height = H
const fx = createFx(canvas, false), { scene } = fx, world = buildWorld(scene, false), eng = createEngine(fx, W, H)
fx.sun.shadow.mapSize.set(3072, 3072)
for (const p of [fx.glow, fx.dust]) p.mat.uniforms.H.value = H / (2 * Math.tan(34 * PI / 360))

// the crack glows along its whole length, like embers
world.crackMat.fragmentShader = world.crackMat.fragmentShader.replace('*1.4)', '*.045)').replace('vec3(3.,1.3,.4)', 'vec3(4.2,1.5,.35)')

// ---------------------------------------------------------------- stages
let flash = 0, now = 0
const tv = new T.Vector3()
const emit = (pool, g, o) => { if (g) { if (g.scale.x < 0.9) return; tv.set(o.x, o.y, o.z); g.localToWorld(tv); pool.spawn({ ...o, x: tv.x, y: tv.y, z: tv.z }) } else pool.spawn(o) }
const ctx = { meanderMat: world.meanderMat, glazeMat: world.glazeMat, low: false, reduced: false, camera: fx.camera, t: () => '', note() {}, sync() {}, puff: (g, o) => emit(fx.dust, g, o), spark: (g, o) => emit(fx.glow, g, g && g === ST.persepolis?.b.g ? { ...o, a: (o.a ?? 1) * 0.6, size: o.size * 0.95 } : o), sound() {}, ambience() {}, flash: v => { flash = v }, storm() {} }
const builders = { ...west, ...east }, SHIFT = { hyphasis: [2.6, 2.4], granicus: [-0.1, 1.2], gordium: [0.3, -1.1], alexandria: [-0.8, 1.2] }
const ST = {}
ORDER.forEach((k, i) => {
  const s = builders[k](ctx), p = route.pos(i ? route.key[k] ?? 0 : 0.02), o = SHIFT[k] || [0, 0]
  let top = 0; for (let a = 0; a < 40; a++) for (const r of [0, 1, 2, 3]) top = Math.max(top, world.heightAt(p[0] + o[0] + Math.cos(a / 40 * TAU) * r, p[1] + o[1] + Math.sin(a / 40 * TAU) * r))
  s.home = new T.Vector3(p[0] + o[0], Math.max(1.6, top + 0.75), p[1] + o[1])
  s.b.g.position.copy(s.home); s.lamps = s.b.g.children.filter(c => c.isLamp); scene.add(s.b.g); s.enter(); ST[k] = s
})
const bulbs = [0, 1].map(() => { const l = new T.PointLight(0xffffff, 0, 5, 1.7); scene.add(l); return l })

// ---------------------------------------------------------------- words built as monuments
const font = new FontLoader().parse(FONT)
const monument = (text, size, { depth = 0.3, color = 0xf3e5cc, glow = 0 } = {}) => {
  const g = new T.Group(), letters = [], gap = size * 0.09; let x = 0
  for (const ch of text) {
    const geo = new T.ExtrudeGeometry(font.generateShapes(ch, size), { depth: size * depth, bevelEnabled: true, bevelThickness: size * 0.022, bevelSize: size * 0.016, bevelSegments: 3, curveSegments: 10 })
    geo.computeBoundingBox(); const b = geo.boundingBox, w = b.max.x - b.min.x; geo.translate(-b.min.x, 0, -size * depth / 2)
    const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.02, emissive: color, emissiveIntensity: glow, fog: false })); m.castShadow = m.receiveShadow = true
    m.userData = { x, w }; x += w + gap; g.add(m); letters.push(m)
  }
  letters.forEach(m => { m.userData.x -= (x - gap) / 2; m.position.x = m.userData.x }); g.visible = false; scene.add(g)
  return { g, letters, size }
}
const spring = (t, w = 13, z = 0.62) => { if (t <= 0) return 0; const d = w * Math.sqrt(1 - z * z); return 1 - Math.exp(-z * w * t) * (Math.cos(d * t) + z * w / d * Math.sin(d * t)) }
const WORDS = {} // a word that stands up behind a stage and faces the camera
const word = (key, text, stage, t0, t1, { az, back = 3.3, size = 1.9, side = 0, up = 0, tilt = 0, glow = 0.34, color }) => {
  const m = monument(text, size, { glow, color }), s = ST[stage], c = [Math.sin(az), Math.cos(az)]
  m.g.position.set(s.home.x - c[0] * back + c[1] * side, s.home.y + up, s.home.z - c[1] * back - c[0] * side); m.g.rotation.order = 'YXZ'; m.g.rotation.y = az; m.g.rotation.x = -tilt
  WORDS[key] = { ...m, t0, t1, stage }
}
const poseWord = (w, t) => {
  const on = t > w.t0 && t < w.t1 + 0.5 && want(w.stage, t) > 0.5; w.g.visible = on; if (!on) return
  w.letters.forEach((l, i) => { const a = spring(t - w.t0 - i * 0.045), b = smooth(0, 0.35, t - w.t1 - i * 0.02); l.position.y = (a - 1) * w.size * 1.7 - b * w.size * 1.9; l.rotation.x = (1 - a) * 0.5; l.visible = t - w.t0 - i * 0.045 > 0 })
}

// ---------------------------------------------------------------- camera keys
const pchip = (ts, vs) => { // smooth, never overshoots
  const n = ts.length, d = [], m = new Array(n).fill(0)
  for (let i = 0; i < n - 1; i++) d[i] = (vs[i + 1] - vs[i]) / (ts[i + 1] - ts[i])
  for (let i = 1; i < n - 1; i++) if (d[i - 1] * d[i] > 0) { const h0 = ts[i] - ts[i - 1], h1 = ts[i + 1] - ts[i], a = 2 * h1 + h0, b = h1 + 2 * h0; m[i] = (a + b) / (a / d[i - 1] + b / d[i]) }
  m[0] = d[0] ?? 0; m[n - 1] = d[n - 2] ?? 0
  return t => {
    if (t <= ts[0]) return vs[0]; if (t >= ts[n - 1]) return vs[n - 1]
    let i = 0; while (t > ts[i + 1]) i++
    const h = ts[i + 1] - ts[i], s = (t - ts[i]) / h, s2 = s * s, s3 = s2 * s
    return vs[i] * (2 * s3 - 3 * s2 + 1) + h * m[i] * (s3 - 2 * s2 + s) + vs[i + 1] * (-2 * s3 + 3 * s2) + h * m[i + 1] * (s3 - s2)
  }
}
// each key: time, place (stage name or [x, y, z]), offset, azimuth, polar angle, distance, lens, roll, focus shift, aperture
const rig = keys => {
  const F = ['x', 'y', 'z', 'az', 'pol', 'dist', 'fov', 'roll', 'df', 'ap'], D = { fov: 32, roll: 0, df: 0, ap: 0 }, ts = keys.map(k => k.t)
  const rows = keys.map(k => { const h = Array.isArray(k.at) ? { x: k.at[0], y: k.at[1], z: k.at[2] } : ST[k.at].home, o = k.o || [0, 0, 0]; return { ...D, ...k, x: h.x + o[0], y: h.y + o[1], z: h.z + o[2], dist: Math.log(k.dist) } })
  const c = {}; for (const f of F) c[f] = pchip(ts, rows.map(r => r[f]))
  return t => { const v = {}; for (const f of F) v[f] = c[f](t); v.dist = Math.exp(v.dist); return v }
}

const CUT = 24.25, G = 'gordium'
const camMap = rig([
  { t: 0, at: [-1, 3.2, -9], az: -0.24, pol: 1.22, dist: 46, fov: 33, ap: 0.12 },
  { t: 3.7, at: [-1, 2.6, -8], az: 0.02, pol: 1.18, dist: 43, fov: 33, ap: 0.12 },
  { t: 4.5, at: [-10, 0, -4], az: -0.2, pol: 0.98, dist: 31, fov: 34, ap: 0.12 },
  { t: 5.95, at: [-9.5, 0, -4], az: -0.14, pol: 0.96, dist: 30, fov: 34, ap: 0.12 },
  { t: 7.6, at: [-3, 0, -2], az: -0.04, pol: 0.98, dist: 40, fov: 34, ap: 0.12 },
  { t: 9.7, at: [0, 0, 0], az: 0.06, pol: 0.98, dist: 49, fov: 34, ap: 0.12 },
  { t: 11.5, at: [0, 0, 1], az: 0.1, pol: 0.9, dist: 47, fov: 34, ap: 0.12 },
  { t: 12.2, at: [-1, 0, 3.5], az: 0.06, pol: 0.78, dist: 46, fov: 34, ap: 0.1 },
  { t: 15.1, at: [-1, 0, 3.5], az: -0.08, pol: 0.82, dist: 43, fov: 34, ap: 0.1 },
  { t: 16.0, at: 'pella', o: [0, 0.75, 0], az: -0.42, pol: 1.24, dist: 6.8, fov: 34, ap: 0.05 },
  { t: 17.4, at: 'pella', o: [0, 0.65, 0], az: -0.24, pol: 1.33, dist: 6.5, fov: 34, ap: 0.05 },
  { t: 19.6, at: 'pella', o: [0.1, 0.65, 0], az: -0.1, pol: 1.3, dist: 6.1, fov: 34, ap: 0.05 },
  { t: 20.25, at: 'granicus', o: [0, 0.5, 0], az: 0.08, pol: 1.2, dist: 6.6, fov: 34, ap: 0.05 },
  { t: 21.3, at: 'granicus', o: [0.3, 0.45, 0], az: 0.26, pol: 1.22, dist: 5.6, fov: 34, ap: 0.05 },
  { t: 22.1, at: 'granicus', o: [0.5, 0.4, 0], az: 0.34, pol: 1.22, dist: 5.2, fov: 34, ap: 0.05 },
])
const camKnot = rig([
  { t: 21.9, at: G, o: [-0.2, 0.92, 1.0], az: 0.62, pol: 1.45, dist: 2.2, fov: 30, ap: 0.026, roll: 0.04, df: -0.34 },
  { t: 24.1, at: G, o: [-0.35, 0.92, 0.86], az: 0.12, pol: 1.34, dist: 2.6, fov: 30, ap: 0.02, df: -0.3 },
  { t: 24.35, at: G, o: [-0.34, 0.92, 0.85], az: 0.08, pol: 1.33, dist: 2.4, fov: 30, ap: 0.018, roll: -0.05, df: -0.3 },
  { t: 26.1, at: G, o: [-0.38, 0.88, 0.79], az: -0.1, pol: 1.3, dist: 2.85, fov: 30, ap: 0.016, roll: -0.02, df: -0.2 },
])
const camIssus = rig([
  { t: 26, at: 'issus', o: [0, 0.75, 0], az: 2.95, pol: 1.02, dist: 8.9, fov: 34, ap: 0.05 },
  { t: 27.6, at: 'issus', o: [0, 0.8, 0], az: 2.75, pol: 1.06, dist: 8.2, fov: 34, ap: 0.05 },
  { t: 29.55, at: 'issus', o: [0.2, 0.8, 0], az: 2.55, pol: 1.14, dist: 7.4, fov: 34, ap: 0.05 },
  { t: 30.05, at: 'issus', o: [0.3, 0.5, 0], az: 1.2, pol: 1.15, dist: 6.4, fov: 38, ap: 0.05 },
])
const camMain = rig([
  { t: 29.95, at: 'tyre', o: [-0.6, 0.35, 0], az: -2.2, pol: 1.25, dist: 6, fov: 38, ap: 0.04 },
  { t: 30.4, at: 'tyre', o: [-0.5, 0.4, 0], az: -1.12, pol: 1.24, dist: 6.2, fov: 36, ap: 0.04 },
  { t: 32.0, at: 'tyre', o: [0.1, 0.5, 0], az: -0.72, pol: 1.2, dist: 6.9, fov: 34, ap: 0.05 },
  { t: 33.2, at: 'tyre', o: [0.4, 0.5, 0], az: -0.5, pol: 1.2, dist: 6.0, fov: 34, ap: 0.05 },
  { t: 33.75, at: 'tyre', o: [0.5, 0.45, 0], az: -0.42, pol: 1.2, dist: 5.6, fov: 34, ap: 0.05 },
  { t: 34.3, at: 'alexandria', o: [0, 0.5, 0], az: 0.1, pol: 1.08, dist: 7.4, fov: 34, ap: 0.05 },
  { t: 35.6, at: 'alexandria', o: [0, 0.5, 0], az: 0.36, pol: 1.12, dist: 6.5, fov: 34, ap: 0.05 },
  { t: 36.35, at: 'gaugamela', o: [0, 0.1, 0.3], az: 0.0, pol: 0.66, dist: 9.4, fov: 34, ap: 0.05 },
  { t: 37.9, at: 'gaugamela', o: [-0.1, 0.1, 0.3], az: 0.16, pol: 0.56, dist: 8.2, fov: 34, ap: 0.05 },
  { t: 38.7, at: 'gaugamela', o: [-0.1, 0.45, 0.3], az: -0.95, pol: 1.04, dist: 8.0, fov: 34, ap: 0.06 },
  { t: 39.8, at: 'gaugamela', o: [0, 0.4, 0.6], az: -0.95, pol: 1.1, dist: 6.8, fov: 34, ap: 0.06 },
  { t: 40.4, at: 'gaugamela', o: [0.35, 0.3, 0.6], az: -1.15, pol: 1.3, dist: 3.5, fov: 38, ap: 0.022, roll: 0.06 },
  { t: 41.4, at: 'gaugamela', o: [0.75, 0.3, 0.35], az: -0.55, pol: 1.33, dist: 3.2, fov: 40, ap: 0.022, roll: 0.02 },
  { t: 42.1, at: 'gaugamela', o: [0.9, 0.3, 0.2], az: -0.3, pol: 1.2, dist: 4.6, fov: 38, ap: 0.04 },
])
const camBurn = rig([
  { t: 41.9, at: 'persepolis', o: [0, 0.95, -0.5], az: 0.12, pol: 1.5, dist: 1.5, fov: 50, ap: 0.012, roll: 0.05 },
  { t: 42.8, at: 'persepolis', o: [0, 0.95, 0], az: 0.22, pol: 1.47, dist: 2.5, fov: 46, ap: 0.018, roll: 0.02 },
  { t: 43.8, at: 'persepolis', o: [-1.6, 0.85, 1.1], az: 0.5, pol: 1.4, dist: 9.2, fov: 36, ap: 0.05 },
  { t: 46.1, at: 'persepolis', o: [-1.5, 0.8, 1.3], az: 0.7, pol: 1.36, dist: 8.5, fov: 36, ap: 0.05 },
])
const camFace = rig([
  { t: 45.9, at: 'hydaspes', o: [0.85, 0.42, 0.2], az: -1.32, pol: 1.47, dist: 2.9, fov: 40, ap: 0.025, roll: -0.05 },
  { t: 46.95, at: 'hydaspes', o: [0.9, 0.42, 0.1], az: -1.05, pol: 1.45, dist: 3.4, fov: 40, ap: 0.025, roll: -0.02 },
  { t: 47.1, at: 'hydaspes', o: [0.1, 0.4, 0.8], az: -0.5, pol: 1.12, dist: 7.6, fov: 36, ap: 0.04 },
  { t: 50.1, at: 'hydaspes', o: [0.1, 0.5, 1.2], az: -0.3, pol: 1.1, dist: 6.5, fov: 36, ap: 0.04 },
])
const camBack = rig([
  { t: 49.9, at: 'hyphasis', o: [-0.2, 0.55, 0], az: -1.0, pol: 1.2, dist: 7.4, fov: 34, ap: 0.05 },
  { t: 53.1, at: 'hyphasis', o: [-0.1, 0.5, 0], az: -0.72, pol: 1.22, dist: 6.4, fov: 34, ap: 0.05 },
])
const camSand = rig([
  { t: 52.9, at: 'gedrosia', o: [0, 0.6, 0], az: 0.62, pol: 1.22, dist: 7.6, fov: 34, ap: 0.05 },
  { t: 56.1, at: 'gedrosia', o: [0, 0.5, 0], az: 0.34, pol: 1.24, dist: 6.4, fov: 34, ap: 0.05 },
])
const camNight = rig([
  { t: 55.9, at: 'babylon', o: [0, 0.6, 0], az: 0.5, pol: 1.16, dist: 7.4, fov: 34, ap: 0.05 },
  { t: 60.1, at: 'babylon', o: [0, 0.6, 0], az: 0.12, pol: 1.2, dist: 5.2, fov: 34, ap: 0.05 },
])
const camDark = rig([
  { t: 60.0, at: [-12, 0, -0.5], az: 0.33, pol: 0.81, dist: 29, fov: 34, ap: 0.17 },
  { t: 61.6, at: [-2, 0, 0], az: 0.2, pol: 0.86, dist: 72, fov: 34, ap: 0.2 },
  { t: 65.7, at: [0, 0, -2], az: 0.06, pol: 0.88, dist: 80, fov: 34, ap: 0.2 },
  { t: 66.5, at: [-24, -1, 2], az: 0.04, pol: 0.9, dist: 84, fov: 34, ap: 0.2 },
  { t: 72.5, at: [-25, -1, 2], az: -0.24, pol: 0.97, dist: 79, fov: 34, ap: 0.2 },
])

const BIG = monument('ALEXANDER', 7.2, { depth: 0.34, color: 0xf2e2c6 }); BIG.g.position.set(-0.5, 0.3, -17.5)
word('tame', 'TAME', 'pella', 16.1, 19.5, { az: -0.2, back: 4.2, size: 2.7, up: 0.0 })
word('charge', 'CHARGE', 'granicus', 20.15, 21.95, { az: 0.2, back: 4.2, size: 1.9, up: -0.1 })
word('squeeze', 'SQUEEZE', 'issus', 26.3, 29.6, { az: 2.72, back: 4.4, size: 1.5, up: 0.55 })
word('build', 'BUILD', 'tyre', 30.5, 33.6, { az: -0.66, back: 4.0, size: 2.2, side: -0.3, up: -0.15 })
word('grow', 'GROW', 'alexandria', 34.2, 35.7, { az: 0.24, back: 3.9, size: 1.9, up: -0.2 })
word('trick', 'TRICK', 'gaugamela', 38.55, 40.35, { az: -0.95, back: 4.0, size: 2.1, up: -0.3 })
word('burn', 'BURN', 'persepolis', 43.25, 46.2, { az: 0.62, back: 3.4, size: 1.95, side: -4.35, up: 0.15, glow: 0.24 })
word('cross', 'CROSS', 'hydaspes', 47.0, 50.2, { az: -0.4, back: 4.2, size: 1.75, up: 0.1, side: -0.9, glow: 0.24 })
word('lead', 'LEAD', 'hyphasis', 50.1, 53.6, { az: -0.86, back: 4.0, size: 2.0, up: -0.1 })
word('survive', 'SURVIVE', 'gedrosia', 53.15, 56.6, { az: 0.48, back: 4.2, size: 1.8, up: 0.0 })

// ---------------------------------------------------------------- what happens when
const ctl = (n, key) => ST[n].controls.find(c => c.key === key)
const horse = ctl('pella', 'turn'), river = ctl('granicus', 'battle'), field = ctl('issus', 'width'), siege = ctl('tyre', 'months'), gb = ctl('gaugamela', 'battle'), gp = ctl('gaugamela', 'plan'), night = ctl('persepolis', 'night'), hy = ctl('hydaspes', 'night'), days = ctl('gedrosia', 'days')
gb.play = hy.play = () => {}
const pB = pchip([38.15, 38.7, 39.8, 40.4, 41.2, 41.7, 42.3], [0.02, 0.1, 0.42, 0.5, 0.56, 0.7, 0.86]), pF = pchip([36.2, 36.8, 38.15], [0.02, 0.36, 0.86])
const rv = pchip([47, 47.7, 48.3, 50.2], [0.06, 0.16, 0.3, 0.6])
const curves = {
  horse: t => (205 + 212 * inOut(clamp((t - 16.75) / 0.75))) % 360, // ends at 57 degrees: straight at the sun
  charge: pchip([19.7, 20.5, 21.3, 22.1], [0.06, 0.26, 0.5, 0.68]),
  field: t => lerp(0.95, 0, inOut(clamp((t - 26.75) / 0.9))),
  siege: pchip([30.1, 30.6, 31.4, 32.1, 32.9, 33.5, 34], [0.03, 0.1, 0.29, 0.46, 0.8, 0.95, 1]),
  battle: t => t < 38.15 ? pF(t) : pB(t),
  night: pchip([41.8, 43, 44.4, 46.2], [0.2, 0.31, 0.5, 0.74]),
  river: t => t < 47.02 ? lerp(0.66, 0.78, clamp((t - 45.8) / 1.2)) : rv(t),
  days: pchip([52.9, 53.6, 55.4, 56.4], [0.06, 0.16, 0.72, 0.86]),
  route: pchip([6, 6.6, 7.6, 8.8, 9.4], [0.015, 0.05, 0.36, 0.86, 1]),
}
// far stages stay on the map in a small size while the camera flies between scenes
const M = 0.66, away = (n, s) => { const a = ST[n].home, b = ST[s.k].home; return s.k === n ? 1 : s.cut && s.k !== 'tyre' ? 0 : Math.hypot(a.x - b.x, a.z - b.z) > 8.5 ? M : 0 }
const CH = ORDER.map((_, i) => { let c = 0, j = i; while (j >= CHAPTERS[c][1]) j -= CHAPTERS[c++][1]; return CH_AT[c] + j * 0.13 })
const want = (n, t) => { // how far each stage has risen
  const i = ORDER.indexOf(n)
  if (t < 15.5) return spring(t - CH[i], 12, 0.6) * M
  if (t >= 60) return 0
  const s = t < 16 ? SCENES[0] : at(t), p = SCENES[SCENES.indexOf(s) - 1], next = SCENES[SCENES.indexOf(s) + 1], here = away(n, s)
  if (t < 16) return lerp(M, here, smooth(15.45, 15.9, t))
  let v = p && !s.cut ? lerp(away(n, p), here, smooth(s.a - 0.1, s.a + 0.2, t)) : here
  if (next && !next.cut && next.k === n) v = Math.max(v, smooth(s.b - 0.35, s.b, t))
  return v
}
let S = 0, done = new Set(), lit = false
const once = (k, f) => { if (!done.has(k)) { done.add(k); f() } }
const reset = () => { seed = rng(77); done = new Set(); now = 0; flash = 0; lit = false; for (const p of [fx.glow, fx.dust]) p.p.forEach(o => { o.life = 0 }); for (const k in ST) ST[k].enter() }
const look = new T.Vector3(), pos = new T.Vector3(), centre = new T.Vector3(), tmpc = new T.Color()

const LIGHT = { pella: [MOOD.dawn, 1.2, 1.05], granicus: [MOOD.day, 1, 0.98], gordium: [MOOD.hall, 0.8, 1.08, 3.4], issus: [MOOD.coast, 1, 1], tyre: [MOOD.sea, 1, 0.98], alexandria: [MOOD.egypt, 1, 0.95], gaugamela: [MOOD.dust, 1, 0.98], persepolis: [MOOD.fire, 1.1, 1.12], hydaspes: [MOOD.storm, 1.3, 1.35], hyphasis: [MOOD.east, 1.1, 1.1], gedrosia: [MOOD.desert, 1, 0.85], babylon: [MOOD.night, 1.2, 1.25] }
const state = t => { // which stage, which camera, which light
  const cam = t < 22 ? camMap : t < 26 ? camKnot : t < 30 ? camIssus : t < 42 ? camMain : t < 46 ? camBurn : t < 50 ? camFace : t < 53 ? camBack : t < 56 ? camSand : t < 60 ? camNight : camDark
  if (t < 15.75) return { on: null, cam, mood: MAP_MOOD, radius: 30, dome: 1.1, expo: 1.22 }
  if (t >= 60) return { on: null, cam, mood: END_MOOD, radius: 32, dome: 1, expo: 1.25 }
  const s = at(Math.max(16, t)), [mood, dome, expo, radius = 5] = LIGHT[s.k]
  return { on: s.k, cam, mood, radius, dome, expo }
}

function update(t, dt) {
  now += dt
  const s = state(t), sc = t >= 16 && t < 60 ? at(t) : null
  // moods melt into each other in flight and jump on a cut
  let jump = !lit; lit = true
  for (const k of CUTS) if (t >= k && !done.has('m' + k)) { done.add('m' + k); jump = true; for (const p of [fx.glow, fx.dust]) p.p.forEach(o => { o.life = 0 }) }
  fx.setMood(s.mood, jump ? 1 : 1 - Math.exp(-dt * 8))
  if (t > 15.4) once('e' + SCENES[0].k, () => ST.pella.enter())
  for (const q of SCENES.slice(1)) if (t >= q.a - (q.cut ? 0 : 0.36) && t < q.b) once('e' + q.k, () => ST[q.k].enter())

  // knot: two tries to untie it, then the sword
  if (t > 22.5 && t < 24) once('pull', () => ctl(G, 'untie').on())
  if (t > 23.3 && t < 24) once('pull2', () => ctl(G, 'untie').on())
  if (t >= CUT && t < 25) once('cut', () => { shot(t); fx.camera.position.copy(pos); fx.camera.lookAt(look); fx.camera.updateMatrixWorld(); ctl(G, 'cut').on() })
  const slow = t > CUT + 0.1 && t < 26 ? lerp(1, 0.22, smooth(CUT + 0.1, CUT + 0.3, t)) : t > 40.2 && t < 41.5 ? 0.45 : 1

  horse.set(curves.horse(t)); river.set(curves.charge(t)); siege.set(curves.siege(t)); night.set(curves.night(t)); hy.set(curves.river(t)); if (t > 52) days.set(curves.days(t))
  if (t < 27.75) field.set(curves.field(t)); else if (t < 30) once('issus!', () => ctl('issus', 'charge').on())
  if (t > 34.62 && t < 36) once('city', () => ctl('alexandria', 'all').on())
  for (const [i, k] of [50.55, 51.1, 51.65].entries()) if (t >= k && t < 53) once('go' + i, () => ctl('hyphasis', 'go').on())
  const plan = t > 35 && t < 38.15 ? 0 : 1; if (gp.get() !== plan) gp.set(plan)
  gb.set(curves.battle(t))

  for (const k in ST) {
    const st = ST[k], g = st.b.g, v = want(k, t), on = v > 0.004
    g.visible = on; if (!on) continue
    g.scale.setScalar(v); g.position.y = st.home.y - (1 - Math.min(1, v)) * 1.1 - (v < 0.9 ? 0.35 : 0); g.rotation.y = v < 0.56 && t < 15 ? (0.56 - v) * -3 : 0
    if (k === s.on || (t > 11.9 && t < 16.2) || v > 0.9) st.update(dt * slow * (k === 'pella' && t > 16 ? 1.5 : k === 'issus' && t > 27.75 ? 2 : 1), now, k === 'gaugamela' || k === 'granicus')
  }
  const haze = (k, n) => { if (Math.random() < dt * n) { const h = ST[k].home; fx.dust.spawn({ x: h.x + (Math.random() - 0.2) * 2.6, y: h.y + 0.1, z: h.z + 0.5 + (Math.random() - 0.5) * 1.6, vx: 0.2, vy: 0.2, size: 0.2, grow: 0.5, life: 1.3, a: 0.16, r: 0.85, gr: 0.66, b: 0.42 }) } }
  if (t > 38.6 && t < 42) haze('gaugamela', 40); if (t > 28 && t < 30) haze('issus', 30)
  if (t > 42 && t < 46 && Math.random() < dt * 60) { const h = ST.persepolis.home; fx.glow.spawn({ x: h.x + (Math.random() - 0.5) * 4.6, y: h.y + 0.6 + Math.random() * 1.8, z: h.z + (Math.random() - 0.5) * 4.6, vx: 0.25, vy: 0.5 + Math.random() * 0.8, vz: (Math.random() - 0.5) * 0.5, size: 0.022, life: 1.6, r: 5, gr: 1.7, b: 0.35 }) }

  // the map: blue Persia turns orange as the army goes
  const far = route.key.hyphasis
  S = t < 10 ? far * curves.route(t) : t < 53 ? far : route.total
  wu.uTime.value = now; wu.uS.value = S; wu.uDim.value = s.on ? (t < 17 ? smooth(15.6, 16.1, t) : 1) * 0.6 : 0
  if (s.on) wu.uFocus.value.set(ST[s.on].home.x, ST[s.on].home.z, 3.4, 0)
  tickWater(now)
  const armyOn = t >= 3.9 && t < 10.4; world.army.visible = armyOn; if (armyOn) world.updateArmy(S, lerp(0.01, 2.1, smooth(4, 4.6, t)) * (1 - smooth(9.8, 10.2, t)) + 0.001, dt)
  world.trailMat.uniforms.uFade.value = t < 60 ? 1 : 0; world.trail.visible = t < 60

  // the name stands on the map from the first frame
  BIG.g.visible = t < 5
  BIG.letters.forEach((l, i) => {
    const d = l.userData, x = BIG.g.position.x + d.x + d.w / 2, a = t + 0.62 - i * 0.075, down = smooth(3.75 + i * 0.03, 4.25 + i * 0.03, t), hit = t > 2 + i * 0.02 ? Math.exp(-(t - 2 - i * 0.02) * 2.6) : 0
    l.visible = a > 0 && down < 1; l.position.y = (spring(a, 9, 0.62) - 1) * 11 - down * 12 + hit * 0.25; l.rotation.x = (1 - spring(a, 9, 0.7)) * 0.6
    l.material.emissiveIntensity = 0.08 + smooth(0, 2, t - i * 0.1) * 0.05 + hit * 0.6; l.material.emissive.set(0xf2873a).lerp(tmpc.set(0xf3e5cc), 1 - hit)
    if (((a > 0 && a < 0.4) || (t > 2 && t < 2.2)) && Math.random() < dt * 40) fx.dust.spawn({ x: x + (Math.random() - 0.5) * 5, y: 0.4, z: BIG.g.position.z + 1.6, vy: 1.6, vz: 1, size: 1.4, grow: 2, life: 1.1, a: 0.22, r: 0.6, gr: 0.42, b: 0.27 })
  })
  for (const k in WORDS) poseWord(WORDS[k], t)

  // the empire breaks
  world.crackMat.uniforms.uK.value = 0
  world.split(t < 60 ? 0 : spring(t - 59.95, 3.1, 0.85)); world.crack.visible = false
  if (t > 60 && t < 60.35 && Math.random() < dt * 300) { const p = world.crack.children[Math.random() * 3 | 0].geometry.attributes.position, i = Math.random() * p.count | 0; fx.dust.spawn({ x: p.getX(i), y: 0.3, z: p.getZ(i), vx: (Math.random() - 0.5) * 3, vy: 2 + Math.random() * 3, vz: (Math.random() - 0.5) * 3, size: 0.8, grow: 2.4, life: 1.6, a: 0.3, r: 0.5, gr: 0.33, b: 0.2, g: 2 }) }

  const lamps = s.on ? ST[s.on].lamps : armyOn ? [world.light] : []; world.light.intensity = 9
  bulbs.forEach((b, i) => { const l = lamps[i]; b.intensity = l ? l.intensity : 0; if (l) { l.getWorldPosition(b.position); b.color.copy(l.color); b.distance = l.distance; b.decay = l.decay } })
  flash *= Math.exp(-dt * 7)
  fx.glow.update(dt * slow); fx.dust.update(dt * slow); fx.sky.material.uniforms.time.value = now
}
const hits = (list, rate) => t => { let v = 0; for (const [a, k] of list) if (t >= a) v += k * Math.exp(-(t - a) * rate); return v }
const bolt = hits([[46, 1], [46.16, 0.55], [47, 1], [47.12, 0.6], [48.6, 0.5]], 13), jolt = hits([[2, 0.4], [6, 0.6], [24.25, 0.5], [26, 0.6], [33.35, 0.5], [41.3, 0.8], [44, 0.5], [46, 0.6], [47, 0.7], [60, 1.2]], 6)

const trans = t => {
  for (const k in MELT) { const a = (t - k) / MELT[k]; if (a >= 0 && a < 1) return k == 26 ? { mode: 1, k: a ** 2.2, ang: 0.55 } : k == 42 ? { mode: 2, k: 0.18 + 0.52 * a } : { mode: 3, k: a } }
  return null
}
function shot(t, s = state(t)) { // the camera and the image at one instant
  const c = s.cam(t), sp = Math.sin(c.pol), shake = jolt(t) * c.dist * 0.004
  const hand = [Math.sin(t * 1.3) + Math.sin(t * 2.9 + 1) * 0.5, Math.sin(t * 1.7 + 2) + Math.sin(t * 3.1) * 0.5].map(v => v * c.dist * 0.0022)
  look.set(c.x + hand[0] + Math.sin(t * 91) * shake, c.y + hand[1] + Math.sin(t * 77 + 1) * shake, c.z)
  pos.set(look.x + c.dist * sp * Math.sin(c.az), look.y + c.dist * Math.cos(c.pol), look.z + c.dist * sp * Math.cos(c.az))
  const gr = Math.hypot(pos.x, pos.z) < 31 ? world.heightAt(pos.x, pos.z) + 0.25 : -9; if (pos.y < gr) pos.y = gr
  centre.set(c.x, c.y, c.z); const b = s.on === 'hydaspes' ? bolt(t) : 0
  return {
    cam: { pos, look, fov: c.fov, roll: c.roll, focus: c.dist + c.df, ap: c.ap, near: s.on === 'hydaspes' && t < 47.02 ? 1.4 : s.on ? 0.04 : 0.5 }, centre, radius: s.on ? s.radius : clamp(c.dist * 0.62, 8, 34), fogDist: s.on ? c.dist + 3 : c.dist, dome: s.dome, expo: s.expo * (1 + b * 1.6),
    flash: [b * 0.16 + flash * 0.5, b * 0.2 + flash * 0.34, b * 0.28 + flash * 0.16], ca: 0.012 + jolt(t) * 0.03, bloom: s.on === 'persepolis' ? 0.3 : 0.34,
    trans: trans(t), grab: t < 60 && Object.keys(MELT).some(k => t < k && t > k - 0.03), fade: t > 71.5 ? 1 - smooth(71.5, 71.96, t) : 1,
  }
}

// where a point of the world is on the screen, for the flat labels
const eye = new T.PerspectiveCamera(30, W / H, 0.1, 500), pv = new T.Vector3()
const project = (t, s) => { const c = shot(t, s).cam; eye.fov = c.fov; eye.position.copy(c.pos); eye.up.set(0, 1, 0); eye.lookAt(c.look); if (c.roll) eye.rotateZ(c.roll); eye.updateProjectionMatrix(); eye.updateMatrixWorld(); return (x, y, z) => { pv.set(x, y, z).project(eye); return [(pv.x + 1) / 2 * 1920, (1 - pv.y) / 2 * 1080] } }
const inkC = eng.ink.getContext('2d'), SHUTTER = 0.55
let cur = -1
const advance = to => { while (cur < to - 1e-6) { if (cur < 0) { cur = 0; update(0, 0); continue } const d = Math.min(1 / 60, to - cur); cur += d; update(cur, d) } }
function renderFrame(f, n = 32) {
  const t = f / FPS; advance(t); eng.begin()
  const every = Math.max(1, Math.ceil(n / 8)), s0 = state(t)
  for (let i = 0; i < n; i++) {
    const tt = t + i / n * SHUTTER / FPS, same = state(tt).cam === s0.cam
    if (same && i % every === 0 && tt > cur) { const d = tt - cur; cur = tt; update(tt, d) }
    eng.sample(shot(same ? tt : t, s0), i, n, f, 1 / n)
  }
  inkC.clearRect(0, 0, W, H); drawWords(inkC, t, W, H, curves, project(t, s0), ST)
  eng.finish(shot(t, s0), f)
}
window.film = {
  px: () => eng.pixels(),
  CUTS, MELT,
  DUR, FPS, W, H, renderFrame, curves, ST,
  seek(f) { const t = f / FPS, from = [...CUTS].reverse().concat(0).find(a => t >= a); if (t < cur || cur < 0) { reset(); cur = -1 } if (cur < from) { cur = from; update(cur, 0) } advance(Math.max(from, t - 1 / 60)) },
  async send(url) { const r = await fetch(url, { method: 'POST', body: eng.pixels() }); return r.ok },
}
Promise.all(['600', '700', '800'].map(w => document.fonts.load(`${w} 40px Geologica`))).then(() => { window.film.ready = true })
