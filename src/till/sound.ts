let c: AudioContext | null = null, nb: AudioBuffer | null = null
const ctx = () => { try { c ??= new AudioContext(); if (c.state === 'suspended') void c.resume() } catch { /* sound is optional */ } return c }
const noise = (at: number, len: number, freq: number, vol: number, to = freq, q = 1.2) => {
  const x = ctx(); if (!x) return
  if (!nb) { nb = x.createBuffer(1, x.sampleRate, x.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1 }
  const s = x.createBufferSource(), f = x.createBiquadFilter(), g = x.createGain(), t = x.currentTime + at
  s.buffer = nb; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + len)
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(f).connect(g).connect(x.destination); s.start(t, Math.random() * 0.4); s.stop(t + len)
}
const tone = (at: number, len: number, freq: number, vol = 0.05) => {
  const x = ctx(); if (!x) return
  const o = x.createOscillator(), g = x.createGain(), t = x.currentTime + at
  o.type = 'triangle'; o.frequency.value = freq; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.setValueAtTime(vol, t + len - 0.02); g.gain.linearRampToValueAtTime(0, t + len); o.connect(g).connect(x.destination); o.start(t); o.stop(t + len)
}
/** Opening the speaker takes a moment, so do it when a hand comes near, not in the middle of a movement. */
export const warm = () => void ctx()
export const sounds = {
  key: () => { noise(0, 0.025, 1800, 0.34); tone(0, 0.045, 1250, 0.02) },
  insert: () => { noise(0, 0.12, 700, 0.35, 1500); noise(0.1, 0.035, 2600, 0.3) },
  ok: () => { tone(0, 0.11, 1318, 0.04); tone(0.14, 0.24, 1760, 0.04) },
  no: () => { tone(0, 0.16, 330, 0.045); tone(0.2, 0.28, 262, 0.045) },
  line: () => { noise(0, 0.055, 1500, 0.34, 1900, 3); noise(0.06, 0.012, 3200, 0.2) },
  rip: () => { noise(0, 0.26, 1500, 0.42, 5200, 0.7); for (let i = 0; i < 9; i++) noise(i * 0.022, 0.014, 2400 + i * 260, 0.3) },
}
