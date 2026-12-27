/** Springs and number drums. No DOM in here. */
export type Spring = { x: number; v: number }
export const spring = (x = 0): Spring => ({ x, v: 0 })
/** Moves a spring toward `to`. `w` is stiffness in rad/s, `z` damping (1 = no overshoot). Stable for any frame length. */
export function step(s: Spring, to: number, w: number, z: number, dt: number) {
  for (let n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n; n--; ) { s.v += (w * w * (to - s.x) - 2 * z * w * s.v) * h; s.x += s.v * h }
  if (Math.abs(to - s.x) < 1e-4 && Math.abs(s.v) < 1e-3) { s.x = to; s.v = 0 }
}
/** Drum targets for a whole number: how many digits each drum has turned in total, ones first. Counting turns rather than digits means 9 to 0 rolls on, never back. */
export const drums = (n: number, places: number) => Array.from({ length: places }, (_, k) => Math.floor((n + 1e-6) / 10 ** k))
export const clamp = (x: number, a = 0, b = 100) => Math.min(b, Math.max(a, x))
/** Where a flick comes to rest, in percent. */
export const throwTo = (x: number, v: number) => clamp(x + v * 0.14)

/** The finale, in seconds after reaching 100: the light falls inward, holds its breath, then goes. */
export const BANG = 1.15
const FALL = 1
export function nova(t: number) {
  if (t < 0) return { fall: 0, age: -1 }
  if (t < BANG) return { fall: Math.min(1, t / FALL) ** 3, age: -1 }
  return { fall: Math.exp(-(t - BANG) * 7), age: t - BANG }
}
