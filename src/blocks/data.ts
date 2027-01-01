/** All the numbers the five blocks show, and the sums made from them. Sample data. */
export const PLAN_GB = 256
export const files = [
  { name: 'Photos', gb: 84.2, color: '#2f5bff' },
  { name: 'Video', gb: 52.6, color: '#f2590d' },
  { name: 'Apps', gb: 31.4, color: '#0fa36b' },
  { name: 'Files', gb: 18.9, color: '#d63fa6' },
  { name: 'Bin', gb: 23.1, color: '#d99000' },
]
export const used = (emptied: boolean) => files.reduce((n, f) => n + (emptied && f.name === 'Bin' ? 0 : f.gb), 0)

/** Emails a month, in thousands, and the monthly price. Paying yearly takes a fifth off. */
export const tiers = [[5, 9], [10, 15], [25, 29], [50, 45], [100, 79], [250, 149], [500, 249]] as const
export const price = (tier: number, yearly: boolean) => { const p = tiers[tier][1]; return yearly ? Math.round(p * 0.8) : p }
export const each = (tier: number, yearly: boolean) => price(tier, yearly) / tiers[tier][0]

export const stages = ['Viewed', 'Cart', 'Details', 'Bought']
export const checkout = { phone: [12480, 4310, 2260, 1640], desktop: [7920, 3650, 2740, 2210] }
export type Device = keyof typeof checkout
export const left = (d: Device) => checkout[d][1] - checkout[d][3]

/** Minutes down, by how many days ago. */
export const services: { name: string; down: Record<number, number> }[] = [
  { name: 'API', down: { 71: 14, 18: 6 } },
  { name: 'Dashboard', down: { 56: 74, 12: 22 } },
  { name: 'Payments', down: { 38: 9 } },
  { name: 'Webhooks', down: { 82: 31, 44: 118, 5: 48 } },
]
const DAY = 1440
export const uptime = (s: number, days: number) => { let m = 0; for (const [ago, min] of Object.entries(services[s].down)) if (+ago < days) m += min; return 100 * (1 - m / (days * DAY)) }
export const allUp = (days: number) => services.reduce((n, _, i) => n + uptime(i, days), 0) / services.length
/** Rounds down, so a day with an outage never reads as 100%. */
export const pct = (v: number) => (v >= 100 ? '100' : (Math.floor(v * 100) / 100).toFixed(2))
export const span = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`)

export const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export const longDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
export const OPEN = 8, HOURS = 15
export const clock = (h: number) => `${(h + 11) % 12 + 1} ${h < 12 ? 'am' : 'pm'}`
const hump = (h: number, at: number, wide: number) => Math.exp(-((h - at) ** 2) / (2 * wide * wide))
/** People in the café by day and hour: a morning rush, lunch, and an evening that grows towards the weekend. */
export const people = days.map((_, d) => Array.from({ length: HOURS }, (_, i) => {
  const h = OPEN + i, end = d > 4
  return Math.round(3 + (end ? 34 * hump(h, 11.4, 1.5) : 27 * hump(h, 9, 1)) + (end ? 18 : 25) * hump(h, 13.4, 1) + [12, 14, 20, 30, 46, 48, 20][d] * hump(h, 18.8, 1.5) + ((d * 7 + i * 5) % 4))
}))
/** Forty can sit down. After that every extra person adds to the wait. */
export const waits = people.map((r) => r.map((n) => Math.max(0, Math.round((n - 18) * 0.9))))

/** The two weeks you can book in: the Monday they start on, and which hours have already gone. */
export const monday = (now: Date) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7))
export const slot = (from: Date, week: number, d: number, i: number) => new Date(from.getFullYear(), from.getMonth(), from.getDate() + week * 7 + d, OPEN + i)
/** The first week, from the one asked for, in which this hour is still to come. */
export const comingWeek = (now: Date, week: number, d: number, i: number) => (slot(monday(now), week, d, i) <= now ? 1 : week)
/** The day a plan bought today renews. A month that is too short uses its last day. */
export const renews = (now: Date, yearly: boolean) => { const y = now.getFullYear() + (yearly ? 1 : 0), m = now.getMonth() + (yearly ? 0 : 1); return new Date(y, m, Math.min(now.getDate(), new Date(y, m + 1, 0).getDate())) }
