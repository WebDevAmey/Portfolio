// Small soft sounds, made on the spot. Silent until someone turns them on.
let ctx: AudioContext | null = null, out: GainNode, hiss: AudioBuffer, on = false, last = 0
export function setSound(v: boolean) {
  on = v; if (!v) return
  if (!ctx) { ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = 0.5; out.connect(ctx.destination); hiss = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1 }
  void ctx.resume()
}
const tone = (f: number, to: number, time: number, vol: number, wait = 0, type: OscillatorType = 'sine') => { const c = ctx!, t = c.currentTime + wait, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + time); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + time); o.connect(g).connect(out); o.start(t); o.stop(t + time + 0.02) }
const puff = (f: number, q: number, time: number, vol: number, wait = 0) => { const c = ctx!, t = c.currentTime + wait, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = hiss; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + time); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * 0.2); s.stop(t + time) }
const r = (a: number, b: number) => a + (b - a) * Math.random()
const CUES: Record<string, () => void> = {
  step: () => { puff(r(260, 340), 1.2, 0.07, 0.35); tone(r(120, 140), 80, 0.06, 0.12) }, click: () => { puff(r(2600, 3300), 5, 0.035, 0.32); tone(r(1500, 1750), 1200, 0.03, 0.05) },
  pop: () => { tone(r(280, 330), 760, 0.09, 0.3); puff(900, 1, 0.04, 0.12) }, bigpop: () => { tone(190, 980, 0.16, 0.42); puff(700, 0.7, 0.2, 0.25) }, land: () => { puff(220, 0.8, 0.12, 0.4); tone(130, 70, 0.1, 0.16) }, thud: () => { puff(150, 0.7, 0.2, 0.8); tone(110, 50, 0.18, 0.35) },
  crack: () => { for (let i = 0; i < 4; i++) puff(r(3000, 5200), 3, 0.025, 0.3, i * r(0.03, 0.06)) }, chirp: () => { const f = r(2500, 3200); tone(f, f * 1.35, 0.06, 0.09); tone(f * 1.2, f * 0.9, 0.07, 0.07, 0.09) }, cluck: () => { for (let i = 0; i < 3; i++) tone(r(520, 600), 340, 0.07, 0.14, i * 0.13, 'triangle') },
  boing: () => { tone(120, 420, 0.1, 0.35); tone(420, 210, 0.26, 0.25, 0.09); puff(300, 0.8, 0.14, 0.4) }, woof: () => { tone(330, 150, 0.11, 0.3, 0, 'triangle'); puff(600, 1, 0.08, 0.2) }, whirr: () => { for (let i = 0; i < 9; i++) puff(700 + i * 140, 2, 0.05, 0.16, i * 0.06) }, hush: () => puff(420, 0.6, 0.45, 0.18), purr: () => { for (let i = 0; i < 16; i++) puff(130, 1.5, 0.045, 0.45, i * 0.045) },
}
export function play(name: string) { if (!on || !ctx || ctx.state !== 'running') return; const n = performance.now(); if (n - last < 28) return; last = n; CUES[name]?.() }
