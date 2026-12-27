export const COLS = 6, ROWS = 4, CELL = 80, W = COLS * CELL, H = ROWS * CELL
/** A block of squares: columns c0 to c1 and rows r0 to r1, ends not included. */
export type Block = { c0: number; c1: number; r0: number; r1: number }
export type Groove = { up: boolean; at: number }
export const whole: Block = { c0: 0, c1: COLS, r0: 0, r1: ROWS }
export const squares = (b: Block) => (b.c1 - b.c0) * (b.r1 - b.r0)
export const holds = (a: Block, b: Block) => a.c0 <= b.c0 && a.c1 >= b.c1 && a.r0 <= b.r0 && a.r1 >= b.r1
export const snap = (b: Block, g: Groove): [Block, Block] => (g.up ? [{ ...b, c1: g.at }, { ...b, c0: g.at }] : [{ ...b, r1: g.at }, { ...b, r0: g.at }])
/** The groove nearest to a point on the bar, if the block can break there. Across, only the middle one gives, which leaves room for names. */
export function nearest(b: Block, x: number, y: number, reach = 46): Groove | null {
  const c = Math.round(x / CELL), r = ROWS / 2, dx = c > b.c0 && c < b.c1 ? Math.abs(x - c * CELL) : 1e9, dy = r > b.r0 && r < b.r1 ? Math.abs(y - r * CELL) : 1e9
  return Math.min(dx, dy) > reach ? null : dx <= dy ? { up: true, at: c } : { up: false, at: r }
}
/** The breaks that share the bar evenly, in order. */
export const evenly: Record<number, Groove[]> = { 2: [{ up: true, at: 3 }], 3: [{ up: true, at: 2 }, { up: true, at: 4 }], 4: [{ up: true, at: 3 }, { up: false, at: 2 }], 6: [{ up: true, at: 2 }, { up: true, at: 4 }, { up: false, at: 2 }] }
/** Cents for each block. They always add up to the total: spare cents go to whoever lost most to rounding. */
export function shares(total: number, sizes: number[]): number[] {
  const all = sizes.reduce((a, b) => a + b, 0), exact = sizes.map((s) => (total * s) / all), out = exact.map(Math.floor); let left = total - out.reduce((a, b) => a + b, 0)
  for (const i of exact.map((e, i) => [e - out[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map((v) => v[1])) if (left-- > 0) out[i]++
  return out
}
export const money = (c: number) => `$${(c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
