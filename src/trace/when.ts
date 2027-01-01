const pad = (n: number) => String(n).padStart(2, '0'), DAYS = 'Sun Mon Tue Wed Thu Fri Sat'.split(' '), MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
/** A driving day runs from eight in the morning to six in the evening. */
export const STARTS = 8, HOURS = 10
export const short = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()]}`
export const date = (d: Date) => `${DAYS[d.getDay()]} ${short(d)}`
export const time = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const tomorrow = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) }
/** The first day a truck can still leave: today only until it would be on its way. */
export const earliest = () => (new Date().getHours() < STARTS ? new Date() : tomorrow())
