export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

// ---- stay: January 2027 starts on a Friday; weeks start on Monday
export const LEAD = 4, DAYS = 31, TAKEN = [19, 22]
export type Spot = { x: number; row: number }
/** Where day `p` sits (fractions run along the thread), in cells. */
export function spot(p: number): Spot {
  const d = Math.floor(p), f = p - d, i = d - 1 + LEAD, col = i % 7, row = Math.floor(i / 7)
  return col === 6 && f >= 0.5 ? { x: f - 0.5, row: row + 1 } : { x: col + 0.5 + f, row }
}
export const dayAt = (x: number, row: number) => clamp(row * 7 + clamp(x, 0, 7) - 0.5 - LEAD + 1, 1, DAYS)
/** The thread cannot cross somebody else's booking. */
export const reach = (from: number, p: number) => (from <= TAKEN[0] ? Math.min(p, TAKEN[0]) : Math.max(p, TAKEN[1]))
export const isTaken = (d: number) => d > TAKEN[0] && d < TAKEN[1]
export const rate = (d: number) => ([4, 5].includes((d - 1 + LEAD) % 7) ? 340 : 260) // Friday and Saturday nights cost more
export const price = (a: number, b: number, extra = 0) => { let t = 0; for (let d = a; d < b; d++) t += rate(d) + extra; return t }
