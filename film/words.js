// Flat words, the lesson's real controls and the pointer, drawn over the picture.
import { clamp, lerp, smooth, inOut } from '../src3d/kit.js'
import { route } from '../src3d/world.js'
import { SCENES, CHAPTERS, CH_AT, at } from './plan.js'
export const sprites = window.SPRITES = {}
const BONE = '#f3e5cc'
// words come into focus one after another, then stand still
const line = (c, text, x, y, size, t, t0, t1, { weight = 700, step = 0.07, align = 'left', track = -0.015 } = {}) => {
  if (t < t0 || t > t1 + 0.35) return
  c.save(); c.font = `${weight} ${size}px Geologica`; c.letterSpacing = `${size * track}px`; c.textBaseline = 'alphabetic'; c.fillStyle = BONE; c.shadowColor = 'rgba(10,6,3,.75)'; c.shadowBlur = size * 0.5; c.shadowOffsetY = size * 0.03
  const words = text.split(' '), sp = c.measureText(' ').width, w = words.map(s => c.measureText(s).width), total = w.reduce((a, b) => a + b, 0) + sp * (words.length - 1)
  let px = align === 'center' ? x - total / 2 : x
  words.forEach((s, i) => {
    const a = smooth(0, 0.2, t - t0 - i * step), b = smooth(0, 0.2, t - t1 - i * 0.015), o = a * (1 - b)
    if (o > 0.003) { const bl = (1 - a) * size * 0.16 + b * size * 0.14; c.globalAlpha = o; c.filter = bl > 0.3 ? `blur(${bl.toFixed(1)}px)` : 'none'; c.fillText(s, px, y) }
    px += w[i] + sp
  })
  c.restore()
}
const scrim = (c, w, h, k) => { if (k < 0.01) return; const g = c.createLinearGradient(0, 0, w * 0.6, 0); g.addColorStop(0, `rgba(12,8,5,${0.72 * k})`); g.addColorStop(1, 'rgba(12,8,5,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h) }
const during = (t, a, b, i = 0.25, o = 0.25) => smooth(a, a + i, t) * (1 - smooth(b, b + o, t))

const cursor = (c, x, y, s, press) => {
  c.save(); c.translate(x, y); c.scale(s * (1 - press * 0.16), s * (1 - press * 0.16)); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 14; c.shadowOffsetY = 5
  c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 17.2); c.lineTo(4.1, 13.5); c.lineTo(6.9, 19.9); c.lineTo(9.9, 18.6); c.lineTo(7.2, 12.4); c.lineTo(12.6, 12.1); c.closePath()
  c.fillStyle = '#fff'; c.fill(); c.shadowColor = 'transparent'; c.lineWidth = 1.3; c.lineJoin = 'round'; c.strokeStyle = '#15100c'; c.stroke(); c.restore()
}
// a real piece of the lesson's interface, photographed at every position of its slider
const ui = (c, name, v, x, y, scale, k, panel = true, crop = 1) => {
  const s = sprites[name]; if (!s || k < 0.004) return null
  const im = s.frames[Math.round(clamp(v) * (s.frames.length - 1))], w = im.width / s.dpr * scale * crop, h = im.height / s.dpr * scale, y1 = y + (1 - k) * 30
  c.save(); c.globalAlpha = clamp(k)
  if (panel) { c.fillStyle = 'rgba(18,12,8,.76)'; c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 40; c.beginPath(); c.roundRect(x - 26 * scale, y1 - 20 * scale, w + 52 * scale, h + 40 * scale, 22 * scale); c.fill(); c.shadowColor = 'transparent' }
  c.drawImage(im, 0, 0, im.width * crop, im.height, x, y1, w, h); c.restore()
  return { at: (fx, fy) => [x + fx * w, y1 + fy * h] }
}
const knob = (r, name, v) => { const s = sprites[name]; return r.at(lerp(s.k0, s.k1, v), s.ky) }
const hand = (c, t, t0, t1, t2, p, from, stay) => {
  const a = inOut(clamp((t - t0) / (t1 - t0))), off = stay ? 0 : smooth(0, 0.35, t - t2 - 0.15), press = smooth(t1, t1 + 0.07, t) * (1 - smooth(t2, t2 + 0.1, t))
  if (t < t0 || off >= 1) return
  c.save(); c.globalAlpha = 1 - off; cursor(c, lerp(from[0], p[0], a) - 4, lerp(from[1], p[1], a) - 2, 3.6, press); c.restore()
}


// the list of contents: 4 chapters, 12 scenes. It starts big, then stays on top and shows where we are
const contents = (c, t, w, L) => {
  const k = inOut(clamp((t - 15.3) / 0.7)), out = 1 - smooth(60, 60.4, t); if (t < CH_AT[0] - 0.1 || out < 0.01) return
  const y = lerp(905, 54, k), H = lerp(16, 8, k), big = 36, gap = 8, wide = 44, one = (w - 2 * L - 11 * gap - 3 * (wide - gap)) / 12; let x = L, n = 0
  if (k > 0.5) { const g = c.createLinearGradient(0, 0, 0, 190); g.addColorStop(0, `rgba(12,8,5,${0.88 * (k * 2 - 1) * out})`); g.addColorStop(1, 'rgba(12,8,5,0)'); c.fillStyle = g; c.fillRect(0, 0, w, 190) }
  CHAPTERS.forEach(([name, len], i) => {
    const on = smooth(0, 0.3, t - CH_AT[i]), x0 = x, a = SCENES[n].a, b = SCENES[n + len - 1].b, live = t < 15.6 ? 1 : lerp(0.5, 1, smooth(a - 0.15, a + 0.15, t) * (1 - smooth(b - 0.1, b + 0.2, t)))
    for (let j = 0; j < len; j++, n++) {
      const s = SCENES[n], p = clamp((t - s.a) / (s.b - s.a)), up = smooth(0, 0.25, t - CH_AT[i] - j * 0.13)
      c.globalAlpha = up * out; c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 10
      c.fillStyle = t < 15.6 ? BONE : 'rgba(243,229,204,.34)'; c.beginPath(); c.roundRect(x, y + (1 - up) * 24, one, H, H / 2); c.fill(); c.shadowBlur = 0
      if (p > 0) { c.fillStyle = p < 1 ? '#ff9a45' : 'rgba(243,229,204,.9)'; c.beginPath(); c.roundRect(x, y, Math.max(H, one * p), H, H / 2); c.fill() }
      x += one + gap
    }
    x += wide - gap
    c.globalAlpha = on * live * out; c.fillStyle = BONE; c.shadowColor = 'rgba(10,6,3,.8)'; c.shadowBlur = 14; c.font = `700 ${lerp(big, 29, k)}px Geologica`; c.letterSpacing = '-0.3px'; c.fillText(name, x0, y + lerp(62, 46, k)); c.shadowBlur = 0
  })
  c.globalAlpha = 1
}
// a name that stands on a place of the map
const tag = (c, p, text, k, size = 40, dot = true) => {
  if (k < 0.01) return
  c.save(); c.globalAlpha = k; c.font = `800 ${size}px Geologica`; c.letterSpacing = '-0.5px'; c.textAlign = 'center'; c.fillStyle = '#fff6e4'; c.shadowColor = 'rgba(10,6,3,.9)'; c.shadowBlur = 16
  const y = p[1] - 70 - (1 - k) * 20; c.fillText(text, p[0], y); if (dot) { c.strokeStyle = '#fff6e4'; c.lineWidth = 3; c.beginPath(); c.moveTo(p[0], y + 16); c.lineTo(p[0], p[1]); c.stroke(); c.beginPath(); c.arc(p[0], p[1], 6, 0, 7); c.fill() }
  c.restore()
}

export function drawWords(c, t, W, H, curves, project, ST) {
  const u = H / 1080, w = W / u, h = 1080, L = 110; c.save(); c.scale(u, u)
  const low = (k, top = 560) => { if (k < 0.01) return; const g = c.createLinearGradient(0, top, 0, h); g.addColorStop(0, 'rgba(12,8,5,0)'); g.addColorStop(0.6, `rgba(12,8,5,${0.62 * k})`); g.addColorStop(1, `rgba(12,8,5,${0.82 * k})`); c.fillStyle = g; c.fillRect(0, top, w, h - top) }
  // 1. what this is
  low(during(t, -1, 15.2), 620)
  line(c, 'The story of Alexander the Great,', w / 2, 890, 76, t + 0.6, 0.15, 4.3, { align: 'center', weight: 800, track: -0.025 })
  line(c, 'as a 3D world you can play', w / 2, 985, 76, t, 2.0, 3.75, { align: 'center', weight: 800, track: -0.025 })
  // 2. what it is about
  line(c, 'At 20, he ruled this.', w / 2, 960, 84, t, 4.15, 5.8, { align: 'center', weight: 800, track: -0.025 })
  line(c, 'At 30, he ruled all of this.', w / 2, 960, 84, t, 6.5, 9.6, { align: 'center', weight: 800, track: -0.025 })
  const p0 = route.pos(0.02), pe = route.pos(route.key.hyphasis)
  tag(c, project(p0[0], 0.8, p0[1]), 'Macedonia', during(t, 4.4, 6.2)); tag(c, project(-2, 0.4, -2.5), 'Persian Empire', during(t, 4.8, 6.5, 0.25, 0.3), 60, false)
  tag(c, project(p0[0], 0.8, p0[1]), 'Greece', during(t, 8.4, 11.3)); tag(c, project(pe[0], 0.8, pe[1]), 'India', during(t, 8.8, 11.3))
  line(c, 'How did he do it?', w / 2, 960, 84, t, 10.0, 11.6, { align: 'center', weight: 800, track: -0.025 })
  // 3. what is inside
  line(c, 'Play 12 scenes and find out', w / 2, 845, 76, t, 12.0, 15.0, { align: 'center', weight: 800, track: -0.025 })
  contents(c, t, w, L)

  // 4. every scene: where we are, what you do, why it matters
  const s = t >= 16 && t < 60 ? at(t) : null
  if (s) {
    const a = s.a + (s.late || 0.12), e = s.b - 0.3; low(during(t, a - 0.1, e, 0.3, 0.3))
    line(c, s.place, L, 862, 36, t, a, e, { weight: 600, step: 0.03 })
    line(c, s.act, L, 938, 70, t, a + 0.08, s.to ?? e, { weight: 800, step: 0.05, track: -0.025 }); line(c, s.why, L, 1004, 46, t, s.w, s.to ?? e, { weight: 600, step: 0.04 })
    if (s.act2) { line(c, s.act2, L, 938, 70, t, s.a2, e, { weight: 800, step: 0.05, track: -0.025 }); if (s.why2) line(c, s.why2, L, 1004, 46, t, s.w2, e, { weight: 600, step: 0.04 }) }
  }

  // 5. the end of it, and what is left to decide
  low(during(t, 60, 61.9), 620); line(c, 'Then his empire broke apart.', w / 2, 960, 84, t, 60.2, 61.7, { align: 'center', weight: 800, track: -0.025 })
  const ask = during(t, 62, 65.75, 0.4, 0.3); if (ask > 0.01) { c.fillStyle = `rgba(12,8,5,${0.66 * ask})`; c.fillRect(0, 0, w, h) }
  line(c, 'Was he really “the Great”?', w / 2, 270, 112, t, 62.05, 65.7, { align: 'center', weight: 800, track: -0.03 })
  ui(c, 'good', 0, 230, 400, 1.75, during(t, 62.9, 65.7)); ui(c, 'bad', 0, 1010, 400, 1.75, during(t, 63.5, 65.7))
  line(c, 'Play it and decide for yourself.', w / 2, 950, 70, t, 64.2, 65.7, { align: 'center', weight: 800, track: -0.025 })
  scrim(c, w, h, smooth(65.8, 66.4, t))
  line(c, 'Alexander', L, 450, 150, t, 66.0, 99, { weight: 800, track: -0.035 }); line(c, 'the Great', L, 590, 150, t, 66.12, 99, { weight: 800, track: -0.035 })
  line(c, 'A 3D story you play in your browser', L, 676, 44, t, 66.6, 99, { weight: 600, step: 0.05 })

  // the real controls, and a hand on them
  let r; const X = w - 790, off = [w - 120, 1130]
  const slider = (name, v, a, b, g0, g1, g2) => { if ((r = ui(c, name, v, X, 862, 1.75, during(t, a, b, 0.2, 0.2)))) hand(c, t, g0, g1, g2, knob(r, name, v), off) }
  const button = (name, crop, y, a, b, taps, spot) => { const k = during(t, a, b, 0.2, 0.2); if (!(r = ui(c, name, 0, w - 136 - 686 * crop, y, 1.75, k, true, crop))) return; const n = taps.findIndex(q => t < q + 0.3), q = taps[n < 0 ? taps.length - 1 : n], f = r.at(...(Array.isArray(spot[0]) ? spot[n < 0 ? spot.length - 1 : n] : spot)), from = n > 0 ? r.at(...(Array.isArray(spot[0]) ? spot[n - 1] : spot)) : off; hand(c, t, n > 0 ? taps[n - 1] + 0.3 : a, q, q + 0.12, f, from, n >= 0 && n < taps.length - 1) }
  slider('turn', curves.horse(t) / 360, 16.15, 19.5, 16.25, 16.7, 17.55)
  slider('charge', curves.charge(t), 20.2, 21.75, 20.15, 20.4, 21.6)
  button('knot', 0.56, 790, 22.15, 25.2, [22.55, 23.35, 24.2], [[0.5, 0.25], [0.5, 0.25], [0.7, 0.78]])
  slider('field', curves.field(t), 26.4, 29.6, 26.35, 26.7, 27.75)
  slider('siege', curves.siege(t), 30.5, 33.6, 30.45, 30.75, 33.5)
  button('city', 0.58, 890, 34.15, 35.2, [34.6], [0.42, 0.6])
  const good = t > 38.15 ? 0 : 1, k = during(t, 36.1, 40.1, 0.2)
  if ((r = ui(c, 'plan', good, X, 862, 1.75, k))) { hand(c, t, 36.05, 36.3, 36.42, r.at(0.25, 0.7), off); hand(c, t, 37.7, 38.08, 38.22, r.at(0.75, 0.7), off) }
  slider('night', curves.night(t), 43.4, 45.6, 43.4, 43.75, 45.5)
  if ((r = ui(c, 'cross', t > 47.55 ? 0 : 1, X, 846, 1.75, during(t, 47.05, 48.5)))) hand(c, t, 47.1, 47.5, 47.62, r.at(0.75, 0.7), off)
  button('go', 0.345, 890, 50.15, 52.4, [50.5, 51.05, 51.6], [0.6, 0.65])
  slider('days', curves.days(t), 53.3, 55.6, 53.3, 53.6, 55.5)
  const tap = smooth(69.3, 69.36, t) * (1 - smooth(69.44, 69.62, t))
  if ((r = ui(c, 'start', 0, L + 4 * tap, 742 + 2 * tap, 1.7 * (1 - 0.05 * tap), smooth(67.0, 67.35, t), false))) hand(c, t, 68.4, 69.3, 69.44, r.at(0.68, 0.62), [980, 1110], true)
  c.restore()
}
