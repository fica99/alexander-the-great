// Stories 1-6: from Pella to Alexandria. Battles are pure functions of time p (0..1), so a visitor can drag time both ways.
import * as T from 'three'
import { TAU, PI, clamp, lerp, smooth, inOut, outBack, rng, face, place, setAt, part, merge, shapes } from './kit.js'
import { rough } from './stage.js'
import { C, E, MOOD, base, settle, tint, tmp, earth, ring, follow, mesh, dustAt } from './common.js'

// ================================================================ 1. the boy and the horse
export function pella(ctx) {
  const b = base(ctx, {
    height: (x, z) => (rough(x, z) - 0.5) * 0.12 * smooth(1.2, 3, Math.hypot(x, z)),
    color: (x, z, y, c) => { c.set(0x8c7440); tint(c, 0x5f6b35, rough(x * 1.4, z * 1.4)); tint(c, 0xb98a55, smooth(1.7, 1.2, Math.hypot(x, z)) * 0.8) },
  })
  place(b.g, 'cypress', ring(7, 2.65, PI * 1.05, PI * 1.95, (x, z, a, i) => [x, 0, z, 0, 1.5 + (i % 3) * 0.35]))
  place(b.g, 'olive', [[-2.5, 0, 0.6, 0, 1.2], [2.55, 0, 0.5, 2, 1.1], [-2.2, 0, 1.4, 1, 0.9]])
  place(b.g, 'temple', [[0, 0, -2.35, PI / 2, 0.95]])
  const nobles = b.troop('noble', 9)
  ring(9, 2.05, PI * 1.12, PI * 1.88, (x, z) => nobles.add(x, z, { yaw: Math.atan2(-x, -z), s: 1.05, free: true }))
  const horse = b.troop('horse', 1).add(0, 0, { s: 1.75, free: true }), boy = b.troop('boy', 1).add(0.5, 0.5, { free: true }), rider = b.troop('boyRider', 1).add(0, 0, { s: 0.001, free: true })
  const sunAz = MOOD.dawn.az
  let ang = 205, won = false, calm = 0, mount = 0, kick = 0, ra = 0, rr = 0
  const fear = () => (1 - Math.cos(ang * PI / 180 - sunAz)) / 2
  return {
    mood: MOOD.dawn, cam: { az: -0.2, pol: 1.04, dist: 7.4, y: 0.4 }, b,
    enter() { ang = 205; won = false; calm = mount = rr = 0; horse.s = 1.75; rider.s = 0.001; boy.s = 1; boy.y = 0; ctx.note('start') },
    controls: [{ type: 'range', key: 'turn', min: 0, max: 360, step: 1, get: () => ang, set: v => { if (!won) ang = v }, fmt: v => Math.round(v) + '°', off: () => won }],
    grab: l => !won && l && Math.hypot(l.x, l.z) < 1.1,
    drag(l, d) { if (!won) { ang = (ang + d.x * 0.6 + 720) % 360; ctx.sync() } },
    drop() {},
    update(dt, t) {
      if (!won) {
        const f = fear()
        let d = (ang * PI / 180 - horse.yaw + PI) % TAU; if (d < 0) d += TAU
        horse.yaw += (d - PI) * (1 - Math.exp(-dt * 8))
        kick += dt * (2 + f * 5)
        const rear = smooth(0.12, 0.9, f) * Math.max(0, Math.sin(kick)) * 0.62
        horse.pitch = -rear; horse.y = Math.sin(rear) * 0.26; horse.aux2 = rear; horse.walk = (f * 0.9 + 0.02) * (1 - Math.min(1, rear * 2.5)); horse.phase += dt * (2 + f * 14)
        const k = Math.min(1, dt * 6); boy.x += (Math.sin(horse.yaw + 0.75) - boy.x) * k; boy.z += (Math.cos(horse.yaw + 0.75) - boy.z) * k; face(boy, 0, 0)
        if (f > 0.5 && Math.random() < dt * 5) ctx.puff(b.g, dustAt((Math.random() - 0.5) * 0.6, 0.05, (Math.random() - 0.5) * 0.6))
        calm = f < 0.035 ? calm + dt : 0
        if (calm > 0.55) { won = true; ctx.note('win'); ctx.sound('win'); ctx.sync() } else ctx.note(f > 0.5 ? 'start' : 'near')
      } else {
        mount = Math.min(1, mount + dt * 1.4); horse.pitch = horse.y = horse.walk = horse.aux2 = 0
        if (mount < 0.5) boy.y = mount * 1.5
        else if (rider.s < 1) { boy.s = horse.s = 0.001; rider.s = 1.75; rider.x = rider.z = 0; ra = horse.yaw - PI / 2; rr = 0 }
        if (rider.s > 1) {
          rr = Math.min(1.45, rr + dt * 0.7); ra += dt * 1.25
          rider.x = Math.sin(ra) * rr; rider.z = Math.cos(ra) * rr; rider.yaw = ra + PI / 2
          if (Math.random() < dt * 12) ctx.puff(b.g, dustAt(rider.x, 0.06, rider.z))
        }
      }
      nobles.units.forEach((u, i) => { u.y = won ? Math.abs(Math.sin(t * 6 + i)) * 0.12 : 0; face(u, won ? rider.x : 0, won ? rider.z : 0, Math.min(1, dt * 4)) })
      settle(b, dt, 9)
    },
    solve() { ang = sunAz * 180 / PI },
  }
}

// ================================================================ 2. Granicus
export function granicus(ctx) {
  const b = base(ctx, {
    height: (x, z) => lerp(-0.16, 0.06 + (x > 0 ? 0.13 : 0), smooth(0.4, 0.72, Math.abs(x + Math.sin(z * 1.2) * 0.16))) + (rough(x * 2, z * 2) - 0.5) * 0.06,
    color: (x, z, y, c) => { c.set(0x7d7440); tint(c, 0xa07a49, rough(x * 1.5, z * 1.5)); tint(c, 0x4d3524, smooth(0, -0.1, y)) },
    water: { y: -0.035, flow: [0, 0.55] },
  })
  place(b.g, 'olive', [[2.6, 0.2, 1, 0, 1.1], [2.5, 0.2, -1.2, 1, 1.2], [-2.6, 0.05, 0.9, 2, 1.1], [-2.4, 0.05, -1.5, 3, 1], [1.2, 0.2, 2.55, 3, 1]])
  place(b.g, 'rock', [[0.75, 0.1, 1.9, 0, 0.8], [-0.7, 0, -2.2, 1, 0.9], [0.8, 0.1, -2.4, 2, 0.6], [-0.66, 0, 1.5, 2, 0.55]])
  const R = rng(5), mac = b.troop('rider', 14), foot = b.troop('hoplite', 18), king = b.troop('king', 1).add(-1.05, 0, { yaw: E }), per = b.troop('persianRider', 13), pf = b.troop('persian', 18)
  for (let i = 0; i < 13; i++) mac.add(-1.35 - (i / 5 | 0) * 0.5 - R() * 0.1, ((i % 5) - 2) * 0.42 + (R() - 0.5) * 0.08, { yaw: E, d: R() * 0.06 })
  const klit = mac.add(-1.3, 0.35, { yaw: E, d: 0.03 })
  for (let i = 0; i < 18; i++) foot.add(-2.35 + (i % 2) * 0.22, ((i >> 1) - 4) * 0.3, { yaw: E, d: R() * 0.05 })
  for (let i = 0; i < 12; i++) per.add(1.05 + (i / 6 | 0) * 0.5, ((i % 6) - 2.5) * 0.46, { yaw: -E, d: R() })
  const axe = per.add(1.55, -0.55, { yaw: -E })
  for (let i = 0; i < 18; i++) pf.add(2.1 + (i / 9 | 0) * 0.25, ((i % 9) - 4) * 0.33, { yaw: -E, d: R() })
  let p = 0
  const pose = () => {
    for (const u of mac.units) { const k = smooth(0.05 + u.d, 0.48 + u.d, p); u.x = lerp(u.x0, Math.abs(u.z0) * 0.12 + 0.72 + (u.x0 + 1.35) * 0.85, k) + smooth(0.72, 1, p) * 0.9; u.z = u.z0; u.aux = smooth(0.1, 0.3, p) * 0.92 }
    king.x = lerp(king.x0, 1.1, smooth(0.04, 0.46, p)) + smooth(0.75, 1, p); king.aux = smooth(0.1, 0.3, p) * 0.92
    const c = smooth(0.5, 0.63, p), a = smooth(0.42, 0.58, p) // Cleitus gallops in to save the king
    klit.x = lerp(klit.x, 1.22, c * smooth(0.8, 0.72, p)); klit.z = lerp(0.35, -0.36, c); klit.yaw = E + c * 1.1 * smooth(0.8, 0.72, p)
    axe.x = lerp(1.55, 1.28, a); axe.z = lerp(-0.55, -0.62, a); axe.yaw = -E + a * 1.5; axe.aux = -a * 0.35 * (1 - c); axe.fall = smooth(0.64, 0.72, p)
    per.units.forEach(u => {
      if (u === axe) return
      const hit = u.d < 0.45, f = hit ? 0 : smooth(0.66, 1, p)
      u.fall = hit ? smooth(0.46 + u.d * 0.4, 0.56 + u.d * 0.4, p) : 0; u.x = lerp(u.x0, 2.75, f); u.yaw = -E + (hit ? 0 : PI * smooth(0.62, 0.7, p)); u.s = 1 - (hit ? 0 : smooth(0.9, 1, p)); u.aux = smooth(0.3, 0.45, p) * 0.9
    })
    foot.units.forEach(u => { u.x = u.x0 + 2.75 * smooth(0.35 + u.d, 0.98, p) })
    pf.units.forEach(u => { u.x = u.x0 + smooth(0.7 + u.d * 0.1, 1, p) * 0.8; u.yaw = -E + PI * smooth(0.68, 0.76, p); u.s = 1 - smooth(0.86, 1, p) })
    ctx.note(p < 0.4 ? 'start' : p < 0.7 ? 'danger' : 'win')
  }
  return {
    mood: MOOD.day, cam: { az: 0.35, pol: 1.08, dist: 8.2, y: 0.35 }, b,
    enter() { p = 0 },
    controls: [{ type: 'scrub', key: 'battle', go: 'charge', dur: 9, get: () => p, set: v => { p = v }, speed: () => p > 0.5 && p < 0.68 ? 0.45 : 1 }],
    update(dt, t, playing) {
      pose(); settle(b, dt, 10)
      for (const u of [...mac.units, king]) if (Math.abs(u.x) < 0.55 && u.walk > 0.2 && Math.random() < dt * 22) ctx.puff(b.g, { x: u.x + 0.1, y: 0.02, z: u.z + (Math.random() - 0.5) * 0.2, vx: 0.3, vy: 0.8 + Math.random() * 0.5, vz: (Math.random() - 0.5) * 0.5, g: 2.6, size: 0.07, life: 0.55, a: 0.65, r: 0.75, gr: 0.85, b: 0.9 })
      if (playing && p > 0.45 && Math.random() < dt * 12) ctx.puff(b.g, dustAt(0.8 + Math.random(), 0.2, (Math.random() - 0.5) * 2.4))
    },
  }
}

// ================================================================ 3. the Gordian knot
export function gordium(ctx) {
  const seam = (x, w = 0.75) => Math.abs((x + 30) % w) < 0.03
  const b = base(ctx, { color: (x, z, y, c) => { c.set(0x6f4a2f); tint(c, 0xa87850, rough(x, z)); if (seam(x) || seam(z)) c.multiplyScalar(0.5) } })
  place(b.g, 'column', ring(9, 2.55, PI * 0.98, PI * 2.02, (x, z) => [x, 0, z, 0, 1.25]))
  const { box, cyl } = shapes, W = C.wood, W2 = 0x7d4d2d
  const wagon = mesh(merge([
    part(box(1.1, 0.07, 1.3), W, [0, 0.55, -1.05]), part(box(1.1, 0.3, 0.05), W2, [0, 0.72, -1.68]), part(box(0.05, 0.22, 1.3), W2, [0.54, 0.68, -1.05]), part(box(0.05, 0.22, 1.3), W2, [-0.54, 0.68, -1.05]),
    ...[-1, 1].flatMap(s => [-0.6, -1.5].flatMap(z => [part(new T.TorusGeometry(0.36, 0.045, 8, 28), W, [s * 0.68, 0.4, z], [0, E, 0]), part(cyl(0.07, 0.07, 0.16, 12), C.bronze, [s * 0.68, 0.4, z], [0, 0, E]), ...[0, 1, 2].map(i => part(box(0.03, 0.7, 0.04), W, [s * 0.68, 0.4, z], [i * PI / 3, 0, 0]))])),
    part(cyl(0.05, 0.06, 1.7, 10), W2, [0, 0.78, 0.2], [E - 0.22, 0, 0]), part(cyl(0.04, 0.04, 1.7, 10), W2, [0, 0.95, 0.72], [0, 0, E]),
    part(box(0.16, 0.95, 0.16), 0x54321f, [0, 0.45, 0.6]), part(box(0.5, 0.07, 0.4), 0x54321f, [0, 0.035, 0.6]),
  ]), { vertexColors: true, roughness: 0.8 })
  b.g.add(wagon)
  const guards = b.troop('hoplite', 8)
  ring(8, 2.15, PI * 1.08, PI * 1.92, (x, z) => guards.add(x, z, { yaw: Math.atan2(-x, 0.6 - z), s: 1.15 }))
  b.troop('hoplite', 1).add(1.35, 1.1, { s: 1.45, yaw: -2.3 })

  // the rope is a tangled closed curve; its strands twist in the vertex shader
  const uT = { value: 0 }, uP = { value: 0 }, KY = 1.02, KZ = 0.82
  class Knot extends T.Curve {
    getPoint(t, o = new T.Vector3()) { const a = t * TAU, r = 0.255 + 0.185 * Math.cos(a * 7) + 0.07 * Math.sin(a * 11 + 1); return o.set(r * Math.cos(a * 5) * 1.12, r * Math.sin(a * 5) * 0.95 + 0.06 * Math.sin(a * 13), 0.24 * Math.sin(a * 7 + 0.6) + 0.09 * Math.cos(a * 17 + 2)) }
  }
  const kg = new T.TubeGeometry(new Knot(), ctx.low ? 620 : 1100, 0.058, 14, true)
  const ropeMat = plane => {
    const m = new T.MeshStandardMaterial({ color: 0xdba25c, roughness: 0.8, side: T.DoubleSide, clippingPlanes: [plane], clipShadows: true })
    m.onBeforeCompile = s => {
      s.uniforms.uT = uT; s.uniforms.uP = uP
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vS;uniform float uT,uP;')
        .replace('#include <begin_vertex>', 'float st=uv.y*6.28318*3.-uv.x*760.;vS=.5+.5*cos(st);vec3 transformed=position+normal*(vS-.6)*.017;transformed+=uP*.05*vec3(sin(uT*21.+position.y*9.),cos(uT*17.+position.x*8.),sin(uT*19.+position.x*7.));transformed*=1.-uP*.07;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vS;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=mix(.28,1.12,smoothstep(0.,.65,vS));')
    }
    m.customProgramCacheKey = () => 'rope'
    return m
  }
  const planes = [new T.Plane(new T.Vector3(0, 1, 0), 1e4), new T.Plane(new T.Vector3(0, -1, 0), 1e4)]
  const halves = planes.map(p => { const m = new T.Mesh(kg, ropeMat(p)); m.castShadow = m.receiveShadow = true; m.position.set(0, KY, KZ); b.g.add(m); return m })
  const sword = mesh(merge([part(box(0.07, 1.15, 0.016), 0xf4ead6, [0, 0.62, 0]), part(new T.ConeGeometry(0.05, 0.15, 4), 0xf4ead6, [0, 1.27, 0], [0, PI / 4, 0], [1, 1, 0.3]), part(box(0.28, 0.05, 0.06), C.bronze, [0, 0.03, 0]), part(cyl(0.028, 0.028, 0.2, 10), W, [0, -0.1, 0]), part(new T.SphereGeometry(0.045, 10, 8), C.bronze, [0, -0.22, 0])]), { vertexColors: true, roughness: 0.22, metalness: 0.55 })
  b.g.add(sword)
  let cut = 0, done = false, pull = 0, from = null
  const normal = new T.Vector3(0, 1, 0), along = new T.Vector3(1, 0, 0), plane = new T.Plane(), O = new T.Vector3(0, KY, KZ)
  const centre = () => b.g.localToWorld(O.clone())
  const slash = (r0, r1) => {
    if (done) return
    const n = new T.Vector3().crossVectors(r0.direction, r1.direction)
    if (n.length() < 0.03) return
    n.normalize()
    const c = centre(), pl = new T.Plane().setFromNormalAndCoplanarPoint(n, r0.origin)
    if (Math.abs(pl.distanceToPoint(c)) > 0.42) { ctx.note('miss'); return }
    normal.copy(n); plane.copy(pl); along.copy(r1.direction).sub(r0.direction).projectOnPlane(n).normalize()
    done = true; cut = 0; halves[1].visible = true
    ctx.note('cut'); ctx.sound('cut'); ctx.flash(0.5); ctx.sync()
    for (let i = 0; i < 90; i++) { const k = (Math.random() - 0.5) * 1.1, v = a => a * 2.5 + (Math.random() - 0.5) * 2.4; ctx.spark(null, { x: c.x + along.x * k, y: c.y + along.y * k, z: c.z + along.z * k, vx: v(along.x), vy: v(along.y) + 1, vz: v(along.z), g: 4, size: 0.05, life: 0.5 + Math.random() * 0.7, r: 1.9, gr: 1, b: 0.35 }) }
  }
  const strike = () => {
    const c = centre(), cam = ctx.camera.position, right = new T.Vector3(1, 0.62, 0).applyQuaternion(ctx.camera.quaternion).multiplyScalar(0.8)
    const mk = k => ({ origin: cam.clone(), direction: c.clone().addScaledVector(right, k).sub(cam).normalize() })
    slash(mk(-1), mk(1))
  }
  return {
    mood: MOOD.hall, cam: { az: 0.12, pol: 1.28, dist: 6.2, y: 0.85 }, b,
    enter() { done = false; cut = pull = uP.value = 0; from = null; halves[1].visible = sword.visible = false; planes[0].set(new T.Vector3(0, 1, 0), 1e4); halves.forEach(h => h.position.copy(O)); ctx.note('start') },
    controls: [
      { type: 'button', key: 'untie', on() { pull = 1.8; ctx.note('untie'); ctx.sound('creak') }, off: () => done },
      { type: 'button', key: 'cut', strong: true, on: strike, off: () => done },
    ],
    grab(l, ray) { if (done || ray.distanceToPoint(centre()) > 1.15) return false; from = ray.clone(); return true },
    drag() {},
    drop(ray) { if (from && ray) slash(from, ray); from = null },
    update(dt, t) {
      uT.value = t; pull = Math.max(0, pull - dt); uP.value = smooth(0, 0.4, pull) * smooth(1.8, 1.5, pull)
      if (done) {
        cut += dt
        const k = smooth(0.12, 1.1, cut), q = normal.clone().applyQuaternion(b.g.getWorldQuaternion(new T.Quaternion()).invert()), fall = clamp((cut - 0.35) / 0.75) ** 2 * 0.62
        halves.forEach((h, i) => {
          const sg = i ? -1 : 1
          h.position.copy(O).addScaledVector(q, sg * k * 0.42); h.position.y -= fall * (q.y * sg > 0 ? 0.45 : 0.8); h.position.z += k * 0.1
          planes[i].copy(plane); if (i) planes[i].negate()
          planes[i].translate(h.position.clone().sub(O))
        })
        sword.visible = cut < 0.5
        sword.position.copy(b.g.worldToLocal(centre().addScaledVector(along, lerp(-2.1, 2.3, smooth(0, 0.28, cut))))); sword.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), along)
      }
      settle(b, dt)
    },
    solve: strike,
  }
}

// ================================================================ 4. Issus
export function issus(ctx) {
  let w = 0.12, W = 2, fight = 0, on = false, dirty = true
  const hf = (x, z) => z < -W / 2 ? -0.28 * smooth(-W / 2, -W / 2 - 0.35, z) : z > W / 2 ? smooth(W / 2, W / 2 + 0.9, z) * (0.35 + rough(x * 1.6 + 2, z * 1.6) * 1.25) : (rough(x * 2, z * 2) - 0.5) * 0.03
  const cf = (x, z, y, c) => { c.set(0x9c7a45); tint(c, 0x74703c, rough(x * 1.4, z * 1.4)); tint(c, C.sand, smooth(0.02, -0.05, y)); tint(c, 0x5a3b28, smooth(0.1, 0.4, y)); tint(c, C.bone, smooth(0.85, 1.15, y)) }
  const b = base(ctx, { height: hf, color: cf, water: { y: -0.05, color: 0x1a5561, flow: [0.1, 0.1] } })
  const mac = b.troop('hoplite', 27), king = b.troop('king', 1).add(-1.35, 0.45, { yaw: E }), rid = b.troop('rider', 4), per = b.troop('persian', 60), dar = b.troop('chariot', 1).add(2.2, 0, { yaw: -E, s: 1.1 })
  for (let i = 0; i < 27; i++) mac.add(-0.95 - (i / 9 | 0) * 0.23, ((i % 9) - 4) * 0.175, { yaw: E, aux: i < 9 ? 1 : i < 18 ? 0.8 : 0.35, d: (i * 7 % 27) / 27 })
  for (let i = 0; i < 4; i++) rid.add(-1.7 - (i >> 1) * 0.5, 0.3 + (i % 2) * 0.35, { yaw: E })
  for (let i = 0; i < 60; i++) per.add(0.2, 0, { yaw: -E, d: (i * 13 % 60) / 60 })
  const front = () => Math.min(60, Math.floor(W / 0.2))
  const target = (i, f) => {
    const row = i / f | 0, inRow = Math.min(f, 60 - row * f), z = ((i % f) - (inRow - 1) / 2) * 0.195, over = Math.abs(z) - 0.92
    const x = row * 0.2
    if (over <= 0) return [x, z, -E]
    const k = smooth(0, 1.15, over) // a longer line wraps around the enemy
    return [lerp(x - 0.2, -2.05, k), Math.sign(z) * lerp(1.1, 1.3, Math.sin(k * PI)), -E - Math.sign(z) * k * 2.3]
  }
  return {
    mood: MOOD.coast, cam: { az: 2.7, pol: 0.9, dist: 8.6, y: 0.2 }, b,
    enter() { w = 0.12; fight = 0; on = false; dirty = true },
    controls: [
      { type: 'range', key: 'width', min: 0, max: 1, step: 0.01, get: () => w, set: v => { w = v; dirty = true; on = false; fight = 0 }, fmt: () => ctx.t('front', front()) },
      { type: 'button', key: 'charge', strong: true, on() { on = true; fight = 0; ctx.sound('charge') } },
    ],
    update(dt) {
      const goal = lerp(1.75, 4.3, w)
      if (Math.abs(goal - W) > 0.003) { W += (goal - W) * Math.min(1, dt * 6); dirty = true; ctx.sync() }
      if (dirty) { b.st.refresh(hf, cf); dirty = false }
      if (on) fight = Math.min(1, fight + dt / 4.5)
      const narrow = w < 0.4, f = front()
      per.units.forEach((u, i) => {
        let [x, z, yaw] = target(i, f)
        if (narrow) { x += smooth(0.45 + u.d * 0.2, 1, fight) * 1.9; yaw += PI * smooth(0.42, 0.55, fight); u.fall = i < f ? smooth(0.2 + u.d * 0.2, 0.35 + u.d * 0.2, fight) : 0; u.s = 1 - smooth(0.85, 1, fight) } else { x -= smooth(0.05, 0.6, fight) * (Math.abs(z) < 0.95 ? 0.35 : 0); u.fall = 0; u.s = 1 }
        follow(u, x, z, dt, 3.2); u.yaw += (yaw - u.yaw) * Math.min(1, dt * 7); u.aux = smooth(0.05, 0.2, fight) * 0.9 * (narrow ? 1 - smooth(0.4, 0.5, fight) : 1)
      })
      mac.units.forEach(u => { follow(u, u.x0 + (narrow ? smooth(0.05, 0.9, fight) * 1.1 : 0), u.z0, dt, 3); u.fall = narrow ? 0 : smooth(0.3 + u.d * 0.45, 0.42 + u.d * 0.45, fight) })
      const c = narrow ? smooth(0.12, 0.75, fight) : smooth(0.1, 0.35, fight) * 0.12
      king.x = lerp(king.x0, 1.75, c); king.z = lerp(0.45, 0.15, c); king.aux = smooth(0, 0.15, fight) * 0.95
      rid.units.forEach((u, i) => { const k = narrow ? smooth(0.16 + i * 0.02, 0.8 + i * 0.02, fight) : c; u.x = lerp(u.x0, 1.3 - (i >> 1) * 0.4, k); u.z = lerp(u.z0, i % 2 ? 0.45 : -0.1, k); u.aux = king.aux; u.fall = narrow ? 0 : smooth(0.6 + i * 0.06, 0.75 + i * 0.06, fight) })
      const a = narrow ? 1 : 0
      dar.yaw = -E + PI * a * smooth(0.3, 0.45, fight); dar.x = lerp(2.15, 2.95, a * smooth(0.35, 1, fight)); dar.s = 1.1 * (1 - smooth(0.88, 1, fight) * a)
      ctx.note(on && fight > 0.5 ? (narrow ? 'win' : 'lose') : narrow ? 'narrow' : 'wide')
      settle(b, dt)
    },
  }
}

// ================================================================ 5. Tyre
export function tyre(ctx) {
  const IX = 1.3
  const b = base(ctx, {
    height: (x, z) => Math.max(lerp(0.16 + rough(x * 2, z * 2) * 0.14, -0.4, smooth(-1.85, -1.3, x + Math.sin(z * 1.7) * 0.12)), lerp(0.13, -0.4, smooth(0.88, 1.12, Math.hypot(x - IX, z * 0.92)))),
    color: (x, z, y, c) => { c.set(C.sand); tint(c, 0xa98a55, rough(x * 2, z * 2)); tint(c, 0x35585c, smooth(0, -0.25, y)) },
    water: { y: 0, color: 0x16505c, flow: [0.06, 0.16] },
  })
  const R = rng(9), wall = Array.from({ length: 26 }, (_, i) => { const a = i / 26 * TAU; return { a, x: IX + Math.cos(a) * 0.8, z: Math.sin(a) * 0.86 } })
  const walls = place(b.g, 'block', wall.map(() => [0, 0, 0, 0, 1, C.boneLo])), tops = place(b.g, 'block', wall.map(() => [0, 0, 0, 0, 1, C.bone]))
  place(b.g, 'house', Array.from({ length: 22 }, (_, i) => { const a = i * 2.4, r = 0.22 + Math.sqrt(i / 22) * 0.42; return [IX + Math.cos(a) * r, 0.12, Math.sin(a) * r, a, 0.7 + R() * 0.45] }))
  place(b.g, 'temple', [[IX, 0.12, 0, 0.2, 0.36]])
  place(b.g, 'tent', [[-2.35, 0.2, 0.9, 1.2, 0.8], [-2.5, 0.2, 0.3, 1.4, 0.8], [-2.35, 0.2, -1, 1.8, 0.8], [-2.2, 0.2, 1.5, 1, 0.8]])
  place(b.g, 'palm', [[-2.1, 0.2, -1.6, 0, 1.2], [-2.6, 0.2, -0.5, 1, 1], [-1.95, 0.2, 1.9, 2, 1.1]])
  const stones = Array.from({ length: 230 }, (_, i) => ({ x: lerp(-1.75, IX - 0.86, i / 229), z: (R() - 0.5) * 0.46, s: 0.5 + R() * 0.45, y: R() * 0.03, a: R() * 6 }))
  const none = n => Array.from({ length: n }, () => [0, 0, 0, 0, 0.001])
  const rocks = place(b.g, 'rock', none(230)), towers = place(b.g, 'tower', none(2)), own = place(b.g, 'ship', none(9)), foe = place(b.g, 'ship', Array.from({ length: 4 }, () => [0, 0, 0, 0, 1, C.lapisHi]))
  const men = b.troop('hoplite', 20), def = b.troop('persian', 10)
  for (let i = 0; i < 20; i++) men.add(-2, 0, { d: i / 20, yaw: E, lane: (R() - 0.5) * 0.3, free: true, s: 0.62 })
  for (let i = 0; i < 10; i++) { const a = PI + (i - 4.5) * 0.2; def.add(IX + Math.cos(a) * 0.8, Math.sin(a) * 0.86, { yaw: Math.atan2(Math.cos(a), Math.sin(a)), s: 0.62, free: true, y: 0.6 }) }
  let p = 0
  return {
    mood: MOOD.sea, cam: { az: -0.55, pol: 0.98, dist: 8.4, y: 0.2 }, b,
    enter() { p = 0 },
    controls: [{ type: 'scrub', key: 'months', go: 'build', dur: 14, get: () => p, set: v => { p = v }, fmt: () => ctx.t('month', Math.round(p * 7)) }],
    update(dt, t) {
      const e = lerp(-1.75, IX - 0.84, smooth(0.04, 0.3, p) * 0.55 + smooth(0.4, 0.8, p) * 0.45) // end of the causeway
      const breach = smooth(0.84, 0.93, p), burn = smooth(0.3, 0.34, p) * smooth(0.44, 0.39, p)
      stones.forEach((s, i) => { const k = clamp((e - s.x) * 6 + 0.15); setAt(rocks, i, s.x, -0.12 + s.y + (k > 0 ? (1 - outBack(k)) * 0.6 : 0), s.z, s.a, s.s * Math.min(1, k * 1.5)) })
      const tw = smooth(0.2, 0.28, p) * (1 - smooth(0.385, 0.42, p)) + smooth(0.6, 0.68, p), tx = lerp(-1.5, e - 0.18, p < 0.5 ? smooth(0.2, 0.3, p) : smooth(0.62, 0.8, p))
      for (let i = 0; i < 2; i++) setAt(towers, i, tx, 0.06 - burn * 0.12, (i - 0.5) * 0.32, E, 0.62 * tw, 0, burn * 0.18 * (i ? 1 : -1))
      wall.forEach((s, i) => {
        const f = Math.abs(s.a - PI) < 0.36 ? breach : 0, y = 0.1 - f * 0.3
        setAt(walls, i, s.x - f * 0.12, y, s.z, -s.a, [0.12, 0.46 - f * 0.1, 0.215], 0, f * 0.7); setAt(tops, i, s.x - f * 0.2, y + 0.46 - f * 0.28, s.z, -s.a + f, [0.15, 0.07, 0.12], 0, f)
      })
      for (let i = 0; i < 9; i++) { const k = smooth(0.5 + i * 0.008, 0.68 + i * 0.008, p), a = 2.45 - 4.9 * (i + 0.5) / 9, r = lerp(3.6, 1.42, k), x = IX + Math.cos(a) * r, z = Math.sin(a) * r; setAt(own, i, x, Math.sin(t * 1.6 + i) * 0.012, z, -a, Math.hypot(x, z) > 2.75 ? 0.001 : 0.7 * k, Math.sin(t * 1.3 + i) * 0.02, Math.sin(t * 1.1 + i * 2) * 0.04) }
      for (let i = 0; i < 4; i++) { const k = smooth(0.24, 0.33, p) * smooth(0.5, 0.42, p), side = i < 2 ? -1 : 1, x = lerp(IX - 0.2, e + 0.05, k) - (i % 2) * 0.45 * k, z = side * lerp(1.35 + (i % 2) * 0.3, 0.5, k); setAt(foe, i, x, Math.sin(t * 1.7 + i) * 0.012, z, -E + side * 0.5 * k, 0.68 * (1 - smooth(0.55, 0.66, p)), 0, Math.sin(t + i) * 0.04) }
      men.units.forEach(u => {
        if (p > 0.86) { const k = smooth(0.87 + u.d * 0.06, 0.99, p); u.x = lerp(e - 0.2 - u.d * 0.9, IX - 0.25 + u.d * 0.5, k); u.z = lerp(u.lane, u.lane * 3, k); u.yaw = E; u.aux = 0.9; u.y = 0.1 } else {
          const L = Math.max(0.25, e + 1.95), c = (t * 0.16 + u.d) % 1
          u.x = -2.1 + (c < 0.5 ? c * 2 : 2 - c * 2) * (L - 0.12); u.z = u.lane; u.yaw = c < 0.5 ? E : -E; u.aux = 0; u.y = Math.max(b.at(u.x, u.z), 0.06)
        }
      })
      def.units.forEach((u, i) => { u.y = 0.6 - breach * 0.5; u.fall = smooth(0.85 + i * 0.008, 0.93 + i * 0.006, p) })
      if (burn > 0.1) for (let i = 0; i < 2; i++) if (Math.random() < dt * 45) {
        const q = { x: tx + (Math.random() - 0.5) * 0.25, y: 0.2 + Math.random() * 0.7, z: (i - 0.5) * 0.32 + (Math.random() - 0.5) * 0.2 }
        ctx.spark(b.g, { ...q, vy: 0.7, size: 0.2, grow: -0.12, life: 0.55, r: 1.8, gr: 0.55, b: 0.12, a: 0.7 })
        if (Math.random() < 0.4) ctx.puff(b.g, { ...q, vy: 0.6, vx: 0.15, size: 0.2, grow: 0.35, life: 1.8, a: 0.35, r: 0.08, gr: 0.07, b: 0.07 })
      }
      if (p > 0.84 && p < 0.97 && Math.random() < dt * 30) ctx.puff(b.g, dustAt(IX - 0.85, 0.2, (Math.random() - 0.5) * 0.5, { vx: -0.2, size: 0.2, a: 0.4, r: 0.75, gr: 0.63, b: 0.48 }))
      ctx.ambience('fire', burn * 0.7)
      ctx.note(p < 0.04 ? 'start' : p < 0.29 ? 'mole' : p < 0.46 ? 'fire' : p < 0.82 ? 'ships' : 'fall')
      settle(b, dt)
    },
  }
}

// ================================================================ 6. Alexandria
export function alexandria(ctx) {
  const shore = -1.35
  const b = base(ctx, {
    height: (x, z) => lerp(-0.3, 0.06, smooth(shore - 0.25, shore + 0.1, z + Math.sin(x * 2) * 0.07)) + (z > 2 ? rough(x, z) * 0.12 * (z - 2) : 0),
    color: (x, z, y, c) => { c.set(C.sand); tint(c, 0xc99a62, rough(x * 2, z * 2) * 0.8); tint(c, 0x2f6a70, smooth(0, -0.2, y)) },
    water: { y: -0.02, color: 0x17616c, flow: [0.05, 0.12] },
  })
  const R = rng(31), cells = [], S = 0.31
  for (let i = -8; i <= 8; i++) for (let j = -3; j <= 7; j++) {
    const x = i * S, z = j * S + 0.1
    if (Math.hypot(x, z) > 2.62 || z < shore + 0.3 || (Math.abs(i) < 2 && j > 0 && j < 4) || j === 0 || Math.abs(i) === 4) continue
    const r = R()
    cells.push({ x, z, k: 0, v: 0, d: 0, on: false, h: 0.6 + R() * 1.1, kind: r < 0.1 ? 1 : r < 0.24 ? 2 : 0, col: [C.bone, 0xeed2a8, C.boneLo, 0xf6ead6][R() * 4 | 0] })
  }
  const lines = [] // streets marked with barley flour
  for (let i = -8; i <= 9; i++) { const x = (i - 0.5) * S, z1 = Math.sqrt(Math.max(0, 2.68 ** 2 - x * x)), a = Math.max(shore + 0.22, -z1); if (z1 > 1) lines.push([x, 0.063, (a + z1) / 2, 0, [0.018, 0.005, z1 - a], 0xfff6e2]) }
  for (let j = -3; j <= 8; j++) { const z = (j - 0.5) * S + 0.1, x1 = Math.sqrt(Math.max(0, 2.68 ** 2 - z * z)); if (z > shore + 0.2 && x1 > 0.4) lines.push([0, 0.063, z, 0, [x1 * 2, 0.005, 0.018], 0xfff6e2]) }
  place(b.g, 'block', lines)
  const kinds = [0, 1, 2].map(k => cells.filter(c => c.kind === k)), zero = n => Array.from({ length: n }, () => [0, 0, 0, 0, 0.001, 0xffffff])
  const [houses, palms, trees] = ['house', 'palm', 'olive'].map((k, i) => place(b.g, k, zero(kinds[i].length)))
  kinds[0].forEach((c, i) => houses.setColorAt(i, tmp.set(c.col)))
  const temple = place(b.g, 'temple', zero(1)), cols = place(b.g, 'column', zero(10)), ships = place(b.g, 'ship', zero(3))
  b.troop('king', 1).add(0, 2.2, { yaw: PI, s: 0.9 })
  const men = b.troop('noble', 5); for (let i = 0; i < 5; i++) men.add(-0.6 + i * 0.3, 2.55, { yaw: PI, s: 0.75 })
  const bird = new T.BufferGeometry(); bird.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0.05, -0.1, 0.02, -0.03, 0, 0, -0.03, 0, 0, 0.05, 0, 0, -0.03, 0.1, 0.02, -0.03], 3)); bird.computeVertexNormals()
  const birds = new T.InstancedMesh(bird, new T.MeshStandardMaterial({ color: 0x1a1411, side: T.DoubleSide }), 26); birds.castShadow = true; birds.frustumCulled = false; b.g.add(birds)
  const B = Array.from({ length: 26 }, () => ({ x: (R() - 0.5) * 3.6, z: R() * 2.4 - 0.9, a: R() * 6, r: 1.2 + R() * 1.4, h: 1 + R() * 0.9, v: 0.5 + R() * 0.5 }))
  let fly = 0, big = 0, bigV = 0, scared = false
  const build = (x, z, r) => { let n = 0; for (const c of cells) { const d = Math.hypot(c.x - x, c.z - z); if (!c.on && d < r) { c.on = true; c.d = d * 0.3; n++ } } if (n) { ctx.sound('block'); scared = true; ctx.sync() } return n }
  const share = () => cells.filter(c => c.on).length / cells.length, all = () => build(0, 0.4, 9)
  return {
    mood: MOOD.egypt, cam: { az: 0.5, pol: 0.95, dist: 8.6, y: 0.1 }, b,
    enter() { cells.forEach(c => { c.on = false; c.k = c.v = 0 }); fly = big = bigV = 0; scared = false; ctx.note('start') },
    controls: [{ type: 'button', key: 'all', strong: true, on: all, off: () => share() > 0.99, fmt: () => ctx.t('built', Math.round(share() * 100)) }],
    grab(l) { if (!l || Math.hypot(l.x, l.z) > 2.8) return false; build(l.x, l.z, 0.5); return true },
    drag(l) { if (l) build(l.x, l.z, 0.5) },
    drop() {},
    hover(l) { if (l && Math.hypot(l.x, l.z) < 2.8) build(l.x, l.z, 0.36) },
    update(dt, t) {
      for (const c of cells) { if (!c.on || (c.d -= dt) > 0) continue; c.v = (c.v + (1 - c.k) * 150 * dt) * Math.exp(-11 * dt); c.k += c.v * dt }
      kinds[0].forEach((c, i) => setAt(houses, i, c.x, 0.055, c.z, 0, [1.15, Math.max(0.001, c.k * c.h), 1.15].map(v => c.k > 0.01 ? v : 0.001))); kinds[1].forEach((c, i) => setAt(palms, i, c.x, 0.055, c.z, i, c.k * 0.8)); kinds[2].forEach((c, i) => setAt(trees, i, c.x, 0.055, c.z, i, c.k * 0.62))
      const s = share(); bigV = (bigV + ((s > 0.6 ? 1 : 0) - big) * 70 * dt) * Math.exp(-7 * dt); big += bigV * dt
      setAt(temple, 0, 0, 0.055, 0.72, 0, 0.95 * big); for (let i = 0; i < 10; i++) setAt(cols, i, (i - 4.5) * 0.5, 0.055, 0.1, 0, 0.36 * big)
      for (let i = 0; i < 3; i++) { const k = clamp(s * 1.6 - i * 0.2); setAt(ships, i, lerp(-2.6, -1.1 + i * 1.05, inOut(k)), Math.sin(t * 1.5 + i) * 0.012, -1.95 - (i % 2) * 0.25, E, smooth(0.1, 0.5, k) * 0.72, 0, Math.sin(t + i) * 0.04) }
      fly = clamp(fly + dt * (scared ? 0.6 : 0)); const fe = inOut(fly)
      B.forEach((q, i) => { const a = q.a + t * q.v; setAt(birds, i, lerp(q.x, Math.cos(a) * q.r, fe), lerp(0.09 + Math.abs(Math.sin(t * 5 + i)) * 0.02, q.h + Math.sin(t * 2 + i) * 0.1, fe), lerp(q.z, Math.sin(a) * q.r, fe), fe > 0.02 ? -a + PI : q.a, 0.9, 0, Math.sin(t * 11 + i) * 0.7 * fe) })
      ctx.note(s > 0.85 ? 'done' : s > 0.05 ? 'grow' : 'start')
      settle(b, dt)
    },
    solve: all,
  }
}
