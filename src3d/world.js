// The plate: relief map, sea, rivers, conquest colours, the route, and the final crack.
// One unit is 100 km. North is -z.
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { C, TAU, PI, clamp, lerp, smooth, rng, place, Troop, stride, Lamp } from './kit.js'

const MAP = window.MAP_DATA
export const R = 32, HALF = 33.5
const raw = MAP.route.map(p => p.at)
const bb = raw.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [1e9, 1e9, -1e9, -1e9])
const CX = (bb[0] + bb[2]) / 2, CY = (bb[1] + bb[3]) / 2
export const W = ([x, y]) => [(x - CX) / 100, (y - CY) / 100]
const flat = a => { const o = []; for (let i = 0; i < a.length; i += 2) o.push(W([a[i], a[i + 1]])); return o }

// ---------------------------------------------------------------- noise
const perm = (() => { const r = rng(334), p = new Uint8Array(512); for (let i = 0; i < 256; i++) p[i] = i; for (let i = 255; i > 0; i--) { const j = r() * (i + 1) | 0; [p[i], p[j]] = [p[j], p[i]] } for (let i = 0; i < 256; i++) p[i + 256] = p[i]; return p })()
const vn = (x, y) => {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy)
  const h = (a, b) => perm[(perm[a & 255] + b) & 255] / 255
  return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v)
}
const fbm = (x, y, o = 4) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * vn(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.2; a *= 0.5 } return s }
const ridged = (x, y) => { let s = 0, a = 0.55; for (let i = 0; i < 5; i++) { const n = 1 - Math.abs(vn(x, y) * 2 - 1); s += a * n * n; x = x * 2.1 + 3.7; y = y * 2.1 + 8.3; a *= 0.48 } return s }

// ---------------------------------------------------------------- distance fields
function edt(grid, n) { // squared distance transform, in place
  const f = new Float64Array(n), z = new Float64Array(n + 1), v = new Int32Array(n)
  const line = (o, st) => {
    v[0] = 0; z[0] = -1e20; z[1] = 1e20; f[0] = grid[o]
    for (let i = 1, k = 0, s = 0; i < n; i++) {
      f[i] = grid[o + i * st]
      const i2 = i * i
      do { const r = v[k]; s = (f[i] - f[r] + i2 - r * r) / (i - r) / 2 } while (s <= z[k] && --k > -1)
      k++; v[k] = i; z[k] = s; z[k + 1] = 1e20
    }
    for (let i = 0, k = 0; i < n; i++) { while (z[k + 1] < i) k++; const r = v[k], d = i - r; grid[o + i * st] = f[r] + d * d }
  }
  for (let x = 0; x < n; x++) line(x, n)
  for (let y = 0; y < n; y++) line(y * n, 1)
}
function signed(alpha, n) { // pixels inside are positive
  const out = new Float64Array(n * n), inn = new Float64Array(n * n)
  for (let i = 0; i < n * n; i++) {
    const a = alpha[i * 4] / 255
    if (a >= 1) { out[i] = 0; inn[i] = 1e20 } else if (a <= 0) { out[i] = 1e20; inn[i] = 0 } else { const d = 0.5 - a; out[i] = d > 0 ? d * d : 0; inn[i] = d < 0 ? d * d : 0 }
  }
  edt(out, n); edt(inn, n)
  const r = new Float32Array(n * n)
  for (let i = 0; i < n * n; i++) r[i] = Math.sqrt(inn[i]) - Math.sqrt(out[i])
  return r
}
const inside = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [d, e] = poly[j]; if ((b > y) !== (e > y) && x < (d - a) * (y - b) / (e - b) + a) c = !c } return c }

// ---------------------------------------------------------------- route
export const route = (() => {
  const P = raw.map(W), pts = [], at = []
  const get = i => i < 0 ? [2 * P[0][0] - P[1][0], 2 * P[0][1] - P[1][1]] : i >= P.length ? P[P.length - 1].map((v, k) => 2 * v - P[P.length - 2][k]) : P[i]
  let total = 0
  for (let i = 0; i < P.length - 1; i++) {
    const p = [get(i - 1), get(i), get(i + 1), get(i + 2)], k = (a, b, t) => t + Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])) + 1e-4
    const t0 = 0, t1 = k(p[0], p[1], t0), t2 = k(p[1], p[2], t1), t3 = k(p[2], p[3], t2)
    const n = Math.max(2, Math.ceil(Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]) / 0.06))
    for (let j = 0; j < n; j++) {
      const t = t1 + (t2 - t1) * j / n
      const pt = [0, 1].map(c => {
        const a1 = ((t1 - t) * p[0][c] + (t - t0) * p[1][c]) / (t1 - t0), a2 = ((t2 - t) * p[1][c] + (t - t1) * p[2][c]) / (t2 - t1), a3 = ((t3 - t) * p[2][c] + (t - t2) * p[3][c]) / (t3 - t2)
        const b1 = ((t2 - t) * a1 + (t - t0) * a2) / (t2 - t0), b2 = ((t3 - t) * a2 + (t - t1) * a3) / (t3 - t1)
        return ((t2 - t) * b1 + (t - t1) * b2) / (t2 - t1)
      })
      const l = pts[pts.length - 1]
      if (l) total += Math.hypot(pt[0] - l[0], pt[1] - l[1])
      if (j === 0) at[i] = total
      pts.push([pt[0], pt[1], total])
    }
  }
  const l = pts[pts.length - 1], e = P[P.length - 1]
  total += Math.hypot(e[0] - l[0], e[1] - l[1]); pts.push([...e, total]); at[P.length - 1] = total
  const key = {}
  MAP.route.forEach((r, i) => { if (r.key) key[r.key] = at[i] })
  key.gedrosia = at[MAP.route.findIndex(r => r.key === 'hyphasis') + 5]
  const pos = s => {
    let a = 0, b = pts.length - 1
    s = clamp(s, 0, total)
    while (b - a > 1) { const m = (a + b) >> 1; pts[m][2] <= s ? a = m : b = m }
    const k = clamp((s - pts[a][2]) / (pts[b][2] - pts[a][2] || 1))
    return [lerp(pts[a][0], pts[b][0], k), lerp(pts[a][1], pts[b][1], k)]
  }
  return { pts, key, total, pos }
})()

// ---------------------------------------------------------------- the three kingdoms
export const pieces = (() => {
  const hub = W(MAP.cracks.stem.slice(-2)), stem = flat(MAP.cracks.stem)
  const r = rng(77)
  const jag = line => { // break the smooth line into shards
    const o = [line[0]]
    for (let i = 1; i < line.length; i++) {
      const [ax, ay] = line[i - 1], [bx, by] = line[i], n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 0.7))
      for (let j = 1; j <= n; j++) { const k = j / n, w = j === n ? 0 : 0.22; o.push([lerp(ax, bx, k) + (r() - 0.5) * w, lerp(ay, by, k) + (r() - 0.5) * w]) }
    }
    return o
  }
  const branches = MAP.cracks.branches.map(b => {
    const line = [], src = jag(flat(b))
    for (let i = 0; i < src.length; i++) {
      const d = Math.hypot(...src[i])
      if (d < R - 0.02) { line.push(src[i]); continue }
      const p = src[i - 1], dp = Math.hypot(...p), k = (R - dp) / (d - dp)
      line.push([lerp(p[0], src[i][0], k), lerp(p[1], src[i][1], k)])
      break
    }
    const e = line[line.length - 1], a = Math.atan2(e[1], e[0])
    if (Math.hypot(...e) < R - 0.05) line.push([Math.cos(a) * R, Math.sin(a) * R])
    return { line, a }
  }).sort((p, q) => p.a - q.a)
  const named = { macedonia: W(raw[0]), egypt: W(MAP.labels.find(l => l.id === 'alexandria').at), seleucid: W(MAP.labels.find(l => l.id === 'babylon').at) }
  const list = branches.map((A, i) => {
    const B = branches[(i + 1) % 3], a0 = A.a, a1 = B.a > A.a ? B.a : B.a + TAU
    const poly = [...A.line]
    for (let k = 0; k <= 24; k++) { const a = lerp(a0, a1, k / 24); poly.push([Math.cos(a) * R * 1.4, Math.sin(a) * R * 1.4]) }
    poly.push(...[...B.line].reverse())
    const id = Object.keys(named).find(k => inside(poly, ...named[k])), mid = (a0 + a1) / 2
    return { id, poly, a0, a1, edges: [A.line, B.line], dir: [Math.cos(mid), Math.sin(mid)] }
  })
  return { list, stem: jag(stem), branches: branches.map(b => b.line), hub }
})()
export const pieceAt = (x, z) => Math.max(0, pieces.list.findIndex(p => inside(p.poly, x, z)))

export const u = { uTime: { value: 0 }, uS: { value: 0 }, uRed: { value: 0 }, uData: { value: null }, uPieces: { value: null }, uDim: { value: 0 }, uFocus: { value: new T.Vector4(0, 0, 0, 0) }, uFlash: { value: 0 } }

export function buildWorld(scene, low) {
  const N = low ? 1024 : 1536, px = N / (2 * HALF)
  const cv = document.createElement('canvas')
  cv.width = cv.height = N
  const g = cv.getContext('2d', { willReadFrequently: true })
  const toPx = ([x, y]) => [(x + HALF) * px, (y + HALF) * px]
  const poly = pts => { pts.forEach((p, i) => { const [x, y] = toPx(p); i ? g.lineTo(x, y) : g.moveTo(x, y) }); g.closePath() }
  const paint = f => { g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.fillStyle = g.strokeStyle = '#fff'; g.beginPath(); f(); return g.getImageData(0, 0, N, N).data }
  const land = signed(paint(() => { MAP.land.forEach(r => poly(flat(r.pts))); g.fill('evenodd') }), N)
  const persia = paint(() => { poly(flat(MAP.persia)); g.fill() })
  const home = paint(() => { poly(flat(MAP.home)); g.fill() })
  const conquer = paint(() => {
    poly(flat(MAP.persia)); g.fill(); g.beginPath(); poly(flat(MAP.home)); g.fill(); g.beginPath()
    g.lineWidth = 4.4 * px; g.lineCap = g.lineJoin = 'round'
    route.pts.filter(p => p[2] > route.key.hydaspes - 3 && p[2] < route.key.gedrosia).forEach((p, i) => { const [x, y] = toPx(p); i ? g.lineTo(x, y) : g.moveTo(x, y) })
    g.stroke()
  })

  // When does the army's influence reach each place? Measured in route units.
  const A = 220, arr = new Float32Array(A * A), samp = route.pts.filter((_, i) => i % 8 === 0)
  for (let j = 0; j < A; j++) for (let i = 0; i < A; i++) {
    const x = (i + 0.5) / A * 2 * HALF - HALF, y = (j + 0.5) / A * 2 * HALF - HALF
    let m = 1e9
    for (const p of samp) { const d = Math.hypot(x - p[0], y - p[1]), v = p[2] + Math.max(0, d - 1.1) * 2.4; if (v < m) m = v }
    arr[j * A + i] = Math.min(m + (vn(x * 1.3, y * 1.3) - 0.5) * 2.2, route.total - 4)
  }
  const bil = (a, n, x, y) => { const fx = clamp((x + HALF) / (2 * HALF) * n - 0.5, 0, n - 1.001), fy = clamp((y + HALF) / (2 * HALF) * n - 0.5, 0, n - 1.001), i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, o = j * n + i; return (a[o] * (1 - u) + a[o + 1] * u) * (1 - v) + (a[o + n] * (1 - u) + a[o + n + 1] * u) * v }

  const half = T.DataUtils.toHalfFloat, data = new Uint16Array(N * N * 4)
  for (let j = 0, o = 0; j < N; j++) for (let i = 0; i < N; i++, o++) {
    const x = (i + 0.5) / px - HALF, y = (j + 0.5) / px - HALF
    data[o * 4] = half(clamp(land[o] / px, -50, 50))
    data[o * 4 + 1] = half(bil(arr, A, x, y))
    data[o * 4 + 2] = half(conquer[o * 4] / 255)
    data[o * 4 + 3] = half((persia[o * 4] - home[o * 4]) / 255)
  }
  const tex = u.uData.value = new T.DataTexture(data, N, N, T.RGBAFormat, T.HalfFloatType)
  tex.minFilter = tex.magFilter = T.LinearFilter
  tex.needsUpdate = true

  // ---- relief
  const ridges = MAP.mountains.map(m => ({ pts: flat(m.pts), h: { himalaya: 2.1, hindukush: 1.5, pamir: 1.8, caucasus: 1.25, zagros: 0.95, alborz: 1.1, taurus: 0.8, pontic: 0.75, haemus: 0.55, pindus: 0.5, lebanon: 0.45 }[m.id] || 0.6, w: { himalaya: 1.9, hindukush: 1.4, pamir: 1.6, zagros: 1.25, lebanon: 0.45, pindus: 0.55 }[m.id] || 0.95 }))
  const H = 600, hm = new Float32Array(H * H)
  for (let j = 0; j < H; j++) for (let i = 0; i < H; i++) {
    const x = (i + 0.5) / H * 2 * HALF - HALF, y = (j + 0.5) / H * 2 * HALF - HALF
    if (x * x + y * y > 1100) continue
    const s = bil(land, N, x, y) / px
    if (s <= 0) continue
    let m = 0
    for (const r of ridges) {
      let d = 1e9
      for (let k = 1; k < r.pts.length; k++) {
        const [ax, ay] = r.pts[k - 1], [bx, by] = r.pts[k], dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))
        d = Math.min(d, Math.hypot(ax + t * dx - x, ay + t * dy - y))
      }
      if (d < r.w * 2.4) m = Math.max(m, r.h * Math.exp(-((d / r.w) ** 2) * 1.5))
    }
    const hill = fbm(x * 0.8, y * 0.8, 4) * 0.2, peak = m > 0.02 ? m * (0.25 + ridged(x * 1.15, y * 1.15) * 1.0) : 0
    hm[j * H + i] = smooth(0, 0.14, s) * 0.07 + smooth(0, 1.2, s) * (hill + peak)
  }
  const heightAt = (x, z) => bil(hm, H, x, z)

  const G = low ? 330 : 560, pos = new Float32Array((G + 1) ** 2 * 3), nor = new Float32Array((G + 1) ** 2 * 3), idx = []
  for (let j = 0, o = 0; j <= G; j++) for (let i = 0; i <= G; i++, o++) {
    const x = (i / G - 0.5) * 2 * (R + 0.3), z = (j / G - 0.5) * 2 * (R + 0.3), e = 0.07
    pos.set([x, heightAt(x, z), z], o * 3)
    const nx = heightAt(x - e, z) - heightAt(x + e, z), nz = heightAt(x, z - e) - heightAt(x, z + e), l = Math.hypot(nx, 2 * e, nz)
    nor.set([nx / l, 2 * e / l, nz / l], o * 3)
    if (i < G && j < G && Math.hypot(x + 0.05, z + 0.05) < R + 0.12) { const a = o, b = o + 1, c = o + G + 1, d = c + 1; idx.push(a, c, b, b, c, d) }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(pos, 3))
  geo.setAttribute('normal', new T.BufferAttribute(nor, 3))
  geo.setIndex(idx)

  g.globalCompositeOperation = 'source-over'
  g.fillStyle = '#000'; g.fillRect(0, 0, N, N)
  pieces.list.forEach((p, i) => { g.fillStyle = ['#f00', '#0f0', '#00f'][i]; g.beginPath(); poly(p.poly); g.fill() })
  const pt = u.uPieces.value = new T.CanvasTexture(cv)
  pt.flipY = false; pt.generateMipmaps = false; pt.minFilter = T.LinearFilter

  const terrainMat = which => {
    const m = new T.MeshStandardMaterial({ roughness: 0.85, metalness: 0 })
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u)
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vP; uniform sampler2D uData,uPieces; uniform float uTime,uS,uDim,uFlash; uniform vec4 uFocus;
        float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
        float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
        float fb(vec2 p){return ns(p)*.5+ns(p*2.1+3.)*.27+ns(p*4.3+7.)*.15+ns(p*9.1)*.08;}
        float gSea,gGlow,gCoast; vec2 gGrad;`)
        .replace('#include <color_fragment>', `
        vec2 uvD=(vP.xz+${HALF.toFixed(1)})/${(2 * HALF).toFixed(1)};
        ${which >= 0 ? `if(texture2D(uPieces,uvD).${'rgb'[which]}<.5) discard;` : ''}
        if(dot(vP.xz,vP.xz)>${((R + 0.05) ** 2).toFixed(2)}) discard;
        vec4 D=texture2D(uData,uvD); float px1=${(1 / px).toFixed(5)}/${(2 * HALF).toFixed(1)};
        float e1=px1*1.2;
        gGrad=vec2(texture2D(uData,uvD+vec2(e1,0)).r-texture2D(uData,uvD-vec2(e1,0)).r,texture2D(uData,uvD+vec2(0,e1)).r-texture2D(uData,uvD-vec2(0,e1)).r);
        float aa=max(fwidth(D.r),.0015);
        float landK=smoothstep(-aa,aa,D.r); gSea=1.-landK; gCoast=D.r;
        float gr=fb(vP.xz*3.), fine=ns(vP.xz*46.), brush=ns(vec2(vP.x*2.4+gr*2.,vP.z*26.));
        float up=normalize(cross(dFdx(vP),dFdy(vP))).y; up=abs(up);
        vec3 clay=mix(vec3(.15,.067,.034),vec3(.25,.118,.06),gr);
        clay=mix(clay,vec3(.3,.175,.1),smoothstep(.55,.9,ns(vP.xz*.35+11.))*.45);
        vec3 ember=mix(vec3(.8,.2,.022),vec3(1.,.33,.055),gr), lapis=mix(vec3(.018,.065,.3),vec3(.04,.125,.5),gr);
        float arr=D.g+(ns(vP.xz*2.6)-.5)*1.3+(ns(vP.xz*9.)-.5)*.5, homeK=smoothstep(.4,.6,-D.a), own=smoothstep(.0,.5,uS-arr)*smoothstep(.4,.6,D.b); own=max(own,homeK);
        float persK=smoothstep(.4,.6,D.a);
        vec3 col=mix(clay,lapis,persK); col=mix(col,ember,own);
        col*=.86+.2*brush+.1*fine;
        float rock=smoothstep(.93,.72,up)*smoothstep(.2,.5,vP.y); col=mix(col,col*.42,rock*.75);
        col=mix(col,vec3(.9,.8,.66),smoothstep(.95,1.5,vP.y+gr*.35-.15)*smoothstep(.55,.85,up));
        float front=exp(-pow((uS-arr-.25)*2.2,2.))*smoothstep(.4,.6,D.b)*(1.-homeK)*smoothstep(.5,4.,uS);
        gGlow=front*landK+uFlash*own*landK*.35;
        col*=mix(1.,.5,exp(-max(D.r,0.)*38.));
        // the sea is black glaze; thin clay lines follow the coast like a potter's brush
        float od=-D.r, wob=(ns(vP.xz*1.7+uTime*.06)-.5)*.14;
        float w=fwidth(od)*1.1+.006; float ph=(od+wob-uTime*.022)/.16; float tri=abs(fract(ph)-.5)*.16;
        float lines=smoothstep(w+.007,.004,tri)*exp(-od*2.3)*step(.02,od)*clamp(.018/w,0.,1.);
        vec3 sea=mix(vec3(.0075,.0085,.0115),vec3(.012,.02,.028),fb(vP.xz*.5+uTime*.01));
        sea+=vec3(.45,.2,.085)*lines*.8;
        diffuseColor.rgb=mix(sea,col,landK);
        float foc=smoothstep(uFocus.z,uFocus.z*3.2,distance(vP.xz,uFocus.xy));
        diffuseColor.rgb*=1.-uDim*(.35+.5*foc);`)
        .replace('#include <roughnessmap_fragment>', `float roughnessFactor=mix(.9-.12*fine,.33+.25*lines+uDim*.35,gSea);`)
        .replace('#include <normal_fragment_maps>', `
        vec2 sw=vec2(ns(vP.xz*5.+uTime*.35)-ns(vP.xz*5.+vec2(.35,0)+uTime*.35),ns(vP.zx*5.-uTime*.3)-ns(vP.zx*5.+vec2(.35,0)-uTime*.3));
        vec2 ln=vec2(ns(vP.xz*22.)-ns(vP.xz*22.+vec2(.5,0)),ns(vP.xz*22.)-ns(vP.xz*22.+vec2(0,.5)));
        float bev=exp(-pow((gCoast-.018)/.026,2.))*(1.-gSea);
        vec3 wn=vec3(sw.x,0.,sw.y)*.085*gSea+vec3(ln.x,0.,ln.y)*.16*(1.-gSea)-vec3(gGrad.x,0.,gGrad.y)/max(length(gGrad),1e-4)*bev*.95;
        normal=normalize(normal+mat3(viewMatrix)*wn);`)
        .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=vec3(1.,.36,.07)*gGlow*1.7*(1.-uDim*.8);`)
    }
    m.customProgramCacheKey = () => 'terrain' + which
    return m
  }

  // ---- groups that can drift apart
  const root = new T.Group(); scene.add(root)
  const groups = pieces.list.map(p => { const o = new T.Group(); o.userData = p; root.add(o); return o })
  const whole = new T.Mesh(geo, terrainMat(-1)); whole.receiveShadow = whole.castShadow = true; root.add(whole)
  const parts = groups.map((o, i) => { const m = new T.Mesh(geo, terrainMat(i)); m.receiveShadow = true; m.visible = false; o.add(m); return m })

  // ---- rim with a meander, split in three
  const mc = document.createElement('canvas'); mc.width = 256; mc.height = 128
  const mg = mc.getContext('2d')
  mg.fillStyle = '#b9683a'; mg.fillRect(0, 0, 256, 128)
  mg.strokeStyle = '#17100c'; mg.lineWidth = 15; mg.lineJoin = 'miter'
  mg.beginPath(); [[-10, 107], [26, 107], [26, 26], [206, 26], [206, 84], [88, 84], [88, 58], [152, 58]].forEach(([x, y], i) => i ? mg.lineTo(x, y) : mg.moveTo(x, y)); mg.stroke()
  mg.beginPath(); mg.moveTo(206, 26); mg.moveTo(26, 107); mg.lineTo(266, 107); mg.stroke()
  mg.lineWidth = 5; mg.beginPath(); mg.moveTo(0, 6); mg.lineTo(256, 6); mg.moveTo(0, 124); mg.lineTo(256, 124); mg.stroke()
  const mt = new T.CanvasTexture(mc); mt.wrapS = T.RepeatWrapping; mt.colorSpace = T.SRGBColorSpace; mt.anisotropy = 8
  const meanderMat = new T.MeshStandardMaterial({ map: mt, roughness: 0.45 })
  const glazeMat = new T.MeshStandardMaterial({ color: 0x1c120c, roughness: 0.28, side: T.DoubleSide })
  const bareMat = new T.MeshStandardMaterial({ color: 0xc0703f, roughness: 0.95, side: T.DoubleSide })
  const band = (r0, r1, y0, y1, a0, a1, rep) => { // ring sector in the same angle convention as atan2(z, x)
    const n = Math.max(8, Math.round((a1 - a0) / TAU * 256)), p = [], uv = [], ix = []
    for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n), t = a / TAU * rep; p.push(Math.cos(a) * r0, y0, Math.sin(a) * r0, Math.cos(a) * r1, y1, Math.sin(a) * r1); uv.push(t, 0, t, 1); if (i < n) { const k = i * 2; ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3) } }
    const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(p, 3)); b.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); b.setIndex(ix); b.computeVertexNormals()
    const nn = b.attributes.normal; if (nn.getY(0) < 0 && Math.abs(y1 - y0) < Math.abs(r1 - r0)) { for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; b.setIndex(ix); b.computeVertexNormals() }
    return b
  }
  const profile = [[R - 0.05, -0.1], [R + 0.05, 0.42], [R + 0.25, 0.5], [R + 1.75, 0.62], [R + 1.95, 0.52], [R + 1.9, 0.2], [R - 1, -1.3], [R - 8, -2.5], [R * 0.42, -3], [R * 0.42, -3.7], [0, -3.7]]
  const heightMemo = new Map()
  pieces.list.forEach((p, i) => {
    const gs = []
    for (let k = 1; k < profile.length; k++) { if (k === 3) continue; const [r0, y0] = profile[k - 1], [r1, y1] = profile[k]; gs.push(band(r0, r1, y0, y1, p.a0, p.a1, 100)) }
    const body = new T.Mesh(mergeGeometries(gs), glazeMat); body.receiveShadow = true; groups[i].add(body)
    const top = new T.Mesh(band(profile[2][0], profile[3][0], profile[2][1], profile[3][1], p.a0, p.a1, 100), meanderMat); top.receiveShadow = true; groups[i].add(top)
    // broken clay walls, visible only when the plate is split
    for (const e of p.edges) {
      const q = [], ix = [], a = Math.atan2(e.at(-1)[1], e.at(-1)[0]), line = [...e, [Math.cos(a) * (R + 1.8), Math.sin(a) * (R + 1.8)]]
      line.forEach(([x, z], k) => { const r = Math.hypot(x, z), y = r > R + 0.1 ? 0.55 : heightAt(x, z), b = r > R + 0.1 ? 0.1 : lerp(-3, -1, smooth(R * 0.42, R, r)); q.push(x, y, z, x, b, z); if (k) ix.push(k * 2 - 2, k * 2 - 1, k * 2, k * 2, k * 2 - 1, k * 2 + 1) })
      const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(q, 3)); b.setIndex(ix); b.computeVertexNormals()
      const w = new T.Mesh(b, bareMat); w.visible = false; w.userData.wall = true; groups[i].add(w)
    }
  })

  // ---- ribbons: rivers and the trail
  const ribbon = (pts, width, lift, s0 = 0) => {
    const p = [], uv = [], ix = []
    let s = s0
    pts.forEach(([x, z], i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, w = typeof width === 'function' ? width(i / (pts.length - 1)) : width
      if (i) s += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1])
      const nx = -dz / l * w, nz = dx / l * w, y = Math.max(heightAt(x, z), heightAt(x + nx, z + nz), heightAt(x - nx, z - nz)) + lift
      p.push(x + nx, y, z + nz, x - nx, y, z - nz); uv.push(s, 0, s, 1)
      if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k, k - 1, k + 1) }
    })
    const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(p, 3)); b.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); b.setIndex(ix)
    return b
  }
  const dense = (pts, step = 0.09) => { const o = [pts[0]]; for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [c, d] = pts[i], n = Math.max(1, Math.ceil(Math.hypot(c - a, d - b) / step)); for (let j = 1; j <= n; j++) o.push([lerp(a, c, j / n), lerp(b, d, j / n)]) } return o }
  const riverMat = new T.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, side: T.DoubleSide,
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 v;uniform float uTime,uDim;void main(){float e=1.-abs(v.y-.5)*2.;float f=pow(.5+.5*sin(v.x*9.-uTime*2.2),12.);gl_FragColor=vec4(mix(vec3(.012,.016,.022),vec3(.2,.3,.42),f*.6*smoothstep(.2,1.,e))*(1.-uDim*.6),smoothstep(0.,.45,e)*.95);}',
  })
  const riverGeo = [[], [], []]
  for (const r of MAP.rivers) {
    const pts = dense(flat(r.pts)).filter(([x, z]) => Math.hypot(x, z) < R - 0.1)
    if (pts.length < 2) continue
    const m = pts[pts.length >> 1]
    riverGeo[pieceAt(...m)].push(ribbon(pts, ['nile', 'indus', 'euphrates', 'tigris', 'ganges'].includes(r.id) ? 0.05 : 0.034, 0.018))
  }
  riverGeo.forEach((gs, i) => { if (gs.length) { const m = new T.Mesh(mergeGeometries(gs), riverMat); m.renderOrder = 1; groups[i].add(m) } })

  const trailMat = new T.ShaderMaterial({
    uniforms: { ...u, uFade: { value: 1 }, uWide: { value: 1 } }, transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6,
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;uniform float uTime,uS,uFade;void main(){float d=uS-v.x;float e=1.-abs(v.y-.5)*2.;if(d<0.){float dot=step(.5,fract(v.x*2.4))*smoothstep(.3,.6,e)*smoothstep(-7.,-1.,d);gl_FragColor=vec4(vec3(.9,.78,.6),dot*.34*uFade);return;}
      float head=exp(-d*.55);vec3 c=mix(vec3(.95,.78,.52),vec3(2.4,1.5,.7),head);gl_FragColor=vec4(c,smoothstep(0.,.35,e)*uFade*mix(.82,1.,head));}`,
  })
  const trail = new T.Mesh(ribbon(route.pts, 0.05, 0.045), trailMat); trail.renderOrder = 2; root.add(trail)

  // ---- crack lines that run before the split
  const crackMat = new T.ShaderMaterial({
    uniforms: { uK: { value: 0 } }, transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -8,
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 v;uniform float uK;void main(){if(v.x>uK)discard;float e=1.-abs(v.y-.5)*2.;float h=exp(-(uK-v.x)*1.4);gl_FragColor=vec4(mix(vec3(.006,.004,.003),vec3(3.,1.3,.4),h),smoothstep(0.,.5,e));}',
  })
  const stemLen = pieces.stem.reduce((s, p, i, a) => i ? s + Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) : 0, 0)
  const crack = new T.Group(); root.add(crack)
  crack.add(new T.Mesh(ribbon(dense(pieces.stem), k => 0.02 + k * 0.05, 0.05), crackMat))
  pieces.branches.forEach(b => crack.add(new T.Mesh(ribbon(dense(b), 0.08, 0.05, stemLen), crackMat)))
  crack.children.forEach(m => { m.renderOrder = 3 })
  const crackLen = stemLen + Math.max(...pieces.branches.map(b => b.reduce((s, p, i, a) => i ? s + Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) : 0, 0)))

  // ---- trees and towns
  const rand = rng(21), trees = { cypress: [[], [], []], olive: [[], [], []], palm: [[], [], []] }
  const nile = MAP.rivers.filter(r => ['nile', 'euphrates', 'tigris', 'indus', 'shatt'].includes(r.id)).flatMap(r => flat(r.pts))
  for (let t = 0, n = 0; t < 60000 && n < (low ? 900 : 2300); t++) {
    const a = rand() * TAU, r = Math.sqrt(rand()) * (R - 0.4), x = Math.cos(a) * r, z = Math.sin(a) * r
    const h = heightAt(x, z), s = bil(land, N, x, z) / px
    if (s < 0.12 || h > 0.75) continue
    const wet = nile.some(p => Math.hypot(p[0] - x, p[1] - z) < 0.28)
    if (!wet && (z > -2.4 - x * 0.02 && x < 17 && !(s < 0.9 && z < -0.5))) continue
    if (!wet && fbm(x * 0.5 + 40, z * 0.5, 3) < 0.47) continue
    if (route.pts.some((p, i) => i % 3 === 0 && Math.hypot(p[0] - x, p[1] - z) < 0.16)) continue
    const kind = wet && z > -1 ? 'palm' : rand() < 0.5 ? 'cypress' : 'olive'
    trees[kind][pieceAt(x, z)].push([x, h - 0.02, z, rand() * TAU, (0.3 + rand() * 0.25) * (kind === 'olive' ? 0.95 : 0.8)]); n++
  }
  for (const k in trees) trees[k].forEach((l, i) => l.length && place(groups[i], k, l))
  const towns = [[], [], []], temples = [[], [], []], cities = {}
  for (const l of MAP.labels.filter(l => l.kind === 'city')) {
    const [x, z] = W(l.at), i = pieceAt(x, z)
    cities[l.id] = { x, z, y: heightAt(x, z), piece: i }
    temples[i].push([x, heightAt(x, z), z, 0.4, 0.3])
    for (let k = 0; k < 9; k++) { const a = k / 9 * TAU + 0.3, r = 0.26 + (k % 3) * 0.08, hx = x + Math.cos(a) * r, hz = z + Math.sin(a) * r; if (bil(land, N, hx, hz) > 0.4) towns[i].push([hx, heightAt(hx, hz) - 0.005, hz, a, 0.42 + (k % 2) * 0.2]) }
  }
  towns.forEach((l, i) => l.length && place(groups[i], 'house', l)); temples.forEach((l, i) => l.length && place(groups[i], 'temple', l))

  // ---- the marching army
  const army = new T.Group(); root.add(army)
  const riders = new Troop(army, 'rider', 4), king = new Troop(army, 'king', 1), foot = new Troop(army, 'hoplite', 18)
  king.add(0, 0); for (let i = 0; i < 4; i++) riders.add(0, 0); for (let i = 0; i < 18; i++) foot.add(0, 0)
  const slots = [[king.units[0], 0, 0], ...riders.units.map((m, i) => [m, 0.5 + (i >> 1) * 0.5, (i % 2 ? 1 : -1) * 0.19]), ...foot.units.map((m, i) => [m, 1.55 + (i / 3 | 0) * 0.26, (i % 3 - 1) * 0.22])]
  const light = new Lamp(0xffb063, 0, 7, 1.8); army.add(light)
  const updateArmy = (s, scale, dt) => {
    for (const [m, back, off] of slots) {
      const t = Math.max(0, s - back * scale), p = route.pos(t), n = route.pos(t + 0.12), b = route.pos(Math.max(0, t - 0.12)), dx = n[0] - b[0], dz = n[1] - b[1], l = Math.hypot(dx, dz) || 1
      const extra = s < back * scale ? back * scale - s : 0
      m.x = p[0] - dz / l * off * scale - dx / l * extra; m.z = p[1] + dx / l * off * scale - dz / l * extra
      m.y = heightAt(m.x, m.z) + 0.02; m.s = scale
      const goal = Math.atan2(dx, dz); let d = (goal - m.yaw + PI) % TAU; if (d < 0) d += TAU; m.yaw += (d - PI) * Math.min(1, dt * 9)
      stride(m, dt, 11 / scale)
    }
    king.sync(); riders.sync(); foot.sync()
    const k = king.units[0]; light.position.set(k.x, k.y + 0.9 * scale, k.z); light.distance = 5 * scale + 1
  }

  return {
    root, groups, whole, heightAt, cities, trail, trailMat, crack, crackMat, crackLen, army, king: king.units[0], light, updateArmy, meanderMat, glazeMat,
    landAt: (x, z) => bil(land, N, x, z) / px,
    split(k) { // 0 whole, 1 three kingdoms apart
      const on = k > 0.001
      whole.visible = !on; crack.visible = !on || k < 0.02
      parts.forEach(m => { m.visible = on })
      groups.forEach((o, i) => {
        const p = o.userData, e = o.userData.lift || 0
        o.children.forEach(c => { if (c.userData.wall) c.visible = on })
        o.position.set(p.dir[0] * k * 3.6, e * 2.4 - k * 0.3 * (i + 1), p.dir[1] * k * 3.6)
        o.rotation.set(p.dir[1] * k * 0.05, 0, -p.dir[0] * k * 0.05)
      })
    },
  }
}
