// A round clay pedestal. Each story plays on its own pedestal that rises from the map.
import * as T from 'three'
import { TAU, PI, lerp, clamp } from './kit.js'

export const SR = 3
const n2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
export const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(n2(i, j), n2(i + 1, j), u), lerp(n2(i, j + 1), n2(i + 1, j + 1), u), v) }
export const rough = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1 + 5, y * 2.1) * 0.3 + noise(x * 4.4, y * 4.4 + 9) * 0.15

const groundMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 })
groundMat.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position;')
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
    varying vec3 vL; float gh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y);}`)
    .replace('#include <color_fragment>', '#include <color_fragment>\nfloat g1=gn(vL.xz*7.),g2=gn(vL.xz*31.),g3=gn(vec2(vL.x*9.,vL.z*70.));diffuseColor.rgb*=.78+.2*g1+.16*g2+.1*g3;')
    .replace('#include <normal_fragment_maps>', 'vec2 gd=vec2(gn(vL.xz*34.)-gn(vL.xz*34.+vec2(.6,0)),gn(vL.xz*34.)-gn(vL.xz*34.+vec2(0,.6)));normal=normalize(normal+mat3(viewMatrix)*vec3(gd.x,0.,gd.y)*.22);')
}
const waterU = { uT: { value: 0 } }
export const tickWater = t => { waterU.uT.value = t }
const waterMat = (color, flow) => {
  const m = new T.MeshStandardMaterial({ color, roughness: 0.24, transparent: true, opacity: 0.93 })
  m.onBeforeCompile = s => {
    s.uniforms.uT = waterU.uT
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vL;uniform float uT; float gh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y);}
      float wv(vec2 p){vec2 f=vec2(${flow[0].toFixed(2)},${flow[1].toFixed(2)})*uT;return gn(p*3.2-f*3.2+uT*.2)*.6+gn(p*7.-f*7.-uT*.35)*.3+gn(p*15.-f*15.)*.1;}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat w0=wv(vL.xz);diffuseColor.rgb+=vec3(.55,.66,.7)*smoothstep(.7,.86,w0)*.16;')
      .replace('#include <normal_fragment_maps>', 'vec2 wd=vec2(w0-wv(vL.xz+vec2(.05,0)),w0-wv(vL.xz+vec2(0,.05)));normal=normalize(normal+mat3(viewMatrix)*vec3(wd.x,0.,wd.y)*.95);')
  }
  m.customProgramCacheKey = () => 'water' + flow
  return m
}

const bands = []
const disc = (rings, segs) => {
  const p = [0, 0, 0], ix = []
  for (let r = 1; r <= rings; r++) for (let s = 0; s < segs; s++) { const a = s / segs * TAU, k = r / rings * SR; p.push(Math.cos(a) * k, 0, Math.sin(a) * k) }
  for (let s = 0; s < segs; s++) ix.push(0, 1 + (s + 1) % segs, 1 + s)
  for (let r = 1; r < rings; r++) for (let s = 0; s < segs; s++) { const a = 1 + (r - 1) * segs + s, b = 1 + (r - 1) * segs + (s + 1) % segs, c = a + segs, d = b + segs; ix.push(a, b, c, b, d, c) }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix)
  return g
}

export function makeStage({ height = () => 0, color, water, meanderMat, glazeMat }) {
  const group = new T.Group(), g = disc(54, 132), pos = g.attributes.position, col = new Float32Array(pos.count * 3), c = new T.Color()
  g.setAttribute('color', new T.BufferAttribute(col, 3))
  let h = height
  const refresh = (hf = h, cf = color) => {
    h = hf
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i), y = h(x, z); pos.setY(i, y); cf(x, z, y, c); c.toArray(col, i * 3) }
    pos.needsUpdate = g.attributes.color.needsUpdate = true
    g.computeVertexNormals()
  }
  refresh()
  const ground = new T.Mesh(g, groundMat); ground.receiveShadow = ground.castShadow = true; group.add(ground)
  if (water) { const w = new T.Mesh(new T.CircleGeometry(SR, 72).rotateX(-PI / 2), waterMat(water.color ?? 0x14303c, water.flow ?? [0, 0])); w.position.y = water.y; w.receiveShadow = true; w.renderOrder = 1; group.add(w) }
  const lathe = (pts, mat, rep) => { const b = new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), 120); if (rep) { const uv = b.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * rep) } const m = new T.Mesh(b, mat); m.receiveShadow = m.castShadow = true; group.add(m); return m }
  lathe([[SR - 0.03, -0.35], [SR, 0.05], [SR + 0.05, 0.09], [SR + 0.1, 0.07], [SR + 0.12, 0.02]].reverse(), glazeMat)
  lathe([[SR + 0.07, -0.3], [SR + 0.12, 0.02]], meanderMat, 42)
  lathe([[SR - 0.5, -1.6], [SR - 0.75, -1.3], [SR - 0.35, -0.6], [SR + 0.07, -0.3]], glazeMat)
  return { group, ground, refresh, at: (x, z) => h(x, z) }
}
