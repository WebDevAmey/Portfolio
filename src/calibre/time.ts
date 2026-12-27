/* Hours since midnight on the day of `now`, so 32 is 8 AM tomorrow. */
export const STEP = 1 / 12 // five minutes
export const midnight = (now: Date) => new Date(now.getFullYear(), now.getMonth(), now.getDate())
export const hourOf = (d: Date) => d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600
export const toDate = (now: Date, h: number) => { const d = midnight(now); d.setHours(0, 0, Math.round(h * 3600)); return d }
export const snap = (h: number) => Math.round(h / STEP) * STEP

export function day(d: Date, now: Date) {
  const n = Math.round((+midnight(d) - +midnight(now)) / 864e5)
  if (n <= 0) return d.getHours() >= 18 ? 'Tonight' : 'Today'
  if (n === 1) return 'Tomorrow'
  return d.toLocaleDateString('en-US', n < 7 ? { weekday: 'long' } : { weekday: 'short', month: 'short', day: 'numeric' })
}
export const clock = (d: Date) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\u202f/g, ' ')
export function until(h: number) {
  if (h < 1 / 60) return `in ${Math.max(0, Math.round(h * 3600))} sec`
  const m = Math.round(h * 60)
  if (m < 60) return `in ${m} min`
  if (m < 36 * 60) { const r = m % 60; return `in ${Math.floor(m / 60)} hr${r ? ` ${r} min` : ''}` }
  const d = Math.floor(m / 1440), r = Math.floor((m % 1440) / 60)
  return `in ${d} day${d > 1 ? 's' : ''}${r && d < 7 ? ` ${r} hr` : ''}`
}

/** What is left, written large: 19:42 in the last hour, 21 hr 43 min before that. */
export function left(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000))
  if (s < 3600) return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
  const m = Math.ceil(s / 60), h = Math.floor(m / 60)
  return h < 48 ? `${h} hr ${m % 60} min` : `${Math.floor(h / 24)} days${h % 24 ? ` ${h % 24} hr` : ''}`
}

export type Repeat = 'once' | 'daily' | 'weekdays' | 'weekly'
export const REPEATS: Repeat[] = ['once', 'daily', 'weekdays', 'weekly']
export const repeatName = (r: Repeat, at: Date) => (r === 'once' ? 'Once' : r === 'daily' ? 'Every day' : r === 'weekdays' ? 'Weekdays' : `Every ${at.toLocaleDateString('en-US', { weekday: 'long' })}`)
/** The next time a repeating alarm is due, strictly after `now`. */
export function next(at: Date, r: Repeat, now: Date) {
  const d = new Date(at)
  while (+d <= +now || (r === 'weekdays' && d.getDay() % 6 === 0)) d.setDate(d.getDate() + (r === 'weekly' ? 7 : 1))
  return d
}

const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14), MONTH = 29.530588853
/** 0 is new, 0.5 is full. */
export const moon = (d: Date) => ((((+d - NEW_MOON) / 864e5 / MONTH) % 1) + 1) % 1
export const toFull = (d: Date) => ((0.5 - moon(d) + 1) % 1) * MONTH

const sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** The light in the room at a given hour: colour, and how dark it is. */
export function light(h: number) {
  const m = ((h % 24) + 24) % 24
  const night = 1 - sm(5.2, 7.6, m) * (1 - sm(18.2, 20.8, m))
  const gold = Math.max(sm(5.4, 6.8, m) * (1 - sm(7, 9.4, m)), sm(15.6, 18, m) * (1 - sm(18.6, 20.4, m)))
  const mix = (a: number[], b: number[], k: number) => a.map((v, i) => v + (b[i] - v) * k)
  return { night, gold, rgb: mix(mix([1, 0.985, 0.96], [1.12, 0.78, 0.52], gold), [0.4, 0.45, 0.6], night) }
}
