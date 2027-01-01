import { A_DAY } from './world'

/** A driving day runs from eight in the morning to six in the evening. */
const STARTS = 8, HOURS = 10
/** The date and time the truck has covered this many kilometres, rounded to five minutes. */
export function when(leaves: Date, km: number): Date {
  const day = Math.floor(km / A_DAY + 1e-9), min = Math.round((((km - day * A_DAY) / A_DAY) * HOURS * 60) / 5) * 5
  return new Date(leaves.getFullYear(), leaves.getMonth(), leaves.getDate() + day, STARTS, Math.max(0, min))
}
const pad = (n: number) => String(n).padStart(2, '0'), DAYS = 'Sun Mon Tue Wed Thu Fri Sat'.split(' '), MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
export const short = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()]}`
export const date = (d: Date) => `${DAYS[d.getDay()]} ${short(d)}`
export const time = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`
/** What a date field reads and writes. */
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const parse = (s: string): Date | null => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null }
/** The first day a truck can still leave: today only until it would be on its way. */
export const earliest = () => (new Date().getHours() < STARTS ? new Date() : tomorrow())
export const tomorrow = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) }
