// Shared helpers and light moods for the stories.
import * as T from 'three'
import { C, lerp, Troop, stride } from './kit.js'
import { makeStage, rough } from './stage.js'

export const E = Math.PI / 2 // yaw that faces +x
export const tmp = new T.Color()
export const tint = (c, hex, k) => c.lerp(tmp.set(hex), k)
export const earth = (a, b, g = 1.3) => (x, z, y, c) => { c.set(a); tint(c, b, rough(x * g + 3, z * g)) }
export const ring = (n, r, a0, a1, f) => Array.from({ length: n }, (_, i) => { const a = lerp(a0, a1, n > 1 ? i / (n - 1) : 0.5); return f(Math.cos(a) * r, Math.sin(a) * r, a, i) })
export const follow = (u, x, z, dt, speed) => {
  const dx = x - u.x, dz = z - u.z, d = Math.hypot(dx, dz), s = Math.min(d, speed * dt)
  if (d > 1e-4) { u.x += dx / d * s; u.z += dz / d * s }
  return d
}
export const mesh = (geo, o = {}) => { const m = new T.Mesh(geo, new T.MeshStandardMaterial({ roughness: 0.6, ...o })); m.castShadow = m.receiveShadow = true; return m }

export const MOOD = {
  dawn: { top: 0x24354f, mid: 0xd98d56, bot: 0x3a2116, sun: 0xffc98f, glow: 0xffa050, k: 5.2, env: 0.34, az: 1.0, el: 0.42 },
  day: { top: 0x3d6a90, mid: 0xd3b48c, bot: 0x4a2f1d, sun: 0xffe9cb, glow: 0x7a5a30, k: 3.9, env: 0.6, az: 0.7, el: 0.85 },
  coast: { top: 0x3d6a90, mid: 0xc9b598, bot: 0x4a2f1d, sun: 0xffe9cb, glow: 0x7a5a30, k: 3.5, env: 0.55, az: 2.1, el: 0.8 },
  hall: { top: 0x0c0908, mid: 0x3b2415, bot: 0x0b0807, sun: 0xffc387, glow: 0x53290e, k: 4.4, env: 0.55, az: 0.8, el: 0.8 },
  sea: { top: 0x1f5573, mid: 0x9cc0bd, bot: 0x17323a, sun: 0xfff0d8, glow: 0x6b5a35, k: 2.7, env: 0.5, az: 0.6, el: 0.8 },
  egypt: { top: 0x2c7f97, mid: 0xf0cf98, bot: 0x7a5330, sun: 0xffedc9, glow: 0xb08040, k: 2.6, env: 0.46, az: -0.75, el: 0.68 },
  dust: { top: 0x6d6a63, mid: 0xdcb076, bot: 0x59391f, sun: 0xffdca6, glow: 0x8a5a28, k: 3.9, env: 0.55, az: 0.9, el: 0.65 },
  fire: { top: 0x070713, mid: 0x4b1c12, bot: 0x0b0605, sun: 0x8ea2e8, glow: 0x3a1206, k: 1.5, env: 0.28, az: -0.8, el: 0.75, stars: 0.9 },
  storm: { top: 0x080d18, mid: 0x26384a, bot: 0x080b10, sun: 0xa9c4ee, glow: 0x101c2a, k: 2.0, env: 0.42, az: 0.6, el: 0.9, exp: 1.15 },
  east: { top: 0x24384c, mid: 0x93877a, bot: 0x241d18, sun: 0xffd2a4, glow: 0xb06a30, k: 3.2, env: 0.5, az: -1.5, el: 0.42 },
  desert: { top: 0x9a7a56, mid: 0xffdfa8, bot: 0xa8703a, sun: 0xfff1d0, glow: 0xffc070, k: 3.2, env: 0.5, az: -0.5, el: 0.75, fog: 0.8 },
  night: { top: 0x04060f, mid: 0x1a2148, bot: 0x05060c, sun: 0x9fb2ff, glow: 0x131a3a, k: 1.5, env: 0.34, az: 0.7, el: 0.8, stars: 1, exp: 1.1 },
}
export const MAP_MOOD = { top: 0x0a0807, mid: 0x2a1a12, bot: 0x090706, sun: 0xffdcb4, glow: 0x3a1d0a, k: 4.1, env: 0.5, az: 0.75, el: 0.72, stars: 0.25 }
export const END_MOOD = { top: 0x05060c, mid: 0x1c1a2c, bot: 0x060508, sun: 0xffd0a0, glow: 0x351c10, k: 3.6, env: 0.45, az: 0.4, el: 0.62, stars: 0.9 }

// a pedestal plus the troops that live on it
export const base = (ctx, o) => {
  const st = makeStage({ ...o, meanderMat: ctx.meanderMat, glazeMat: ctx.glazeMat })
  return { st, g: st.group, at: st.at, troops: [], troop(k, n) { const t = new Troop(st.group, k, n); this.troops.push(t); return t } }
}
export const settle = (b, dt, k) => b.troops.forEach(t => { t.units.forEach(u => { if (!u.free) u.y = b.at(u.x, u.z); stride(u, dt, k) }); t.sync() })
export const dustAt = (x, y, z, o) => ({ x, y, z, vy: 0.22, size: 0.16, grow: 0.35, life: 1, a: 0.3, r: 0.62, gr: 0.44, b: 0.27, ...o })
export { C }
