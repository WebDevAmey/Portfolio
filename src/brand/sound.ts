let c: AudioContext | null = null, nb: AudioBuffer | null = null
export const warm = () => { try { c ??= new AudioContext(); if (c.state === 'suspended') void c.resume() } catch { /* sound is optional */ } return c }
/** Filtered noise: the frequency can slide, and `flutter` chops it into a rasp. */
const hiss = (at: number, len: number, f0: number, f1: number, vol: number, q = 1, flutter = 0) => {
  const x = warm(); if (!x) return
  if (!nb) { nb = x.createBuffer(1, x.sampleRate * 2, x.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1 }
  const s = x.createBufferSource(), f = x.createBiquadFilter(), g = x.createGain(), t = x.currentTime + at
  s.buffer = nb; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len)
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, len / 4)); if (len > 0.3) g.gain.setValueAtTime(vol, t + len * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  if (flutter) { const l = x.createOscillator(), lg = x.createGain(); l.type = 'sawtooth'; l.frequency.setValueAtTime(flutter, t); l.frequency.linearRampToValueAtTime(flutter * 1.7, t + len); lg.gain.value = vol * 0.5; l.connect(lg).connect(g.gain); l.start(t); l.stop(t + len * 0.8) }
  s.connect(f).connect(g).connect(x.destination); s.start(t, Math.random()); s.stop(t + len)
}
const tone = (at: number, f0: number, f1: number, len: number, vol: number, type: OscillatorType = 'sine') => { const x = warm(); if (!x) return; const o = x.createOscillator(), g = x.createGain(), t = x.currentTime + at; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(x.destination); o.start(t); o.stop(t + len) }
export const sounds = {
  peel: () => hiss(0, 0.82, 1500, 3400, 0.2, 1.1, 46), snip: () => { hiss(0, 0.05, 4200, 2600, 0.5, 1.2); tone(0, 190, 90, 0.07, 0.12) },
  beep: () => tone(0, 2050, 2050, 0.11, 0.05, 'square'), done: () => { tone(0, 1480, 1480, 0.08, 0.05); tone(0.09, 1980, 1980, 0.16, 0.05) },
  latch: () => { hiss(0, 0.03, 2600, 1800, 0.5, 2); tone(0, 310, 240, 0.09, 0.08) }, slam: () => { hiss(0, 0.05, 700, 420, 0.4, 1); tone(0, 168, 120, 0.12, 0.12); tone(0, 640, 610, 0.16, 0.022) },
  power: () => { tone(0, 95, 48, 0.16, 0.3); hiss(0.01, 0.4, 5200, 2600, 0.05, 0.7); tone(0.02, 5200, 8800, 0.5, 0.006) }, tudum: () => { tone(0, 88, 54, 0.26, 0.4); tone(0.19, 80, 44, 0.6, 0.45); hiss(0, 0.04, 300, 160, 0.3); hiss(0.19, 0.06, 260, 130, 0.3) },
  squash: () => hiss(0, 0.3, 420, 900, 0.22, 0.7), pop: () => { tone(0, 210, 520, 0.09, 0.2); hiss(0, 0.04, 1400, 900, 0.16) },
  whoosh: () => hiss(0, 0.26, 700, 1900, 0.08, 0.8), tap: () => { hiss(0, 0.04, 1500, 700, 0.45, 1); tone(0, 230, 130, 0.07, 0.14) },
}
