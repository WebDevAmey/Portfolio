let ctx: AudioContext | null = null
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26]

/** A soft wooden pluck. `step` walks up a pentatonic scale, low is late, high is early. */
export function pluck(step: number, gain = 0.05, at = 0, base = 392) {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    const t = ctx.currentTime + at, f = base * 2 ** (SCALE[Math.max(0, Math.min(11, step))] / 12)
    for (const [mult, vol, len] of [[1, 1, 0.34], [3.01, 0.22, 0.08]]) {
      const o = ctx.createOscillator(), g = ctx.createGain()
      o.type = 'sine'; o.frequency.value = f * mult
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain * vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + len)
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len + 0.02)
    }
  } catch { /* sound is optional */ }
}
export const chord = (steps: number[], gap = 0.07) => steps.forEach((s, i) => pluck(s, 0.045, i * gap))
