// Small soft sounds, made on the spot. Silent until someone turns them on.
let ctx: AudioContext | null = null, out: GainNode, hiss: AudioBuffer, wax: AudioBuffer, on = false, side = 1, pace = 0.14
const last = new Map<string, number>()
export function setSound(v: boolean) {
  on = v; if (!v) return
  if (!ctx) { ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = 0.5; out.connect(ctx.destination); hiss = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; wax = grain(ctx) }
  void ctx.resume()
}
/** Two seconds of wax dragged over paper at an even speed: thousands of tiny catches on the grain, each a dull tick, over a soft rub. */
function grain(c: BaseAudioContext) {
  const rate = c.sampleRate, n = rate * 2, b = c.createBuffer(1, n, rate), d = b.getChannelData(0); let low = 0, body = 0
  for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; low += (w - low) * 0.22; body += (low - body) * 0.03; d[i] = (low - body) * 0.34 }
  for (let k = 0; k < 2600; k++) {
    const at = Math.floor(Math.random() * n), f = 620 * 2 ** (Math.random() * 1.9), loud = 0.05 + 0.42 * Math.random() ** 5, fade = 0.0009 + Math.random() * 0.0022, len = Math.floor(fade * 6 * rate), turn = Math.random() * 6.28
    for (let i = 0; i < len; i++) d[(at + i) % n] += Math.sin((6.283 * f * i) / rate + turn) * Math.exp(-i / rate / fade) * loud * Math.min(1, i / 12)
  }
  let top = 0; for (const x of d) top = Math.max(top, Math.abs(x)); for (let i = 0; i < n; i++) d[i] /= top
  return b
}
/** One stroke: slow at the turn, quick in the middle, so the pitch and the loudness swell together. */
const rub = (time: number, vol: number, speed = 1, wait = 0) => {
  const c = ctx!, t = c.currentTime + wait, s = c.createBufferSource(), dull = c.createBiquadFilter(), box = c.createBiquadFilter(), g = c.createGain(), pan = c.createStereoPanner(), N = 24, swell = (f: (k: number) => number) => Float32Array.from({ length: N }, (_, i) => f(Math.sin((Math.PI * i) / (N - 1))))
  s.buffer = wax; s.loop = true; side = -side; s.playbackRate.setValueCurveAtTime(swell((k) => speed * (0.62 + 0.5 * k) * (side > 0 ? 1.05 : 0.95)), t, time)
  dull.type = 'lowpass'; dull.frequency.setValueCurveAtTime(swell((k) => 1900 + 4300 * k), t, time); box.type = 'peaking'; box.frequency.value = 430; box.Q.value = 0.9; box.gain.value = 7 // the table under the paper
  g.gain.setValueCurveAtTime(swell((k) => vol * k ** 0.55), t, time); pan.pan.value = side * 0.12
  s.connect(dull).connect(box).connect(g).connect(pan).connect(out); s.start(t, Math.random() * 1.6); s.stop(t + time)
}
const tone = (f: number, to: number, time: number, vol: number, wait = 0, type: OscillatorType = 'sine') => { const c = ctx!, t = c.currentTime + wait, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + time); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + time); o.connect(g).connect(out); o.start(t); o.stop(t + time + 0.02) }
const puff = (f: number, q: number, time: number, vol: number, wait = 0) => { const c = ctx!, t = c.currentTime + wait, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = hiss; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + time); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * 0.2); s.stop(t + time) }
const r = (a: number, b: number) => a + (b - a) * Math.random()
const CUES: Record<string, () => void> = {
  splash: () => { puff(1500, 0.7, 0.2, 0.3); tone(r(300, 360), 820, 0.1, 0.12, 0.02) }, plip: () => tone(r(700, 900), 1500, 0.07, 0.14), flop: () => { puff(260, 0.8, 0.12, 0.5); tone(r(150, 175), 85, 0.11, 0.2) }, bigflop: () => { puff(200, 0.7, 0.2, 0.8); tone(140, 60, 0.18, 0.32) },
  hey: () => { tone(620, 940, 0.09, 0.16); tone(700, 1150, 0.11, 0.16, 0.13) }, rustle: () => puff(r(900, 1300), 0.9, 0.08, 0.14), squeak: () => { const f = r(620, 780); tone(f, f * 1.7, 0.08, 0.2); tone(f * 1.5, f * 1.1, 0.08, 0.12, 0.07) },
  creak: () => { puff(r(2100, 2900), 9, 0.05, 0.16); tone(r(240, 300), 210, 0.05, 0.03, 0, 'sawtooth') }, clink: () => { tone(2350, 2300, 0.28, 0.07); tone(3520, 3480, 0.18, 0.04) }, snore: () => { for (let i = 0; i < 12; i++) puff(150 + i * 5, 1.4, 0.07, 0.16, i * 0.07); tone(760, 380, 0.5, 0.03, 1.1) },
  scratch: () => { rub(pace, r(0.85, 1.05), 1.02 + (0.12 - pace) * 1.6); tone(r(165, 200), 120, 0.035, 0.045) }, doodle: () => rub(0.56, 0.62, 0.8), tear: () => { for (let i = 0; i < 9; i++) puff(r(1800, 4200), 1.6, 0.022, r(0.06, 0.17), i * 0.013) }, gulp: () => tone(320, 130, 0.12, 0.25), pop: () => { tone(240, 900, 0.12, 0.35); puff(800, 0.7, 0.14, 0.2) },
  peel: () => { rub(0.86, 0.5, 0.6); for (let i = 0; i < 34; i++) { const u = i / 34; tone(r(260, 420) + u * 320, 150 + u * 160, 0.022, r(0.03, 0.09), u * 0.8 + r(0, 0.015)); if (i % 2) puff(r(900, 1900), 2.2, 0.018, 0.12, u * 0.8) } }, boing: () => tone(180, 440, 0.13, 0.22), land: () => { puff(240, 0.8, 0.08, 0.3); tone(170, 110, 0.07, 0.14) }, thud: () => { puff(170, 0.7, 0.18, 0.7); tone(120, 55, 0.16, 0.3) }, tada: () => [523, 659, 784].forEach((f, i) => tone(f, f, 0.32, 0.09, 0.05 + i * 0.075, 'triangle')),
}
/** A stroke sounds for as long as the last one took. */
export function play(name: string) { if (!on || !ctx || ctx.state !== 'running') return; const n = performance.now(); const gap = (n - (last.get(name) ?? 0)) / 1000; if (gap < (name === 'scratch' ? 0.03 : 0.045)) return; if (name === 'scratch') pace = gap > 0.4 ? 0.15 : Math.min(0.24, Math.max(0.055, gap * 1.12)); last.set(name, n); CUES[name]?.() }
