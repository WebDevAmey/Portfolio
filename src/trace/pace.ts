import { HOURS, STARTS } from './when'
import { A_DAY, ease, through, type Way } from './world'

/** How fast the truck goes at every kilometre of the round, and so what time it is there.
    It slows for the towns it drives through, stops for deliveries and for the night, and covers 450 km in each ten hour day. */
export const LIMIT = 80, STEP = 2.5
export class Pace {
  /** Speed in km/h, and driving hours since the start of that day, one for each step. */
  speeds: number[] = []; private hours: number[] = []; top = 0
  constructor(legs: Way[], public km: number) {
    const slow: [number, number, number][] = []; let sum = 0
    for (const w of legs) { slow.push([sum, 16, 14]); for (const p of through(w)) slow.push([sum + w.km * p.part, 19, 24]); sum += w.km } slow.push([km, 16, 14])
    for (let d = A_DAY; d < km; d += A_DAY) slow.push([d, 9, 14])
    const wave = (x: number) => 61 + 6 * Math.sin(x / 31) + 4.5 * Math.sin(x / 11.3 + 1) + 2.6 * Math.sin(x / 4.7 + 2), n = Math.ceil(km / STEP), raw = Array.from({ length: n + 1 }, (_, i) => { const x = i * STEP; let v = wave(x); for (const [at, wide, low] of slow) { const g = Math.abs(x - at); if (g < wide) v = Math.min(v, low + (wave(x) - low) * ease(0, 1, g / wide)) } return Math.max(2, v) })
    // Every full day is stretched or squeezed a little, so it takes exactly ten hours.
    const per = A_DAY / STEP; let k = 1; for (let a = 0; a < n; a += per) { const b = Math.min(n, a + per); let t = 0; for (let i = a; i < b; i++) t += STEP / ((raw[i] + raw[i + 1]) / 2); if (b - a === per) k = t / HOURS; let h = 0; for (let i = a; i < b; i++) { this.speeds[i] = raw[i] * k; this.hours[i] = h; h += STEP / (((raw[i] + raw[i + 1]) / 2) * k) } this.hours[n + 1] = h } this.speeds[n] = raw[n] * k; this.top = Math.max(...this.speeds)
  }
  speed(km: number) { const x = Math.max(0, Math.min(this.km, km)) / STEP, i = Math.floor(x), a = this.speeds[i], b = this.speeds[i + 1] ?? a; return a + (b - a) * (x - i) }
  /** The date and time there, to five minutes. */
  when(leaves: Date, km: number): Date {
    const day = Math.floor(km / A_DAY + 1e-9), x = km / STEP, i = Math.min(this.speeds.length - 1, Math.floor(x + 1e-9)), a = this.hours[i] ?? this.hours.at(-1)!, end = (i + 1) % (A_DAY / STEP) === 0 ? HOURS : this.hours[i + 1] ?? this.hours.at(-1)!, h = a + (Math.max(a, end) - a) * (x - i)
    return new Date(leaves.getFullYear(), leaves.getMonth(), leaves.getDate() + day, STARTS, Math.round((h * 60) / 5) * 5)
  }
}
