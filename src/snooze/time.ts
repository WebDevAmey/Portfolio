/* Time is counted in hours since midnight on the day of `now`, so 32 is 8 AM tomorrow. */
export const midnight = (now: Date) => new Date(now.getFullYear(), now.getMonth(), now.getDate())
export const hourOf = (now: Date) => now.getHours() + now.getMinutes() / 60
export const toDate = (now: Date, h: number) => {
  const d = midnight(now)
  d.setHours(0, Math.round(h * 60)) // calendar arithmetic, so a clock change does not shift the hour
  return d
}

/** Half hours, with a gentle pull toward the times people actually pick. */
export function snap(h: number) {
  const day = Math.floor(h / 24) * 24, m = h - day
  for (const pick of [8, 13, 18]) if (Math.abs(m - pick) < 0.7) return day + pick
  return Math.round(h * 2) / 2
}
/** 8 AM on the day of `h`, or the next one if that has already gone. */
export const morning = (h: number, from: number) => {
  const m = Math.floor(h / 24) * 24 + 8
  return m - from < 0.5 ? m + 24 : m
}

export function day(date: Date, now: Date) {
  const n = Math.round((+midnight(date) - +midnight(now)) / 864e5)
  if (n <= 0) return date.getHours() >= 18 ? 'Tonight' : 'Today'
  if (n === 1) return 'Tomorrow'
  if (n < 7) return date.toLocaleDateString('en-US', { weekday: 'long' })
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
}
export const clock = (d: Date) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\u202f/g, ' ')
export const when = (d: Date, now: Date) => `${day(d, now)}, ${clock(d)}`

/* ---------- the sky ---------- */
type Stop = [hour: number, top: string, mid: string, low: string, ground: string]
const SKY: Stop[] = [
  [0, '#070d24', '#0d1a3f', '#1d3363', '#a9bbe6'], [4.8, '#0c1a42', '#1f4274', '#5a88a6', '#b7c9ea'],
  [6.6, '#bf4a64', '#ff8f7a', '#ffd9a3', '#ffeadb'], [8.2, '#1b63d6', '#559df3', '#c6e4ff', '#ffffff'],
  [13, '#165cd6', '#3c8cf0', '#a3d2ff', '#ffffff'], [16.8, '#1a59bd', '#6aa2dc', '#ffdca6', '#fffaf0'],
  [18.3, '#b9304a', '#f2603c', '#ffbf58', '#ffe2bd'], [20.2, '#101f50', '#2f4d86', '#cb6b4c', '#d9c9d6'],
  [22, '#080f2a', '#0f1f4a', '#22407a', '#a9bbe6'], [24, '#070d24', '#0d1a3f', '#1d3363', '#a9bbe6'],
]
const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))
const TABLE = SKY.map(([h, ...c]) => ({ h, c: c.map(rgb) }))
export function sky(h: number) {
  const m = ((h % 24) + 24) % 24
  const i = Math.max(1, TABLE.findIndex((s) => s.h > m)), a = TABLE[i - 1], b = TABLE[i], k = (m - a.h) / (b.h - a.h)
  const [top, mid, low, ground] = a.c.map((c, n) => `rgb(${c.map((v, j) => Math.round(v + (b.c[n][j] - v) * k)).join(' ')})`)
  const height = Math.sin(((m - 6) / 12) * Math.PI) // of the sun: 1 at noon, -1 at midnight
  return { top, mid, low, ground, height, night: Math.max(0, Math.min(1, 0.35 - height * 1.9)) }
}
