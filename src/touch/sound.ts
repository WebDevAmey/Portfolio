let ctx: AudioContext | undefined, out: GainNode, hiss: AudioBuffer, on = true
try { on = localStorage.getItem('touch-sound') !== 'off' } catch { /* private window */ }
export const isOn = () => on
export function setOn(v: boolean) { on = v; try { localStorage.setItem('touch-sound', v ? 'on' : 'off') } catch { /* private window */ } }
function wake() {
  if (!on || typeof AudioContext === 'undefined') return
  if (!ctx) {
    ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = .5; out.connect(ctx.destination)
    hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}
function env(c: AudioContext, vol: number, len: number, at: number) { const g = c.createGain(), t = c.currentTime + at; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + len); g.connect(out); return g }
export function tone(from: number, to: number, len: number, vol: number, at = 0, type: OscillatorType = 'sine') {
  const c = wake(); if (!c) return
  const o = c.createOscillator(), t = c.currentTime + at; o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len); o.connect(env(c, vol, len, at)); o.start(t); o.stop(t + len + .02)
}
export function noise(freq: number, q: number, len: number, vol: number, at = 0) {
  const c = wake(); if (!c) return
  const b = c.createBufferSource(), f = c.createBiquadFilter(), t = c.currentTime + at; b.buffer = hiss; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; b.connect(f).connect(env(c, vol, len, at)); b.start(t, Math.random() * .8); b.stop(t + len + .02)
}
let last = 0
/** Brushing sounds, no more often than the ear can tell apart. */
export function rub(fn: () => void, gap = 45) { const n = performance.now(); if (n - last > gap) { last = n; fn() } }
