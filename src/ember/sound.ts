import { BANG } from './motion'
let ctx: AudioContext | undefined, playing: GainNode | undefined
/** An indrawn breath, a deep soft hit, then a few high notes settling. */
function nova() {
  if (!ctx) return
  const c = ctx, t = c.currentTime, hit = t + BANG, out = c.createGain(); out.gain.value = 0.5; out.connect(c.destination); playing = out
  const noise = c.createBufferSource(), buf = c.createBuffer(1, c.sampleRate * 5, c.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const band = c.createBiquadFilter(), ng = c.createGain(); noise.buffer = buf; band.type = 'lowpass'; noise.connect(band).connect(ng).connect(out)
  band.frequency.setValueAtTime(160, t); band.frequency.exponentialRampToValueAtTime(2600, hit - 0.15); band.frequency.setValueAtTime(3200, hit); band.frequency.exponentialRampToValueAtTime(90, hit + 2.6)
  ng.gain.setValueAtTime(0.0001, t); ng.gain.exponentialRampToValueAtTime(0.09, hit - 0.16); ng.gain.linearRampToValueAtTime(0, hit - 0.1); ng.gain.setValueAtTime(0, hit); ng.gain.linearRampToValueAtTime(0.3, hit + 0.012); ng.gain.exponentialRampToValueAtTime(0.0001, hit + 2.8)
  noise.start(t); noise.stop(hit + 3)
  const tone = (at: number, from: number, to: number, slide: number, level: number, last: number) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + slide); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(level, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + last); o.connect(g).connect(out); o.start(at); o.stop(at + last) }
  tone(hit, 120, 34, 0.5, 0.75, 1.9)
  ;[659.3, 987.8, 1318.5, 1975.5, 1480].forEach((f, i) => tone(hit + 0.35 + i * 0.13, f, f, 0.1, 0.035, 2))
}
export const sounds = {
  /** Browsers only allow sound after the person has touched the page, so call this from a press or key. */
  wake() { ctx ??= new AudioContext(); void ctx.resume() },
  nova,
  /** Cuts the finale short. */
  hush() { if (ctx) playing?.gain.setTargetAtTime(0, ctx.currentTime, 0.06) },
}
