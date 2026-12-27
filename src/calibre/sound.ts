let ctx: AudioContext | null = null, noise: AudioBuffer | null = null
/** Browsers only allow sound after a press, so setting an alarm also wakes the speaker for later. */
export function wake() { try { ctx ??= new AudioContext(); if (ctx.state === 'suspended') void ctx.resume() } catch { /* sound is optional */ } return ctx }

/** A dry mechanical click. Lower and longer for the crown seating or the case turning over. */
export function click(freq = 3400, len = 0.018, gain = 0.09) {
  const c = wake()
  if (!c) return
  if (!noise) { noise = c.createBuffer(1, 4410, 44100); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1 }
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime
  s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 5
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  s.connect(f).connect(g).connect(c.destination); s.start(t); s.stop(t + len)
}

/** One stroke of a repeater gong. `n` counts strokes: it starts soft and grows. */
export function strike(n: number) {
  const c = wake()
  if (!c || c.state !== 'running') return
  const t = c.currentTime, vol = Math.min(0.2, 0.035 + n * 0.014), base = n % 2 ? 783.99 : 1046.5
  for (const [ratio, amp, len] of [[1, 1, 1.9], [2.01, 0.42, 1.1], [2.98, 0.2, 0.7], [5.4, 0.09, 0.25]]) {
    const o = c.createOscillator(), g = c.createGain()
    o.frequency.value = base * ratio
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * amp, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + len)
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + len)
  }
}

/** A steady beat that keeps going when the tab is in the background, where page timers are slowed down. */
export function beat(ms: number, fn: () => void) {
  try {
    const url = URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${ms})`], { type: 'text/javascript' })), w = new Worker(url)
    w.onmessage = fn; URL.revokeObjectURL(url)
    return () => w.terminate()
  } catch { const t = setInterval(fn, ms); return () => clearInterval(t) }
}
