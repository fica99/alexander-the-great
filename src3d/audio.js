// All sound is synthesised: a quiet lyre over a drone, effects and weather.
export function createAudio() {
  let ac, out, wet, on = true, next = 0, step = 0, beat = 0
  const beds = {}, level = { fire: 0, rain: 0, wind: 0 }, scale = [146.83, 155.56, 185, 196, 220, 233.08, 261.63, 293.66, 311.13, 369.99]
  const tune = [0, 2, 4, 3, 2, 1, 0, -1, 4, 5, 4, 7, 6, 4, -1, 2, 3, 2, 1, 0, -1, -1]
  let noise
  const start = () => {
    if (ac) { ac.resume(); return }
    const A = window.AudioContext || window.webkitAudioContext
    if (!A) return
    ac = new A(); out = ac.createGain(); out.gain.value = on ? 0.8 : 0
    const comp = ac.createDynamicsCompressor(); out.connect(comp).connect(ac.destination)
    noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    const ir = ac.createBuffer(2, ac.sampleRate * 2.6, ac.sampleRate); for (let c = 0; c < 2; c++) { const b = ir.getChannelData(c); for (let i = 0; i < b.length; i++) b[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / b.length, 3) }
    const rev = ac.createConvolver(); rev.buffer = ir; wet = ac.createGain(); wet.gain.value = 0.5; wet.connect(rev).connect(out)
    for (const [f, g] of [[73.42, 0.035], [110, 0.018], [73.9, 0.03]]) { const o = ac.createOscillator(), l = ac.createBiquadFilter(), v = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = f; l.type = 'lowpass'; l.frequency.value = 260; v.gain.value = g; o.connect(l).connect(v).connect(out); v.connect(wet); o.start() }
    for (const [k, type, f, q] of [['fire', 'bandpass', 700, 0.4], ['rain', 'highpass', 1500, 0.3], ['wind', 'bandpass', 420, 0.9]]) { const s = ac.createBufferSource(), l = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = noise; s.loop = true; l.type = type; l.frequency.value = f; l.Q.value = q; v.gain.value = 0; s.connect(l).connect(v).connect(out); s.start(); beds[k] = v }
    next = ac.currentTime + 0.4
  }
  const env = (v, t, peak, dur, at = 0.004) => { v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(peak, t + at); v.gain.exponentialRampToValueAtTime(0.0001, t + dur) }
  const tone = (f, t, dur, peak, type = 'triangle', to = f) => { const o = ac.createOscillator(), v = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + dur); env(v, t, peak, dur); o.connect(v); v.connect(out); v.connect(wet); o.start(t); o.stop(t + dur + 0.05) }
  const hiss = (t, dur, peak, type, f0, f1 = f0, at = 0.01) => { const s = ac.createBufferSource(), l = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = noise; l.type = type; l.Q.value = 0.8; l.frequency.setValueAtTime(f0, t); l.frequency.exponentialRampToValueAtTime(f1, t + dur); env(v, t, peak, dur, at); s.connect(l).connect(v); v.connect(out); v.connect(wet); s.start(t, Math.random() * 1.5, dur + 0.05) }
  const pluck = (f, t, p = 0.1) => { tone(f, t, 1.9, p, 'triangle'); tone(f * 2.003, t, 0.9, p * 0.35, 'sine'); tone(f * 3.01, t, 0.35, p * 0.16, 'sine') }
  const fx = {
    drum: t => { tone(120, t, 0.45, 0.5, 'sine', 46); hiss(t, 0.09, 0.16, 'lowpass', 900) },
    whoosh: t => hiss(t, 1.3, 0.14, 'bandpass', 220, 1100, 0.5),
    open: t => { hiss(t, 0.7, 0.1, 'lowpass', 300, 900, 0.25); [0, 4, 7].forEach((n, i) => pluck(scale[n], t + 0.18 + i * 0.09, 0.09)) },
    win: t => [2, 4, 7, 9].forEach((n, i) => pluck(scale[n], t + i * 0.11, 0.13)),
    cut: t => { hiss(t, 0.28, 0.5, 'bandpass', 1400, 5200, 0.03); tone(1860, t + 0.1, 1.2, 0.07, 'sine'); tone(2790, t + 0.1, 0.8, 0.04, 'sine'); tone(95, t + 0.14, 0.5, 0.5, 'sine', 40) },
    creak: t => { for (let i = 0; i < 5; i++) tone(170 + Math.random() * 60, t + i * 0.16, 0.13, 0.05, 'sawtooth', 130) },
    block: t => { tone(330 + Math.random() * 180, t, 0.09, 0.07, 'square', 190); hiss(t, 0.05, 0.05, 'lowpass', 1500) },
    charge: t => { tone(220, t, 0.9, 0.06, 'sawtooth', 224); tone(330, t + 0.22, 0.9, 0.06, 'sawtooth', 333) },
    thunder: t => { hiss(t + 0.25, 2.8, 0.75, 'lowpass', 300, 60, 0.07); hiss(t + 0.2, 0.25, 0.2, 'lowpass', 2400, 300) },
    crack: t => { for (let i = 0; i < 9; i++) hiss(t + i * 0.28 + Math.random() * 0.12, 0.12, 0.4, 'bandpass', 700 + Math.random() * 1900, 300); tone(60, t + 2.6, 2, 0.6, 'sine', 28) },
  }
  return {
    start,
    get on() { return on },
    toggle() { on = !on; start(); if (out) out.gain.setTargetAtTime(on ? 0.8 : 0, ac.currentTime, 0.08); return on },
    play(k) { if (ac && on && ac.state === 'running') fx[k]?.(ac.currentTime + 0.01) },
    set(k, v) { level[k] = Math.max(level[k], v) },
    quiet(hidden) { if (ac) hidden ? ac.suspend() : ac.resume() },
    tick(dt, marching) {
      if (!ac || ac.state !== 'running') return
      for (const k in beds) { beds[k].gain.setTargetAtTime(level[k] * { fire: 0.2, rain: 0.13, wind: 0.2 }[k], ac.currentTime, 0.25); level[k] = 0 }
      if (marching) { beat -= dt; if (beat < 0) { beat += 0.52; if (on) fx.drum(ac.currentTime + 0.01) } } else beat = 0.1
      while (next < ac.currentTime + 0.25) { const n = tune[step++ % tune.length]; if (n >= 0 && on) { pluck(scale[n], next, 0.055); if (step % 6 === 1) pluck(scale[n] / 2, next, 0.06) } next += 0.46 }
      if (next < ac.currentTime - 1) next = ac.currentTime
    },
  }
}
