/** A plucked string, made from scratch: a burst of noise fed back through a short delay that softens it each time round. */
let ctx: AudioContext | null = null, on = false
const notes = [196, 220, 246.94, 293.66, 329.63, 392, 440, 493.88, 587.33, 659.25], made = new Map<number, AudioBuffer>()
export const setSound = (to: boolean) => { on = to; if (to) { ctx ??= new AudioContext(); void ctx.resume() } }
function string(c: AudioContext, hz: number) {
  const had = made.get(hz); if (had) return had
  const sr = c.sampleRate, n = Math.round(sr * 1.3), b = c.createBuffer(1, n, sr), o = b.getChannelData(0), p = Math.round(sr / hz), r = new Float32Array(p); let low = 0
  for (let i = 0; i < p; i++) { low += (Math.random() * 2 - 1 - low) * 0.42; r[i] = low }
  for (let i = 0; i < n; i++) { const k = i % p; o[i] = r[k] * (1 - i / n); r[k] = (r[k] + r[(k + 1) % p]) * 0.4975 }
  made.set(hz, b); return b
}
export function pluck(at: number, force: number) {
  if (!on || !ctx) return
  const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(); s.buffer = string(ctx, notes[Math.min(notes.length - 1, Math.floor(at * notes.length))])
  f.type = 'lowpass'; f.frequency.value = 1200 + force * 3200; g.gain.value = 0.1 + force * 0.3; s.connect(f).connect(g).connect(ctx.destination); s.start()
}
/** The knock of a button reaching the bottom, or a lighter one as it comes back up. */
export function tap(force: number) {
  if (!on || !ctx) return
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(force > 0.7 ? 190 : 320, t); o.frequency.exponentialRampToValueAtTime(force > 0.7 ? 70 : 170, t + 0.05)
  g.gain.setValueAtTime(0.32 * force, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.08); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.09)
}
