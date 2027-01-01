/** Days are counted as whole numbers from 1 January 1970, so clocks changing can never lose or double one. */
export const num = (d: Date) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5)
export const day = (n: number) => new Date(1970, 0, 1 + n)
/** Weeks start on Monday and are numbered without a break, so every month is a window on one long calendar. */
export const row = (n: number) => Math.floor((n + 3) / 7)
export const col = (n: number) => n + 3 - row(n) * 7
export const at = (r: number, c: number) => r * 7 + c - 3
/** Months are counted from year zero. */
export const month = (n: number) => { const d = day(n); return d.getFullYear() * 12 + d.getMonth() }
export const first = (m: number) => num(new Date(Math.floor(m / 12), m % 12, 1))
/** The same day some months away, or the last one that month has. */
export const jump = (n: number, by: number) => { const m = month(n) + by; return Math.min(first(m) + day(n).getDate() - 1, first(m + 1) - 1) }

/** The month to show for a round: the one it leaves in, or the next if only that one has room for the way home as well. */
export const whole = (n: number, days: number, rows: number) => { const m = month(n); return row(n + days - 1) >= row(first(m)) + rows && row(n) >= row(first(m + 1)) ? m + 1 : m }

export type Spot = { n: number; dx: number; dy: number; r: number }
const FULL = 16.5, BEAD = 5.5, SIDE = [[13.5, 13.5], [13.5, -13.5], [-13.5, 13.5], [-13.5, -13.5]]
/** Where the leaving day and each delivery sit. The first one on a day fills it, the others hang on its corner as beads. */
export function spots(start: number, days: number, drops: { day: number }[]): Spot[] {
  const seen = new Map<number, number>(), home = days - 1
  return [0, ...drops.map((d) => d.day)].map((d) => { const k = seen.get(d) ?? 0; seen.set(d, k + 1); return k ? { n: start + d, dx: SIDE[(k - 1) % 4][0], dy: SIDE[(k - 1) % 4][1], r: BEAD } : { n: start + d, dx: 0, dy: 0, r: d === home ? 13 : FULL } })
}
const DAY = new Intl.DateTimeFormat('en-GB', { weekday: 'long' }), MONTH = new Intl.DateTimeFormat('en-GB', { month: 'long' })
export const title = (m: number) => `${MONTH.format(day(first(m)))} ${Math.floor(m / 12)}`
/** What a screen reader says for a day. */
export function says(n: number, start: number, days: number, drops: { day: number; name: string }[]): string {
  const d = day(n), k = n - start, names = drops.filter((x) => x.day === k).map((x) => x.name), what = [k === 0 && 'leaves', names.length && `delivers ${names.join(' and ')}`, k === days - 1 && 'home', k > 0 && k < days - 1 && !names.length && 'on the road'].filter(Boolean)
  return [`${DAY.format(d)} ${d.getDate()} ${MONTH.format(d)}`, ...what].join(', ')
}
