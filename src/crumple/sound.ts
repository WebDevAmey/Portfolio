let c: AudioContext | null = null, nb: AudioBuffer | null = null
/** Opening the speaker takes a moment, so do it when a hand comes near. */
export const warm = () => { try { c ??= new AudioContext(); if (c.state === 'suspended') void c.resume() } catch { /* sound is optional */ } return c }
const noise = (at: number, len: number, freq: number, vol: number, q = 1.4) => {
  const x = warm(); if (!x) return
  if (!nb) { nb = x.createBuffer(1, x.sampleRate, x.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1 }
  const s = x.createBufferSource(), f = x.createBiquadFilter(), g = x.createGain(), t = x.currentTime + at
  s.buffer = nb; f.type = 'bandpass'; f.Q.value = q; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(f).connect(g).connect(x.destination); s.start(t, Math.random() * 0.5); s.stop(t + len)
}
const ring = (at: number, freq: number, len: number, vol: number) => { const x = warm(); if (!x) return; const o = x.createOscillator(), g = x.createGain(), t = x.currentTime + at; o.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(x.destination); o.start(t); o.stop(t + len) }
export const sounds = {
  /** Paper: a handful of tiny snaps, denser and lower as the ball gets tight. */
  crunch: (k: number) => { for (let i = 0; i < 9 + k * 9; i++) noise(Math.random() ** 1.5 * 0.15, 0.006 + Math.random() * 0.022, 1500 + Math.random() * 4200 * (1.15 - k * 0.5), 0.1 + Math.random() * 0.24) },
  unfold: () => { for (let i = 0; i < 22; i++) noise(Math.random() * 0.34, 0.006 + Math.random() * 0.016, 2600 + Math.random() * 4000, 0.05 + Math.random() * 0.13) },
  land: () => { ring(0, 128, 0.12, 0.2); noise(0, 0.07, 520, 0.4) },
  lid: () => { for (const [f, l, v] of [[417, 0.3, 0.06], [1073, 0.24, 0.05], [1689, 0.16, 0.035], [2741, 0.09, 0.025]]) { ring(0, f, l, v); ring(0.085, f * 1.004, l * 0.6, v * 0.35) } noise(0, 0.025, 3000, 0.3) },
}
