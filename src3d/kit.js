// Clay miniatures: every figure and prop is built from primitives, coloured per vertex and merged.
// Figures face +z. A soldier is about 0.5 units tall.
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const PI = Math.PI, TAU = PI * 2
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
export const lerp = (a, b, t) => a + (b - a) * t
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
export const inOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
export const outBack = t => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2)
export function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const C = {
  glaze: 0x15100c, clay: 0x8e5434, clayHi: 0xb87a4e, ember: 0xf2873a, emberHi: 0xffb063, emberLo: 0xb4481a,
  lapis: 0x2f56b0, lapisHi: 0x7fa2f2, lapisLo: 0x1c3570, bone: 0xf3e5cc, boneLo: 0xcdb48f, bronze: 0xd79b45,
  skin: 0xc58658, dark: 0x2a1d16, wood: 0x6d4226, olive: 0x59602f, grey: 0x8b8078, sand: 0xe0b985,
}

const box = (x, y, z) => new T.BoxGeometry(x, y, z)
const cyl = (a, b, h, n = 10) => new T.CylinderGeometry(a, b, h, n)
const ball = (r, n = 12) => new T.SphereGeometry(r, n, Math.max(6, n * 0.7 | 0))
const cap = (r, h) => new T.CapsuleGeometry(r, h, 3, 8)
export const shapes = { box, cyl, ball, cap }

const m4 = new T.Matrix4(), q = new T.Quaternion(), eu = new T.Euler(), v1 = new T.Vector3(), v2 = new T.Vector3()
// rig = [pivot y, pivot z, phase or share, kind]: 1 leg, 2 weapon (lowers with aux), 3 trunk.
export function part(geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], rig = [0, 0, 0, 0]) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone()
  g.applyMatrix4(m4.compose(v1.set(...pos), q.setFromEuler(eu.set(...rot)), v2.set(...scale)))
  g.deleteAttribute('uv')
  const n = g.attributes.position.count, c = new T.Color(color), col = new Float32Array(n * 3), r = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) { c.toArray(col, i * 3); r.set(rig, i * 4) }
  g.setAttribute('color', new T.BufferAttribute(col, 3))
  g.setAttribute('aRig', new T.BufferAttribute(r, 4))
  return g
}
export const merge = parts => mergeGeometries(parts.flat())
const along = (a, b, r0, r1, color, rig, n = 8) => { // tapered limb from a to b
  const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), g = cyl(r1, r0, d.length(), n)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()))
  return part(g, color, A.add(B).multiplyScalar(0.5).toArray(), undefined, undefined, rig)
}
const shift = (parts, y, z = 0) => parts.map(g => {
  g.translate(0, y, z)
  const r = g.attributes.aRig
  for (let i = 0; i < r.count; i++) { r.setX(i, r.getX(i) + y); r.setY(i, r.getY(i) + z) }
  return g
})

// ---------------------------------------------------------------- people
const legs = (skin, boot) => [-1, 1].flatMap(s => {
  const rig = [0.2, 0, s > 0 ? 0 : PI, 1]
  return [along([s * 0.034, 0.2, 0], [s * 0.036, 0.03, 0], 0.027, 0.019, skin, rig), part(box(0.034, 0.028, 0.07), boot, [s * 0.036, 0.014, 0.013], undefined, undefined, rig)]
})
const star = (r, color, pos) => [0, 1, 2, 3].map(i => part(box(r * 2, r * 0.22, 0.008), color, pos, [0, 0, i * PI / 4]))
const eyes = [-1, 1].map(s => part(ball(0.0065, 6), C.dark, [s * 0.016, 0.441, 0.042]))
function greekTop({ spear = 1.2, shield = true, plume = C.emberLo, armour = C.bone, cloak = 0 } = {}) {
  const p = [
    part(cyl(0.053, 0.08, 0.12, 12), C.ember, [0, 0.225, 0]),
    part(cyl(0.064, 0.052, 0.13, 12), armour, [0, 0.33, 0], undefined, [1.05, 1, 0.8]),
    part(cyl(0.055, 0.056, 0.02, 12), C.emberLo, [0, 0.275, 0], undefined, [1, 1, 0.85]),
    part(ball(0.041), C.skin, [0, 0.437, 0.004]), ...eyes,
    part(new T.SphereGeometry(0.047, 12, 8, 0, TAU, 0, PI * 0.56), C.bronze, [0, 0.444, 0]),
    part(new T.TorusGeometry(0.05, 0.014, 6, 12, PI), plume, [0, 0.445, -0.006], [0, PI / 2, 0], [1, 1.15, 0.8]),
    along([0.062, 0.38, 0], [0.1, 0.3, 0.045], 0.02, 0.015, C.skin, [0, 0, 0, 0]),
    along([-0.062, 0.38, 0], [-0.095, 0.3, 0.05], 0.02, 0.015, C.skin, [0, 0, 0, 0]),
  ]
  if (shield) p.push(part(cyl(0.1, 0.1, 0.016, 20), C.bronze, [-0.085, 0.31, 0.075], [PI / 2, 0, 0]), part(cyl(0.083, 0.083, 0.02, 20), C.dark, [-0.085, 0.31, 0.077], [PI / 2, 0, 0]), ...star(0.06, C.emberHi, [-0.085, 0.31, 0.09]))
  if (spear) {
    const rig = [0.3, 0.05, 1, 2]
    p.push(part(cyl(0.006, 0.007, spear, 5), C.wood, [0.103, 0.3 + spear * 0.26, 0.05], undefined, undefined, rig), part(new T.ConeGeometry(0.014, 0.06, 6), C.bone, [0.103, 0.33 + spear * 0.76, 0.05], undefined, undefined, rig))
  }
  if (cloak) p.push(part(box(0.12, 0.25, 0.012), cloak, [0, 0.275, -0.075], [0.22, 0, 0]), part(cyl(0.066, 0.07, 0.03, 12), cloak, [0, 0.385, -0.008]))
  return p
}
const persianTop = ({ spear = 0.72, shield = true, hat = C.boneLo, robe = C.lapis } = {}) => {
  const p = [
    part(cyl(0.053, 0.085, 0.17, 12), robe, [0, 0.21, 0]),
    part(cyl(0.062, 0.054, 0.13, 12), robe, [0, 0.335, 0], undefined, [1.05, 1, 0.82]),
    part(cyl(0.057, 0.058, 0.022, 12), C.bronze, [0, 0.275, 0], undefined, [1, 1, 0.85]),
    part(ball(0.041), C.skin, [0, 0.437, 0.004]), ...eyes,
    part(ball(0.03, 8), C.dark, [0, 0.415, 0.022], undefined, [1, 1.1, 0.8]),
    part(cyl(0.03, 0.047, 0.06, 10), hat, [0, 0.482, -0.002], [-0.15, 0, 0]),
    part(box(0.07, 0.07, 0.012), hat, [0, 0.43, -0.037]),
    along([0.062, 0.385, 0], [0.1, 0.3, 0.045], 0.022, 0.018, robe, [0, 0, 0, 0]),
    along([-0.062, 0.385, 0], [-0.095, 0.3, 0.05], 0.022, 0.018, robe, [0, 0, 0, 0]),
  ]
  if (shield) p.push(part(box(0.13, 0.22, 0.016), C.clayHi, [-0.085, 0.29, 0.075]), part(box(0.1, 0.19, 0.02), C.lapisLo, [-0.085, 0.29, 0.076]), part(ball(0.022, 8), C.bronze, [-0.085, 0.29, 0.088]))
  if (spear) {
    const rig = [0.3, 0.05, 1, 2]
    p.push(part(cyl(0.006, 0.006, spear, 5), C.wood, [0.103, 0.3 + spear * 0.2, 0.05], undefined, undefined, rig), part(new T.ConeGeometry(0.013, 0.05, 6), C.bronze, [0.103, 0.32 + spear * 0.7, 0.05], undefined, undefined, rig))
  }
  return p
}

// ---------------------------------------------------------------- animals
function horse(coat, mane = C.dark, cloth = 0) {
  const leg = (x, z, ph) => { const r = [0.35, z, ph, 1]; return [along([x, 0.37, z], [x, 0.17, z + 0.012], 0.04, 0.022, coat, r), along([x, 0.18, z + 0.012], [x, 0.03, z], 0.021, 0.016, coat, r), part(cyl(0.02, 0.026, 0.035, 8), C.dark, [x, 0.0175, z + 0.004], undefined, undefined, r)] }
  return [
    part(ball(1, 16), coat, [0, 0.42, 0], undefined, [0.1, 0.108, 0.235]),
    part(ball(1, 14), coat, [0, 0.445, 0.145], undefined, [0.095, 0.112, 0.115]),
    part(ball(1, 14), coat, [0, 0.44, -0.14], undefined, [0.105, 0.115, 0.125]),
    along([0, 0.44, 0.15], [0, 0.6, 0.335], 0.1, 0.058, coat, [0, 0, 0, 0], 12),
    part(ball(1, 12), coat, [0, 0.625, 0.365], [0.65, 0, 0], [0.054, 0.064, 0.092]),
    part(ball(1, 10), coat, [0, 0.568, 0.442], [0.75, 0, 0], [0.037, 0.039, 0.08]), part(ball(0.009, 6), 0x0a0706, [0.049, 0.64, 0.395]), part(ball(0.009, 6), 0x0a0706, [-0.049, 0.64, 0.395]),
    part(new T.ConeGeometry(0.014, 0.05, 5), coat, [0.028, 0.7, 0.33]), part(new T.ConeGeometry(0.014, 0.05, 5), coat, [-0.028, 0.7, 0.33]),
    part(box(0.022, 0.26, 0.07), mane, [0, 0.578, 0.215], [0.85, 0, 0]),
    along([0, 0.48, -0.23], [0, 0.22, -0.33], 0.026, 0.012, mane, [0, 0, 0, 0]),
    ...(cloth ? [part(cyl(0.117, 0.117, 0.16, 16, 1, true), cloth, [0, 0.425, 0], [PI / 2, 0, 0], [0.92, 1, 1])] : []),
    ...leg(0.052, 0.16, 0), ...leg(-0.052, 0.16, 0.7), ...leg(0.056, -0.16, PI), ...leg(-0.056, -0.16, PI + 0.7),
  ]
}
const seat = skin => [-1, 1].map(s => along([s * 0.05, 0.22, 0], [s * 0.125, 0.06, 0.07], 0.03, 0.02, skin, [0, 0, 0, 0]))
const mounted = (h, top, skin) => merge([h, shift([...top, ...seat(skin)], 0.3, -0.02)])

function elephant() {
  const G = C.grey, leg = (x, z, ph) => { const r = [0.5, z, ph, 1]; return [along([x, 0.55, z], [x, 0.03, z], 0.1, 0.075, G, r, 12), part(cyl(0.08, 0.085, 0.04, 12), 0x6e645d, [x, 0.02, z], undefined, undefined, r)] }
  const curve = new T.CatmullRomCurve3([[0, 0.82, 0.62], [0, 0.6, 0.76], [0, 0.34, 0.8], [0, 0.14, 0.88], [0, 0.12, 0.98]].map(p => new T.Vector3(...p)))
  const trunk = new T.TubeGeometry(curve, 16, 0.055, 9)
  const pos = trunk.attributes.position
  for (let i = 0; i < pos.count; i++) { // taper the trunk
    const k = Math.floor(i / 10) / 16, c = curve.getPointAt(Math.min(1, k)), s = 1.35 - k * 0.8
    pos.setXYZ(i, c.x + (pos.getX(i) - c.x) * s, c.y + (pos.getY(i) - c.y) * s, c.z + (pos.getZ(i) - c.z) * s)
  }
  return merge([
    part(ball(1, 20), G, [0, 0.72, 0], undefined, [0.27, 0.28, 0.46]), part(ball(1, 16), G, [0, 0.74, -0.26], undefined, [0.25, 0.26, 0.24]),
    part(ball(1, 16), G, [0, 0.89, 0.5], undefined, [0.17, 0.2, 0.18]),
    ...[-1, 1].flatMap(s => [
      part(cyl(0.19, 0.17, 0.022, 18), 0x7a6f68, [s * 0.22, 0.86, 0.43], [0.15, s * 0.55, PI / 2 + s * 0.25], [1, 1, 0.85]),
      along([s * 0.09, 0.75, 0.6], [s * 0.12, 0.56, 0.8], 0.026, 0.018, C.bone, [0, 0, 0, 0]), along([s * 0.12, 0.56, 0.8], [s * 0.11, 0.56, 0.96], 0.018, 0.004, C.bone, [0, 0, 0, 0]),
      part(ball(0.018, 8), C.dark, [s * 0.135, 0.92, 0.6]),
    ]),
    part(trunk, G, undefined, undefined, undefined, [0.82, 0.62, 1, 3]),
    part(cyl(0.287, 0.287, 0.4, 22, 1, true), C.emberLo, [0, 0.73, -0.04], [PI / 2, 0, 0], [0.97, 1, 1]), part(cyl(0.292, 0.292, 0.05, 22, 1, true), C.bronze, [0, 0.73, 0.15], [PI / 2, 0, 0], [0.97, 1, 1]), part(cyl(0.292, 0.292, 0.05, 22, 1, true), C.bronze, [0, 0.73, -0.23], [PI / 2, 0, 0], [0.97, 1, 1]),
    along([0, 0.75, -0.48], [0, 0.4, -0.56], 0.018, 0.01, G, [0, 0, 0, 0]),
    ...leg(0.14, 0.27, 0), ...leg(-0.14, 0.27, PI), ...leg(0.14, -0.28, PI * 0.5), ...leg(-0.14, -0.28, PI * 1.5),
    ...shift(persianTop({ shield: false, robe: C.bone, hat: C.emberLo, spear: 0.8 }), 0.8, 0.2),
  ])
}
const chariot = () => merge([
  ...[-1, 1].map(s => horse(C.bone, C.lapisLo).map(g => { g.translate(s * 0.13, 0, 0.35); const r = g.attributes.aRig; for (let i = 0; i < r.count; i++) r.setY(i, r.getY(i) + 0.35); return g })).flat(),
  part(box(0.3, 0.03, 0.28), C.bronze, [0, 0.2, -0.2]), part(cyl(0.17, 0.15, 0.2, 18, 1, true), C.lapisHi, [0, 0.31, -0.2], undefined, [1, 1, 0.9]), part(cyl(0.175, 0.175, 0.025, 18, 1, true), C.bronze, [0, 0.41, -0.2], undefined, [1, 1, 0.9]),
  ...[-1, 1].flatMap(s => [part(new T.TorusGeometry(0.15, 0.018, 8, 22), C.bronze, [s * 0.2, 0.165, -0.2], [0, PI / 2, 0]), part(box(0.015, 0.28, 0.02), C.wood, [s * 0.2, 0.165, -0.2]), part(box(0.015, 0.02, 0.28), C.wood, [s * 0.2, 0.165, -0.2])]),
  part(cyl(0.012, 0.012, 0.6, 6), C.wood, [0, 0.26, 0.15], [PI / 2, 0, 0]),
  ...shift(persianTop({ shield: false, spear: 0, hat: C.bronze, robe: C.lapisHi }), 0.1, -0.2),
])

const boyTop = () => [part(cyl(0.05, 0.085, 0.2, 12), C.bone, [0, 0.25, 0]), part(cyl(0.056, 0.05, 0.08, 12), C.bone, [0, 0.36, 0]), part(ball(0.043), C.skin, [0, 0.437, 0]), ...eyes, part(new T.SphereGeometry(0.05, 12, 8, 0, TAU, 0, PI * 0.6), C.bronze, [0, 0.448, -0.008], [-0.35, 0, 0]), along([0.055, 0.38, 0], [0.1, 0.36, 0.12], 0.02, 0.014, C.skin, [0, 0, 0, 0]), along([-0.055, 0.38, 0], [-0.08, 0.27, 0.02], 0.02, 0.014, C.skin, [0, 0, 0, 0])]
const cache = {}
const lazy = (k, f) => () => (cache[k] ??= f())
export const figures = {
  hoplite: lazy('hoplite', () => merge([legs(C.skin, C.bronze), greekTop()])),
  boy: lazy('boy', () => merge([legs(C.skin, C.wood), boyTop()])),
  boyRider: lazy('boyRider', () => mounted(horse(0x3b2c25, 0x120d0b), boyTop(), C.skin)),
  noble: lazy('noble', () => merge([legs(C.skin, C.wood), part(cyl(0.056, 0.1, 0.33, 14), C.boneLo, [0, 0.23, 0]), part(box(0.05, 0.36, 0.02), C.emberLo, [0.02, 0.24, 0.075], [0.1, 0, 0.35]), part(ball(0.043), C.skin, [0, 0.437, 0]), ...eyes, part(new T.SphereGeometry(0.048, 12, 8, 0, TAU, 0, PI * 0.6), C.dark, [0, 0.446, -0.008], [-0.3, 0, 0]), part(ball(0.03, 8), C.dark, [0, 0.415, 0.022])])),
  persian: lazy('persian', () => merge([legs(C.lapisLo, C.wood), persianTop()])),
  rider: lazy('rider', () => mounted(horse(0x7a4526, C.dark, C.bone), greekTop({ shield: false, spear: 0.95 }), C.skin)),
  king: lazy('king', () => mounted(horse(0x33261f, 0x120d0b, C.emberHi), greekTop({ shield: false, spear: 0.95, plume: C.bone, armour: C.bronze, cloak: 0xc8371f }), C.skin)),
  persianRider: lazy('persianRider', () => mounted(horse(0x94785a, 0x2b211b, C.lapisHi), persianTop({ shield: false }), C.lapisLo)),
  resting: lazy('resting', () => merge([legs(C.skin, C.bronze), greekTop({ spear: 0, shield: false, armour: C.bronze, plume: C.bone }), part(box(0.2, 0.24, 0.03), 0xc8371f, [0, 0.14, 0.05])])),
  horse: lazy('horse', () => merge([horse(0x3b2c25, 0x120d0b), part(ball(1, 8), C.bone, [0, 0.652, 0.43], [0.75, 0, 0], [0.016, 0.02, 0.05])])),
  elephant: lazy('elephant', elephant), chariot: lazy('chariot', chariot),
}

// ---------------------------------------------------------------- rigged material
const RIG_PARS = `
attribute vec4 aRig; attribute vec4 aAnim;
float rigAngle(){
  if(aRig.w<.5) return 0.;
  if(aRig.w<1.5) return sin(aAnim.x+aRig.z)*aAnim.y*.62+(abs(aRig.x-.35)<.02?aAnim.w*(aRig.y<0.?1.:-.9-.5*sin(aAnim.x+aRig.z)):0.);
  if(aRig.w<2.5) return aAnim.z*1.42;
  return (aAnim.w*-1.5+sin(aAnim.x*.5)*.12)*clamp((aRig.x-position.y)*1.6,0.,1.);
}`
const RIG_POS = `
float ra=rigAngle(), rc=cos(ra), rs=sin(ra);
vec3 transformed=position;
if(aRig.w>.5){ vec2 d=vec2(position.y-aRig.x,position.z-aRig.y); transformed.y=aRig.x+d.x*rc-d.y*rs; transformed.z=aRig.y+d.x*rs+d.y*rc; }
transformed.y+=abs(sin(aAnim.x))*aAnim.y*.022;`
const rigPatch = m => {
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + RIG_PARS)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      if(aRig.w>.5){ float na=rigAngle(); objectNormal=vec3(objectNormal.x,objectNormal.y*cos(na)-objectNormal.z*sin(na),objectNormal.y*sin(na)+objectNormal.z*cos(na)); }`)
      .replace('#include <begin_vertex>', RIG_POS)
  }
  m.customProgramCacheKey = () => 'rig' + m.type
  return m
}
export const figMat = rigPatch(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.52, metalness: 0.05 }))
const figDepth = rigPatch(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }))
export const propMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 })

// A lamp only describes a light. The main loop copies the active lamps into two real lights,
// because a changing number of lights would force every material to recompile.
export class Lamp extends T.Object3D { constructor(color, intensity, distance, decay) { super(); this.isLamp = true; this.color = new T.Color(color); this.intensity = intensity; this.distance = distance; this.decay = decay } }

const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(0, 0, 0, 'YXZ'), P = new T.Vector3(), S = new T.Vector3()
export class Troop {
  constructor(parent, kind, max) {
    const geo = figures[kind]().clone()
    this.anim = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4)
    this.anim.setUsage(T.DynamicDrawUsage)
    geo.setAttribute('aAnim', this.anim)
    this.mesh = new T.InstancedMesh(geo, figMat, max)
    this.mesh.customDepthMaterial = figDepth
    this.mesh.castShadow = this.mesh.receiveShadow = true
    this.mesh.frustumCulled = false
    this.mesh.count = 0
    this.units = []
    parent.add(this.mesh)
  }
  add(x, z, o = {}) {
    const u = { x, y: 0, z, yaw: 0, pitch: 0, s: 1, phase: Math.random() * TAU, walk: 0, aux: 0, aux2: 0, fall: 0, side: this.units.length % 2 ? 1 : -1, ...o }
    u.x0 = u.x; u.z0 = u.z; u.yaw0 = u.yaw; u.px = u.x; u.pz = u.z
    this.units.push(u)
    this.mesh.count = this.units.length
    return u
  }
  sync() {
    const a = this.anim.array
    this.units.forEach((u, i) => {
      const down = Math.min(1, u.fall * 1.25), sink = Math.max(0, u.fall - 0.8) * 5
      E.set(u.pitch, u.yaw, down * down * 1.5 * u.side)
      P.set(u.x, u.y - sink * 0.12, u.z)
      S.setScalar(Math.max(0.0001, u.s * (1 - sink)))
      M.compose(P, Q.setFromEuler(E), S)
      this.mesh.setMatrixAt(i, M)
      a[i * 4] = u.phase; a[i * 4 + 1] = u.walk * (1 - down); a[i * 4 + 2] = u.aux; a[i * 4 + 3] = u.aux2
    })
    this.mesh.instanceMatrix.needsUpdate = this.anim.needsUpdate = true
  }
}
// Walk cycle from real movement: it also works when the visitor drags time backwards.
export function stride(u, dt, k = 22) {
  const d = Math.hypot(u.x - u.px, u.z - u.pz)
  u.px = u.x; u.pz = u.z
  if (d > 0.6) return
  u.phase += d * k
  const goal = dt > 0 ? clamp(d / dt * 1.6) : 0
  u.walk += (goal - u.walk) * (1 - Math.exp(-dt * 10))
}
export const face = (u, x, z, k = 1) => { const a = Math.atan2(x - u.x, z - u.z); let d = (a - u.yaw + PI) % TAU; if (d < 0) d += TAU; u.yaw += (d - PI) * k }

// ---------------------------------------------------------------- props
export const props = {
  cypress: lazy('cypress', () => merge([part(cyl(0.02, 0.025, 0.12, 6), C.wood, [0, 0.06, 0]), part(new T.SphereGeometry(1, 9, 8), 0x3f4a26, [0, 0.5, 0], undefined, [0.12, 0.42, 0.12])])),
  olive: lazy('olive', () => merge([along([0, 0, 0], [0.04, 0.22, 0], 0.035, 0.025, C.wood, [0, 0, 0, 0]), part(new T.IcosahedronGeometry(0.17, 1), C.olive, [0.04, 0.36, 0], undefined, [1.1, 0.8, 1]), part(new T.IcosahedronGeometry(0.11, 1), 0x6f7638, [0.15, 0.3, 0.06])])),
  palm: lazy('palm', () => {
    const p = [along([0, 0, 0], [0.04, 0.3, 0], 0.035, 0.027, C.wood, [0, 0, 0, 0]), along([0.04, 0.3, 0], [0.11, 0.6, 0.02], 0.027, 0.021, C.wood, [0, 0, 0, 0])]
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU, c = Math.cos(a), s = Math.sin(a)
      p.push(along([0.11, 0.6, 0.02], [0.11 + c * 0.17, 0.66, 0.02 + s * 0.17], 0.012, 0.024, C.olive, [0, 0, 0, 0], 4), along([0.11 + c * 0.17, 0.66, 0.02 + s * 0.17], [0.11 + c * 0.31, 0.52, 0.02 + s * 0.31], 0.024, 0.003, 0x6f7638, [0, 0, 0, 0], 4))
    }
    return merge(p)
  }),
  rock: lazy('rock', () => { const g = new T.IcosahedronGeometry(0.2, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.8 + 0.35 * Math.abs(Math.sin(p.getX(i) * 31 + p.getY(i) * 17 + p.getZ(i) * 23)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.75, p.getZ(i) * k) } g.computeVertexNormals(); return merge([part(g, C.clayHi)]) }),
  tent: lazy('tent', () => merge([part(new T.ConeGeometry(0.3, 0.34, 6), C.bone, [0, 0.32, 0]), part(cyl(0.3, 0.32, 0.16, 6), C.boneLo, [0, 0.08, 0]), part(new T.ConeGeometry(0.06, 0.1, 6), C.ember, [0, 0.46, 0]), part(box(0.1, 0.17, 0.02), C.dark, [0, 0.085, 0.275])])),
  column: lazy('column', () => {
    const p = [part(box(0.2, 0.05, 0.2), C.bone, [0, 0.025, 0]), part(cyl(0.085, 0.1, 0.06, 16), C.boneLo, [0, 0.08, 0]), part(cyl(0.06, 0.075, 1.2, 16), C.bone, [0, 0.7, 0]), part(cyl(0.09, 0.062, 0.1, 16), C.boneLo, [0, 1.35, 0]), part(box(0.22, 0.07, 0.14), C.bone, [0, 1.43, 0])]
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; p.push(part(cyl(0.006, 0.008, 1.18, 4), C.boneLo, [Math.cos(a) * 0.066, 0.7, Math.sin(a) * 0.066])) }
    return merge(p)
  }),
  temple: lazy('temple', () => {
    const p = [part(box(0.8, 0.05, 1.1), C.boneLo, [0, 0.025, 0]), part(box(0.72, 0.05, 1.02), C.bone, [0, 0.07, 0]), part(box(0.4, 0.36, 0.7), C.clayHi, [0, 0.27, 0]), part(box(0.7, 0.06, 1), C.bone, [0, 0.49, 0])]
    for (const x of [-0.3, 0.3]) for (let i = 0; i < 6; i++) p.push(part(cyl(0.032, 0.04, 0.37, 10), C.bone, [x, 0.28, -0.45 + i * 0.18]))
    for (const z of [-0.45, 0.45]) for (const x of [-0.1, 0.1]) p.push(part(cyl(0.032, 0.04, 0.37, 10), C.bone, [x, 0.28, z]))
    p.push(part(cyl(0.43, 0.43, 1.04, 3), C.ember, [0, 0.6, 0], [PI / 2, 0, 0], [0.94, 1, 0.42]))
    return merge(p)
  }),
  tower: lazy('tower', () => {
    const p = []
    for (let i = 0; i < 4; i++) { const w = 0.42 - i * 0.05; p.push(part(box(w, 0.27, w), i % 2 ? C.wood : 0x815033, [0, 0.22 + i * 0.28, 0]), part(box(w + 0.04, 0.025, w + 0.04), C.bone, [0, 0.36 + i * 0.28, 0]), part(box(0.09, 0.09, 0.02), C.dark, [0, 0.23 + i * 0.28, w / 2])) }
    for (const x of [-0.2, 0.2]) for (const z of [-0.14, 0.14]) p.push(part(cyl(0.09, 0.09, 0.04, 14), C.dark, [x, 0.09, z], [0, 0, PI / 2]))
    p.push(part(box(0.012, 0.3, 0.012), C.wood, [0, 1.4, 0]), part(box(0.17, 0.1, 0.01), C.ember, [0.09, 1.49, 0]))
    return merge(p)
  }),
  ship: lazy('ship', () => {
    const p = [part(ball(1, 16), C.wood, [0, 0.07, 0], undefined, [0.11, 0.09, 0.5]), part(box(0.17, 0.02, 0.72), C.clayHi, [0, 0.13, 0]), along([0, 0.1, 0.42], [0, 0.11, 0.62], 0.03, 0.008, C.bronze, [0, 0, 0, 0]), along([0, 0.13, -0.42], [0, 0.36, -0.5], 0.025, 0.012, C.emberLo, [0, 0, 0, 0]), part(cyl(0.01, 0.013, 0.6, 6), C.wood, [0, 0.42, 0]), part(new T.CylinderGeometry(0.3, 0.3, 0.34, 14, 1, true, -0.65, 1.3), C.bone, [0, 0.5, -0.22]), part(new T.CylinderGeometry(0.303, 0.303, 0.07, 14, 1, true, -0.65, 1.3), C.ember, [0, 0.5, -0.22])]
    for (const s of [-1, 1]) for (let i = 0; i < 8; i++) p.push(along([s * 0.09, 0.1, -0.28 + i * 0.08], [s * 0.26, 0, -0.31 + i * 0.08], 0.005, 0.007, C.boneLo, [0, 0, 0, 0], 4))
    return merge(p)
  }),
  house: lazy('house', () => merge([part(box(0.2, 0.16, 0.2), C.bone, [0, 0.08, 0]), part(box(0.22, 0.02, 0.22), C.ember, [0, 0.17, 0]), part(box(0.04, 0.08, 0.01), C.dark, [0.03, 0.04, 0.1])])),
  block: lazy('block', () => merge([part(box(1, 1, 1), 0xffffff, [0, 0.5, 0])])),
  boat: lazy('boat', () => merge([part(ball(1, 12), C.wood, [0, 0.03, 0], undefined, [0.14, 0.07, 0.34]), part(box(0.17, 0.02, 0.45), C.clayHi, [0, 0.075, 0])])),
  fire: lazy('fire', () => merge([0, 1, 2].map(i => part(cyl(0.02, 0.02, 0.22, 6), C.wood, [0, 0.03, 0], [PI / 2, 0, i * PI / 3 + 0.2], undefined).rotateY(i * PI / 3)))),
}
export function place(parent, kind, list, mat = propMat) { // list of [x, y, z, yaw, scale, colour]
  const m = new T.InstancedMesh(props[kind](), mat, list.length), c = new T.Color()
  list.forEach(([x, y, z, yaw = 0, s = 1, col], i) => {
    Array.isArray(s) ? S.set(...s) : S.setScalar(s)
    m.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, yaw, 0)), S))
    if (col !== undefined) m.setColorAt(i, c.set(col))
  })
  m.castShadow = m.receiveShadow = true
  m.frustumCulled = false
  parent.add(m)
  return m
}
export const setAt = (m, i, x, y, z, yaw = 0, s = 1, pitch = 0, roll = 0) => {
  Array.isArray(s) ? S.set(...s) : S.setScalar(Math.max(1e-4, s))
  m.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(pitch, yaw, roll)), S))
  m.instanceMatrix.needsUpdate = true
}
