/** Small sounds for the game only: dry ticks, one note higher for every hit in a row. Nothing plays until you press Play. */
let ctx: AudioContext | undefined, out: GainNode, hiss: AudioBuffer, on = true
try { on = localStorage.getItem('headroom-sound') !== 'off' } catch { /* private window */ }
export const isOn = () => on
export function setOn(v: boolean) { on = v; try { localStorage.setItem('headroom-sound', v ? 'on' : 'off') } catch { /* private window */ } }
function wake() {
  if (!on || typeof AudioContext === 'undefined') return
  if (!ctx) { ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = 0.32; out.connect(ctx.destination); hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1 }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}
function env(c: AudioContext, vol: number, len: number, at: number) { const g = c.createGain(), t = c.currentTime + at; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + len); g.connect(out); return g }
function tone(from: number, to: number, len: number, vol: number, at = 0, type: OscillatorType = 'sine') { const c = wake(); if (!c) return; const o = c.createOscillator(), t = c.currentTime + at; o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len); o.connect(env(c, vol, len, at)); o.start(t); o.stop(t + len + 0.02) }
function noise(freq: number, q: number, len: number, vol: number, at = 0) { const c = wake(); if (!c) return; const b = c.createBufferSource(), f = c.createBiquadFilter(), t = c.currentTime + at; b.buffer = hiss; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; b.connect(f).connect(env(c, vol, len, at)); b.start(t, Math.random() * 0.8); b.stop(t + len + 0.02) }
const note = (n: number) => 262 * 2 ** (([0, 2, 4, 7, 9][((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12)
export const play = {
  bat: () => { tone(210, 150, 0.09, 0.5); noise(1800, 1.2, 0.03, 0.25) },
  serve: () => tone(240, 520, 0.14, 0.4),
  crack: (n: number) => { const f = note(Math.min(n, 14)); tone(f, f, 0.22, 0.34, 0, 'triangle'); noise(3200, 0.9, 0.05, 0.35) },
  keep: () => { tone(1240, 1180, 0.05, 0.14); noise(5200, 4, 0.03, 0.18) },
  go: (n: number) => { const f = note(Math.min(n, 12)); tone(f, f, 0.5, 0.26, 0.02); tone(f * 1.5, f * 1.5, 0.6, 0.2, 0.07); noise(1400, 0.5, 0.35, 0.3) },
  miss: () => tone(230, 92, 0.34, 0.4),
  won: () => [0, 2, 4, 5, 7].forEach((n, k) => { const f = note(n); tone(f, f, 0.9, 0.24, 0.12 + k * 0.085) }),
}
