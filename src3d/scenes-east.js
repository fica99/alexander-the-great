// Stories 7-12: from Gaugamela to Babylon.
import * as T from 'three'
import { TAU, PI, clamp, lerp, smooth, outBack, rng, stride, place, setAt, Lamp } from './kit.js'
import { rough, noise } from './stage.js'
import { C, E, MOOD, base, settle, tint, earth, ring, follow, dustAt } from './common.js'

const curve = pts => new T.CatmullRomCurve3(pts.map(([x, z]) => new T.Vector3(x, 0, z)))
const v = new T.Vector3()

// ================================================================ 7. Gaugamela
export function gaugamela(ctx) {
  const b = base(ctx, { height: (x, z) => (rough(x * 1.4, z * 1.4) - 0.5) * 0.07, color: earth(0x9b7442, 0xc79a5c) })
  const R = rng(3), mac = b.troop('hoplite', 30), rid = b.troop('rider', 12), king = b.troop('king', 1).add(-1.05, 1.0, { yaw: E }), per = b.troop('persian', 69), wing = b.troop('persianRider', 12), dar = b.troop('chariot', 1).add(1.55, 0, { yaw: -E, s: 1.1 })
  for (let i = 0; i < 30; i++) mac.add(-1.0 - (i / 10 | 0) * 0.22, ((i % 10) - 6) * 0.185, { yaw: E, d: R(), aux: i < 10 ? 1 : i < 20 ? 0.75 : 0.3 })
  for (let i = 0; i < 12; i++) { const r = i < 2 ? 1 : i < 5 ? 2 : i < 9 ? 3 : 4, n = [2, 3, 4, 3][r - 1], o = i - [0, 2, 5, 9][r - 1] - (n - 1) / 2; rid.add(-1.1 - r * 0.34, 1.0 + o * 0.27, { yaw: E, d: R(), r, o }) }
  for (let i = 0; i < 69; i++) per.add(0.35 + (i / 23 | 0) * 0.23, ((i % 23) - 11) * 0.185, { yaw: -E, d: R() })
  for (let i = 0; i < 12; i++) wing.add(0.4 + (i / 4 | 0) * 0.42, (i % 2 ? 1 : -1) * (2.25 + (i % 4 > 1 ? 0.24 : 0)), { yaw: -E, d: R() })
  const gap = new T.Mesh(new T.PlaneGeometry(1.5, 0.62).rotateX(-PI / 2), new T.ShaderMaterial({ uniforms: { a: { value: 0 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform float a;void main(){float s=(1.-pow(abs(v.x),4.))*(1.-pow(abs(v.y),3.));gl_FragColor=vec4(vec3(2.4,.62,.08)*s*a,1.);}' }))
  gap.position.set(0.6, 0.06, 0.6); b.g.add(gap)
  const path = curve([[-1.05, 1.0], [-1.0, 1.7], [-0.75, 2.0], [-0.35, 1.45], [0.25, 0.66], [0.9, 0.42], [1.5, 0.1], [2.3, 0]])
  let p = 0, plan = 1
  const edge = u => smooth(2.72, 2.95, Math.hypot(u.x, u.z))
  const real = () => { // stretch the enemy line, then strike the gap
    const st = smooth(0.06, 0.36, p), run = smooth(0.04, 0.34, p) * 0.36 + smooth(0.4, 0.82, p) * 0.64, back = smooth(0.66, 0.74, p)
    const ride = (u, lag, off) => { const q = clamp(run - lag); path.getPoint(q, v); const a = path.getTangent(clamp(q, 0.002, 0.998)); u.x = v.x - a.z * off; u.z = v.z + a.x * off; u.yaw = Math.atan2(a.x, a.z); u.fall = 0; u.s = 1 - edge(u) }
    ride(king, 0, 0); king.aux = smooth(0.36, 0.46, p) * 0.95
    rid.units.forEach(u => { const q = smooth(0, 0.1, p); ride(u, u.r * 0.07 * q, u.o * 0.2); u.x = lerp(u.x0, u.x, q); u.z = lerp(u.z0, u.z, q); u.aux = king.aux })
    per.units.forEach(u => {
      const right = u.z0 > 0.28, hit = u.d < 0.42
      u.z = u.z0 + (right ? st * 0.72 : 0); u.x = u.x0 + (hit ? 0 : smooth(0.68 + u.d * 0.1, 1, p) * 2.2)
      u.fall = hit ? smooth(0.6 + u.d * 0.5, 0.7 + u.d * 0.5, p) : 0; u.yaw = -E + (right ? st * (1 - st) * 3.6 : 0) + (hit ? 0 : PI * back); u.s = 1 - Math.max(hit ? 0 : smooth(0.86, 1, p), edge(u)); u.aux = 0.4
    })
    wing.units.forEach(u => { u.z = u.z0 + (u.z0 > 0 ? st * 0.35 : 0); u.x = u.x0 - smooth(0.1, 0.5, p) * 0.5 + smooth(0.7, 1, p) * 2; u.yaw = -E + PI * back; u.fall = 0; u.s = 1 - Math.max(smooth(0.85, 1, p), edge(u)) })
    mac.units.forEach(u => { u.x = u.x0 + smooth(0.45, 0.95, p) * 1.15; u.z = u.z0; u.fall = 0 })
    const f = smooth(0.62, 0.97, p)
    dar.yaw = -E + PI * smooth(0.58, 0.68, p); dar.x = lerp(1.55, 2.95, f); dar.z = -f * 0.5; dar.s = 1.1 * (1 - smooth(0.9, 1, p))
    gap.material.uniforms.a.value = smooth(0.2, 0.34, p) * smooth(0.66, 0.5, p)
    ctx.note(p < 0.03 ? 'b0' : p < 0.36 ? 'b1' : p < 0.62 ? 'b2' : 'b3')
  }
  const whatIf = () => { // a straight attack: the longer line closes around
    const go = smooth(0.03, 0.35, p), wrap = smooth(0.22, 0.62, p), cx = -0.25
    gap.material.uniforms.a.value = 0
    mac.units.forEach(u => { u.x = u.x0 + go * 0.95; u.z = u.z0; u.fall = smooth(0.45 + u.d * 0.45, 0.55 + u.d * 0.45, p) })
    king.x = -1.05 + go * 0.85; king.z = lerp(1, 0.75, go); king.yaw = E - smooth(0.6, 0.75, p) * 2; king.aux = 0.8 * go; king.s = 1
    rid.units.forEach(u => { u.x = u.x0 + go * 0.95; u.z = lerp(u.z0, u.z0 * 0.8, go); u.yaw = E; u.aux = 0.8 * go; u.s = 1; u.fall = smooth(0.4 + u.d * 0.4, 0.5 + u.d * 0.4, p) })
    for (const u of [...per.units, ...wing.units]) {
      const o = smooth(0.95, 2.3, Math.abs(u.z0)), k = o > 0 ? wrap : 0, th = lerp(0.9, 2.95, o) * Math.sign(u.z0), rr = 1.25 + (u.x0 - 0.35) * 0.6
      u.x = lerp(u.x0 - go * 0.1, cx + Math.cos(th) * rr, k); u.z = lerp(u.z0, Math.sin(th) * rr * 1.15, k); u.yaw = k > 0.02 ? Math.atan2(cx - u.x, -u.z) : -E; u.fall = 0; u.s = 1; u.aux = 0.9 * go
    }
    dar.x = 1.55; dar.z = 0; dar.yaw = -E; dar.s = 1.1
    ctx.note(p < 0.03 ? 'a0' : p < 0.4 ? 'a1' : 'a2')
  }
  const scrub = { type: 'scrub', key: 'battle', go: 'start', dur: 11, get: () => p, set: x => { p = x } }
  return {
    mood: MOOD.dust, cam: { az: -0.75, pol: 0.82, dist: 9, y: 0.1 }, b,
    enter() { p = 0; plan = 1 },
    controls: [{ type: 'choice', key: 'plan', items: ['planA', 'planB'], get: () => plan, set: x => { plan = x; p = 0; scrub.play() } }, scrub],
    update(dt, t, playing) {
      plan ? real() : whatIf(); settle(b, dt)
      if (playing && Math.random() < dt * 34) { const all = [...rid.units, king, ...wing.units], u = all[Math.random() * all.length | 0]; if (u.walk > 0.25 && u.s > 0.9) ctx.puff(b.g, dustAt(u.x, 0.06, u.z, { size: 0.2, grow: 0.5, life: 1.6, a: 0.26, r: 0.8, gr: 0.6, b: 0.38 })) }
    },
  }
}

// ================================================================ 8. Persepolis
export function persepolis(ctx) {
  const b = base(ctx, { color: earth(0x7a5a3c, 0xa98157) }), R = rng(12), TOP = 0.22
  place(b.g, 'block', [[0, 0, -0.35, 0, [3.75, 0.11, 3.55], 0xb59469], [0, 0.11, -0.35, 0, [3.5, 0.11, 3.3], 0xcfae80], ...Array.from({ length: 5 }, (_, i) => [0, 0, 1.75 - i * 0.07, 0, [1.4, 0.04 + i * 0.04, 0.3], 0xb59469])])
  const cols = [], tiles = []
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) cols.push({ x: (i - 2.5) * 0.52, z: -0.35 + (j - 2.5) * 0.52, d: R(), a: R() * TAU, keep: R() < 0.3 })
  for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) tiles.push({ x: (i - 3) * 0.46, z: -0.35 + (j - 3) * 0.46, d: R(), a: (R() - 0.5) * 2, v: (R() - 0.5) * 2, c: new T.Color((i + j) % 2 ? 0x8a3f1c : 0x6d3218) })
  const white = n => Array.from({ length: n }, () => [0, 0, 0, 0, 0.001, 0xffffff])
  const columns = place(b.g, 'column', white(36)), stumps = place(b.g, 'column', white(36)), roof = place(b.g, 'block', white(49)), trim = place(b.g, 'block', tiles.map(() => [0, 0, 0, 0, 1, C.lapis]))
  place(b.g, 'block', [-1, 1].flatMap(s => [[s * 0.62, TOP, 1.18, 0, [0.28, 1.0, 0.24], C.lapis], [s * 0.62, TOP + 1.0, 1.18, 0, [0.34, 0.09, 0.3], C.bronze], [s * 0.62, TOP + 0.32, 1.31, 0, [0.16, 0.36, 0.03], C.bronze]]))
  const men = b.troop('hoplite', 12); ring(12, 2.45, PI * 0.18, PI * 0.82, (x, z) => men.add(x, z, { yaw: Math.atan2(-x, -0.4 - z) }))
  b.troop('noble', 1).add(0, 2.15, { yaw: PI, s: 1.1 })
  const lamp = new Lamp(0xff7a2a, 0, 9, 1.6); lamp.position.set(0, 1.4, -0.2); b.g.add(lamp)
  const ash = new T.Color(0x0d0a09), soot = new T.Color(0x3a302b), cc = new T.Color()
  let p = 0
  return {
    mood: MOOD.fire, cam: { az: 0.55, pol: 1.12, dist: 8.6, y: 0.65 }, b,
    enter() { p = 0 },
    controls: [{ type: 'scrub', key: 'night', go: 'torch', dur: 10, get: () => p, set: x => { p = x } }],
    update(dt, t) {
      const burn = smooth(0.06, 0.3, p) * smooth(0.95, 0.72, p)
      tiles.forEach((q, i) => {
        const f = clamp((p - 0.36 - q.d * 0.34) / 0.1), y = Math.max(TOP, TOP + 1.48 - f * f * 1.48), gone = smooth(0.82, 0.98, p) * (q.d > 0.25 ? 1 : 0.5), w = 0.47 * (1 - gone * 0.5)
        setAt(roof, i, q.x, y + 0.005, q.z, q.a * f, [w, 0.1 * (1 - gone * 0.7), w], q.v * 0.5 * f * (1 - f * 0.7), q.v * 0.3 * f); setAt(trim, i, q.x, y - 0.055, q.z, q.a * f, f > 0.6 ? 0.001 : [0.471, 0.05, 0.471])
        roof.setColorAt(i, cc.copy(q.c).lerp(ash, smooth(0.15 + q.d * 0.2, 0.4 + q.d * 0.3, p)))
        if (burn > 0.05 && Math.random() < dt * burn * 15) {
          const s = { x: q.x + (Math.random() - 0.5) * 0.4, y: y + 0.08, z: q.z + (Math.random() - 0.5) * 0.4 }
          ctx.spark(b.g, { ...s, vy: 0.85 + Math.random() * 0.6, vx: 0.1, size: 0.46, grow: -0.42, life: 0.8, r: 1.5, gr: 0.36, b: 0.05, a: 0.55 })
          if (Math.random() < 0.15) ctx.puff(b.g, { ...s, y: s.y + 0.4, vy: 0.7, vx: 0.2, size: 0.4, grow: 0.5, life: 2.2, a: 0.3, r: 0.05, gr: 0.035, b: 0.035 })
          if (Math.random() < 0.16) ctx.spark(b.g, { ...s, vy: 1.6 + Math.random(), vx: (Math.random() - 0.3) * 0.9, vz: (Math.random() - 0.5) * 0.9, size: 0.03, life: 1.8, r: 3, gr: 1.2, b: 0.3 })
        }
      })
      cols.forEach((c, i) => { // columns tip over and leave a stump
        const f = c.keep ? 0 : clamp((p - 0.46 - c.d * 0.32) / 0.13), e = f * f * 1.5, cx = Math.cos(c.a), cz = Math.sin(c.a)
        setAt(columns, i, c.x + cx * 0.1 * f, TOP + (f ? 0.22 * (1 - f) + 0.07 * f : 0), c.z + cz * 0.1 * f, 0, f ? [0.98, 0.78, 0.98] : 1, cz * e, -cx * e)
        setAt(stumps, i, c.x, TOP, c.z, 0, f ? [1, 0.16 + c.d * 0.14, 1] : 0.001)
        cc.set(0xffffff).lerp(soot, smooth(0.2, 0.7, p) * 0.62); columns.setColorAt(i, cc); stumps.setColorAt(i, cc)
      })
      roof.instanceColor.needsUpdate = columns.instanceColor.needsUpdate = stumps.instanceColor.needsUpdate = true
      lamp.intensity = burn * (24 + Math.sin(t * 17) * 4 + Math.sin(t * 31) * 3)
      ctx.ambience('fire', burn); ctx.note(p < 0.06 ? 'start' : p < 0.75 ? 'burn' : 'after')
      settle(b, dt)
    },
  }
}

// ================================================================ 9. Hydaspes
export function hydaspes(ctx) {
  const b = base(ctx, {
    height: (x, z) => lerp(-0.2, 0.1, smooth(0.5, 0.78, Math.abs(x - Math.sin(z * 1.1) * 0.12))) + (rough(x * 2, z * 2) - 0.5) * 0.06,
    color: (x, z, y, c) => { c.set(0x4f5a35); tint(c, 0x76653e, rough(x * 1.6, z * 1.6)); tint(c, 0x2c241c, smooth(0.02, -0.1, y)) },
    water: { y: -0.01, color: 0x1b3443, flow: [0, -1.1] },
  })
  place(b.g, 'tent', [[-1.9, 0.1, 0.9, 1.4, 0.9], [-2.3, 0.1, 0.3, 1.5, 0.9], [-1.95, 0.1, -0.15, 1.7, 0.9], [-2.4, 0.1, 1.2, 1, 0.8]])
  place(b.g, 'palm', [[2.5, 0.1, 1.2, 0, 1.5], [2.65, 0.1, -0.6, 2, 1.3], [1.9, 0.1, 2.1, 1, 1.4], [-1.9, 0.1, 2.15, 3, 1.3], [-2.65, 0.1, -0.7, 4, 1.2]])
  const fires = [[-1.45, 0.45], [-1.45, 1.25], [-1.5, -0.35]]
  place(b.g, 'fire', fires.map(([x, z]) => [x, b.at(x, z), z, 0, 0.8]))
  const lights = fires.slice(0, 2).map(([x, z]) => { const l = new Lamp(0xff8a35, 3, 3, 1.6); l.position.set(x, 0.45, z); b.g.add(l); return l })
  const R = rng(8), ele = b.troop('elephant', 6), por = b.troop('persian', 24), mac = b.troop('hoplite', 24), rid = b.troop('rider', 7), king = b.troop('king', 1).add(-1.0, 0.2, { yaw: E, d: 1 }), decoy = b.troop('hoplite', 7)
  for (let i = 0; i < 6; i++) ele.add(1.25, (i - 2.5) * 0.66, { yaw: -E, s: 0.92 })
  for (let i = 0; i < 24; i++) por.add(1.85 + (i / 12 | 0) * 0.26, ((i % 12) - 5.5) * 0.32, { yaw: -E, d: R() })
  for (let i = 0; i < 24; i++) mac.add(-0.95 - (i % 3) * 0.2, ((i / 3 | 0) - 3.5) * 0.27 + 0.35, { yaw: E, d: R(), n: i / 24 })
  for (let i = 0; i < 7; i++) rid.add(-1.1 - (i % 2) * 0.3, -0.9 + i * 0.3, { yaw: E, d: R(), n: i / 7 })
  for (let i = 0; i < 7; i++) decoy.add(-1.6 - R() * 0.5, -0.3 + i * 0.28, { yaw: E + (R() - 0.5) * 2 })
  const troops = [king, ...rid.units, ...mac.units], boats = place(b.g, 'boat', Array.from({ length: 6 }, () => [0, 0, 0, 0, 0.001]))
  const path = curve([[-0.95, 0.1], [-1.15, 1.1], [-1.0, 2.0], [-0.4, 2.25], [0.45, 2.25], [1.05, 2.1], [1.35, 1.85]])
  const n = ctx.low ? 260 : 620, drops = Array.from({ length: n }, () => [(Math.random() - 0.5) * 8, Math.random() * 5, (Math.random() - 0.5) * 8, 5 + Math.random() * 3])
  const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 6), 3))
  const rain = new T.LineSegments(rg, new T.LineBasicMaterial({ color: 0x9fc0e0, transparent: true, opacity: 0.32, depthWrite: false })); rain.frustumCulled = false; b.g.add(rain)
  let p = 0, plan = 1, bolt = 0, next = 3
  const around = t => { // leave the fires burning, cross upstream, come back along the other bank
    const walk = clamp((p - 0.03) / 0.6) * 1.42, c = smooth(0.64, 0.84, p), turn = smooth(0.6, 0.7, p), kneel = smooth(0.86, 0.95, p)
    const line = (u, lag, off, fx, fz, fy) => {
      const q = clamp(walk - lag), k = smooth(0, 0.12, q); path.getPoint(q, v); const a = path.getTangent(clamp(q, 0.002, 0.998))
      u.x = lerp(u.x0, v.x - a.z * off, k); u.z = lerp(u.z0, v.z + a.x * off, k); u.yaw = k > 0.02 ? Math.atan2(a.x, a.z) : E
      u.wet = Math.abs(u.x) < 0.62 && u.z > 1.6 && c < 0.1
      u.x = lerp(u.x, fx, c); u.z = lerp(u.z, fz, c); if (c > 0.02) u.yaw = fy
      u.aux = smooth(0.66, 0.78, p) * 0.95; u.fall = u.pitch = u.aux2 = 0
    }
    line(king, 0, 0, 0.95, 1.6, PI - 0.1)
    rid.units.forEach((u, i) => line(u, 0.04 + u.n * 0.14, (i % 2 - 0.5) * 0.24, 1.25 + (i % 4) * 0.38, 1.8 + (i >> 2) * 0.4, PI)); mac.units.forEach((u, i) => line(u, 0.18 + u.n * 0.24, (i % 3 - 1) * 0.14, 0.72 + (i % 2) * 0.17, 1.2 - (i >> 1) * 0.2, E))
    ele.units.forEach((u, i) => { u.x = u.x0 + turn * 0.35; u.z = u.z0 * lerp(1, 0.82, turn) - turn * 0.25; u.yaw = -E + turn * (i % 2 ? 0.5 : 1.1); u.aux2 = turn * (1 - kneel) * 0.8 * (0.5 + 0.5 * Math.sin(t * 4 + i)); u.pitch = kneel * 0.2; u.phase += turn * (1 - kneel) * 0.06 })
    por.units.forEach(u => { u.x = u.x0 + turn * 0.05; u.yaw = -E + turn * 0.8; u.fall = u.d < 0.35 ? smooth(0.72 + u.d * 0.3, 0.8 + u.d * 0.3, p) : 0; u.aux = turn * 0.8 * (1 - kneel) })
    for (let i = 0; i < 6; i++) { const u = i < 3 ? rid.units[i * 2] : mac.units[(i - 3) * 8]; setAt(boats, i, u.x, -0.03 + Math.sin(t * 2 + i) * 0.01, u.z, u.yaw, u.wet ? 1.15 : 0.001) }
    ctx.note(p < 0.03 ? 'b0' : p < 0.22 ? 'b1' : p < 0.56 ? 'b2' : p < 0.87 ? 'b3' : 'b4')
  }
  const direct = t => { // wade straight into the elephants
    const go = smooth(0.03, 0.42, p), back = smooth(0.62, 1, p), st = smooth(0.2, 0.46, p)
    for (let i = 0; i < 6; i++) setAt(boats, i, 0, 0, 0, 0, 0.001)
    troops.forEach((u, i) => { const f = u.d < 0.62; u.x = u.x0 + 1.15 * go - (f ? 0 : back * 1.25); u.z = u.z0; u.yaw = E + (f ? 0 : smooth(0.56, 0.66, p) * PI); u.fall = f ? smooth(0.4 + u.d * 0.5, 0.5 + u.d * 0.5, p) : 0; u.pitch = i < 8 ? -0.35 * smooth(0.36, 0.45, p) * smooth(0.62, 0.52, p) * Math.abs(Math.sin(t * 6 + u.z0 * 9)) : 0; u.aux2 = -u.pitch; u.aux = go * 0.9 * (1 - back); u.wet = false })
    ele.units.forEach((u, i) => { u.x = lerp(u.x0, 0.78, st); u.z = u.z0; u.yaw = -E; u.pitch = 0; u.aux2 = st * (0.5 + 0.5 * Math.sin(t * 5 + i * 2)) * (1 - back * 0.6) })
    por.units.forEach(u => { u.x = u.x0 - st * 0.35; u.yaw = -E; u.fall = 0; u.aux = st * 0.7 })
    ctx.note(p < 0.03 ? 'a0' : p < 0.4 ? 'a1' : 'a2')
  }
  const scrub = { type: 'scrub', key: 'night', go: 'start', dur: 14, get: () => p, set: x => { p = x } }
  return {
    mood: MOOD.storm, cam: { az: -0.35, pol: 0.95, dist: 8.8, y: 0.2 }, b,
    enter() { p = 0; plan = 1 },
    controls: [{ type: 'choice', key: 'plan', items: ['planA', 'planB'], get: () => plan, set: x => { plan = x; p = 0; scrub.play() } }, scrub],
    update(dt, t) {
      plan ? around(t) : direct(t)
      for (const k of b.troops) { k.units.forEach(u => { u.y = u.wet ? 0.03 : Math.max(b.at(u.x, u.z), -0.12); if (u.wet) { u.px = u.x; u.pz = u.z } stride(u, dt, k === ele ? 7 : 18) }); k.sync() }
      const a = rg.attributes.position.array
      drops.forEach((d, i) => { d[1] -= d[3] * dt; if (d[1] < 0) d[1] += 5; a.set([d[0], d[1], d[2], d[0] - 0.02, d[1] + 0.15, d[2]], i * 6) }); rg.attributes.position.needsUpdate = true
      next -= dt; if (next < 0) { next = 4 + Math.random() * 5; bolt = 1; ctx.sound('thunder') }
      bolt = Math.max(0, bolt - dt * 2.6); ctx.storm(ctx.reduced ? 0 : bolt)
      fires.forEach(([x, z]) => { if (Math.random() < dt * 26) ctx.spark(b.g, { x: x + (Math.random() - 0.5) * 0.08, y: b.at(x, z) + 0.08, z: z + (Math.random() - 0.5) * 0.08, vy: 0.5, size: 0.17, grow: -0.14, life: 0.5, r: 1.7, gr: 0.55, b: 0.1, a: 0.7 }) })
      lights.forEach((l, i) => { l.intensity = 3 + Math.sin(t * 13 + i * 4) * 0.8 }); ctx.ambience('rain', 1)
    },
  }
}

// ================================================================ 10. Hyphasis
export function hyphasis(ctx) {
  const b = base(ctx, {
    height: (x, z) => lerp(0.06, -0.22, smooth(1.05, 1.35, x + Math.sin(z * 1.3) * 0.12)) + smooth(2.3, 2.7, x) * 0.32 + (rough(x * 2, z * 2) - 0.5) * 0.05,
    color: (x, z, y, c) => { c.set(0x7b6a42); tint(c, 0x56603a, rough(x * 1.5, z * 1.5)); tint(c, 0x32291f, smooth(0, -0.12, y)) },
    water: { y: -0.04, color: 0x2a3b42, flow: [0, 0.5] },
  })
  place(b.g, 'palm', [[2.55, 0.15, 0.9, 0, 1.2], [2.6, 0.15, -0.6, 1, 1.4], [2.4, 0.1, -1.5, 2, 1.1], [-0.4, 0.05, -2.7, 4, 1.3], [-2.2, 0.05, 1.7, 3, 1.2]])
  const R = rng(4), men = b.troop('hoplite', 40), king = b.troop('king', 1).add(0.05, 0, { yaw: E, s: 1.15 })
  for (let i = 0; i < 40; i++) men.add(-0.85 - (i / 8 | 0) * 0.33, ((i % 8) - 3.5) * 0.36, { yaw: E, d: R(), free: true })
  const altars = place(b.g, 'block', Array.from({ length: 24 }, (_, i) => [0, 0, 0, 0, 0.001, i % 2 ? C.ember : C.bone]))
  let n = 0, home = 0
  return {
    mood: MOOD.east, cam: { az: -0.95, pol: 1.05, dist: 8, y: 0.3 }, b,
    enter() { n = home = 0; for (const u of [king, ...men.units]) { u.x = u.x0; u.z = u.z0; u.yaw = E; u.aux = 0 } },
    controls: [{ type: 'button', key: 'go', strong: true, on() { if (n < 3) { n++; ctx.sound(n < 3 ? 'drum' : 'creak'); ctx.sync() } }, off: () => n >= 3 }],
    update(dt, t) {
      if (n >= 3) home += dt
      const turn = home > 2.4, k = Math.min(1, dt * 3)
      king.yaw += ((turn ? -E : E + (n > 1 ? Math.sin(t * 1.5) * 0.25 : 0)) - king.yaw) * k
      follow(king, turn ? -0.1 : king.x0 + n * 0.24, 0, dt, 0.6)
      men.units.forEach((u, i) => {
        let hop = 0
        if (!turn) { follow(u, u.x0 + (n === 0 ? 0 : n > 1 && u.d < 0.35 ? 0.62 : 0.4), u.z0, dt, 0.5); u.aux += ((n >= 3 ? 1.06 : 0) - u.aux) * Math.min(1, dt * (2 + u.d * 4)) } else {
          u.yaw += (-E - u.yaw) * Math.min(1, dt * (2 + u.d * 3)); u.aux -= u.aux * Math.min(1, dt * 4); hop = Math.abs(Math.sin(t * 7 + i)) * 0.13 * smooth(7, 4.5, home)
          if (home > 2.8 + u.d * 0.6) follow(u, u.x0 - 0.4, u.z0, dt, 0.45)
        }
        u.y = b.at(u.x, u.z) + hop
      })
      for (let i = 0; i < 12; i++) { const q = clamp((home - 3) * 1.4 - i * 0.15), h = 0.42 * outBack(q), z = (i - 5.5) * 0.36, x = 0.84 - Math.sin(z * 1.3) * 0.12; setAt(altars, i * 2, x, 0.05, z, 0, q > 0 ? [0.2, h, 0.2] : 0.001); setAt(altars, i * 2 + 1, x, 0.05 + h, z, 0, q > 0 ? [0.25, 0.04, 0.25] : 0.001) }
      ctx.note(turn ? 's4' : 's' + n); settle(b, dt)
    },
    solve() { n = 3; ctx.sync() },
  }
}

// ================================================================ 11. Gedrosia
export function gedrosia(ctx) {
  const SC = 9
  let p = 0, last = -1
  const hf = (x, z) => { const u = x + p * SC, a = Math.sin(u * 1.15 + Math.sin(z * 0.8 + u * 0.3) * 1.3); return (Math.pow(0.5 + 0.5 * a, 1.7) * 0.62 + noise(u * 0.9, z * 0.9) * 0.25) * lerp(0.2, 1, smooth(0.35, 1.5, Math.abs(z))) + 0.02 + smooth(2, 3, Math.abs(z)) * 0.12 }
  const cf = (x, z, y, c) => { c.set(0xc98c4e); tint(c, 0xf5d3a0, smooth(0, 0.6, y)); c.multiplyScalar(0.96 + Math.sin((x + p * SC) * 24 + Math.sin(z * 3) * 1.5) * 0.04) }
  const b = base(ctx, { height: hf, color: cf }), R = rng(17), men = b.troop('hoplite', 60), king = b.troop('hoplite', 1).add(2.1, 0, { yaw: E, s: 1.15 })
  for (let i = 0; i < 60; i++) men.add(1.65 - (i / 4 | 0) * 0.285 + (R() - 0.5) * 0.06, ((i % 4) - 1.5) * 0.24 + (R() - 0.5) * 0.05, { yaw: E, die: 9 })
  const order = men.units.map(u => [R(), u]).sort((a, c) => a[0] - c[0]).slice(0, 45)
  order.forEach(([, u], k) => { u.die = 0.06 + k / 45 * 0.86 })
  const bones = Array.from({ length: 10 }, (_, i) => ({ u: 1 + i * 0.95, z: (i % 2 ? 1 : -1) * (0.8 + R()) })), stones = place(b.g, 'rock', bones.map(() => [0, 0, 0, 0, 0.001]))
  return {
    mood: MOOD.desert, cam: { az: 0.6, pol: 1.08, dist: 8, y: 0.35 }, b,
    enter() { p = 0; last = -1 },
    controls: [{ type: 'scrub', key: 'days', go: 'march', dur: 15, get: () => p, set: x => { p = x }, fmt: () => ctx.t('day', Math.round(p * 60), 60 - men.units.filter(u => p > u.die).length) }],
    update(dt, t) {
      const mv = last < 0 ? 0 : clamp(Math.abs(p - last) / Math.max(dt, 1e-3) * 20)
      if (p !== last) b.st.refresh(hf, cf)
      last = p
      for (const u of [king, ...men.units]) { // the fallen stay behind as the dunes slide past
        const past = p - (u.die ?? 9)
        u.fall = clamp(past / 0.035) * 0.79 + clamp((past - 0.13) / 0.05) * 0.21; u.x = u.x0 - Math.max(0, past) * SC * 0.8; u.y = b.at(u.x, u.z)
        u.s = Math.hypot(u.x, u.z) > 2.9 ? 0.001 : u === king ? 1.15 : 1
        u.walk += ((past > 0 ? 0 : mv) - u.walk) * Math.min(1, dt * 6); u.phase += dt * 7 * u.walk; u.pitch = 0.16 * smooth(0.2, 0.9, p); u.aux = 0.12 * p
      }
      b.troops.forEach(k => k.sync())
      bones.forEach((q, i) => { const x = ((q.u - p * SC + 60) % 6) - 3; setAt(stones, i, x, hf(x, q.z) - 0.02, q.z, i, Math.hypot(x, q.z) < 2.8 ? 0.7 : 0.001) })
      if (Math.random() < dt * (16 + mv * 26)) ctx.puff(b.g, { x: 2.6, y: 0.1 + Math.random() * 0.6, z: (Math.random() - 0.5) * 4.4, vx: -2.2, vy: 0.15, size: 0.3, grow: 0.4, life: 2, a: 0.16, r: 0.98, gr: 0.78, b: 0.5 })
      ctx.ambience('wind', 1); ctx.note(p < 0.03 ? 'start' : p < 0.45 ? 'thirst' : p < 0.97 ? 'helmet' : 'end')
    },
  }
}

// ================================================================ 12. Babylon
export function babylon(ctx) {
  const seam = x => Math.abs((x + 30) % 0.5) < 0.02
  const b = base(ctx, { color: (x, z, y, c) => { c.set(0x3b3440); tint(c, 0x5d5563, rough(x * 1.5, z * 1.5)); if (seam(x) || seam(z)) c.multiplyScalar(0.6); if (Math.abs(x) < 0.45 && z > 0.5) tint(c, 0x8c3a1c, 0.8) } })
  const L = 0x1d46b8, G = C.bronze, bl = [[0, 1.45, -1.8, 0, [1.2, 0.5, 0.55], L], [0, 1.4, -1.53, 0, [1.2, 0.05, 0.05], G]]
  for (const s of [-1, 1]) {
    bl.push([s, 0, -1.75, 0, [0.85, 2.0, 0.7], L], [s * 2.0, 0, -1.6, 0, [1.2, 1.15, 0.4], 0x18399a], [s, 1.93, -1.41, 0, [0.88, 0.06, 0.06], G], [s, 0.12, -1.41, 0, [0.88, 0.06, 0.06], G])
    for (let i = 0; i < 5; i++) bl.push([s + (i - 2) * 0.185, 2.0, -1.45, 0, [0.1, 0.13, 0.12], L])
    for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) bl.push([s + (x - 1) * 0.24, 0.3 + y * 0.34, -1.4, 0, [0.11, 0.09, 0.04], G])
    for (let i = 0; i < 4; i++) bl.push([s * (1.65 + i * 0.25), 0.55, -1.4, 0, [0.13, 0.1, 0.03], G])
  }
  for (let i = 0; i < 6; i++) bl.push([(i - 2.5) * 0.2, 1.95, -1.6, 0, [0.1, 0.13, 0.12], L])
  place(b.g, 'block', bl, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.25 }))
  place(b.g, 'block', [[0, 0, 0.1, 0, [1.5, 0.12, 2.0], 0x8c735c], [0, 0.12, 0.1, 0, [1.2, 0.12, 1.7], 0xa88d71], [0, 0.24, 0.1, 0, [0.6, 0.26, 1.25], C.emberLo], [0, 0.5, 0.1, 0, [0.64, 0.05, 1.3], C.bronze], [0, 0.55, -0.42, 0, [0.4, 0.08, 0.18], C.bone]])
  b.troop('resting', 1).add(0, 0.52, { free: true, y: 0.64, pitch: -E, s: 1.9, phase: 0 })
  const posts = [[-0.9, -0.75], [0.9, -0.75], [-0.9, 1.0], [0.9, 1.0]]; place(b.g, 'column', posts.map(([x, z]) => [x, 0, z, 0, [0.7, 0.42, 0.7]]))
  const lights = [-0.9, 0.9].map(x => { const l = new Lamp(0xff8c3a, 7, 4.5, 1.5); l.position.set(x, 1.0, 0.1); b.g.add(l); return l })
  const line = b.troop('hoplite', 30), friends = b.troop('noble', 4)
  for (let i = 0; i < 30; i++) line.add(0, 0, { d: i / 30, free: true });
  [[-0.62, -0.55], [0.62, -0.55], [-0.95, 0.15], [0.95, 0.15]].forEach(([x, z]) => friends.add(x, z, { yaw: Math.atan2(-x, 0.1 - z), s: 1.05 }))
  const path = curve([[2.3, 2.0], [1.5, 1.5], [1.35, 0.2], [1.3, -0.9], [0, -1.12], [-1.3, -0.9], [-1.35, 0.2], [-1.5, 1.5], [-2.3, 2.0]])
  return {
    mood: MOOD.night, cam: { az: 0.55, pol: 1.06, dist: 7.6, y: 0.65 }, b,
    enter() {}, controls: [],
    update(dt, t) {
      line.units.forEach(u => { const q = (t * 0.011 + u.d) % 1; path.getPointAt(q, v); const a = path.getTangentAt(q); u.x = v.x; u.z = v.z; u.yaw = Math.atan2(a.x, a.z); u.s = smooth(3.05, 2.85, Math.hypot(u.x, u.z)) })
      posts.forEach(([x, z]) => { if (Math.random() < dt * 24) ctx.spark(b.g, { x: x + (Math.random() - 0.5) * 0.07, y: 0.68, z: z + (Math.random() - 0.5) * 0.07, vy: 0.5, size: 0.2, grow: -0.16, life: 0.55, r: 1.7, gr: 0.6, b: 0.13, a: 0.7 }) })
      lights.forEach((l, i) => { l.intensity = 7 + Math.sin(t * 11 + i * 3) * 1.3 })
      settle(b, dt, 20); ctx.note('start')
    },
  }
}
