export type Item = { name: string; price: number }
/** Prices are in cents, so nothing is lost to rounding. */
export const money = (cents: number, currency = 'USD') => new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(cents / 100)
export const sum = (items: Item[]) => items.reduce((t, i) => t + i.price, 0)
export const tipOf = (cents: number, pct: number) => Math.round((cents * pct) / 100)
export type Sale = { shop: string; items: Item[]; tip: number; total: number; card: string; at: Date; currency: string }
export const receiptText = (s: Sale) => {
  const row = (a: string, b: string) => a.padEnd(32 - b.length) + b
  return [s.shop, s.at.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }), '', ...s.items.map((i) => row(i.name, money(i.price, s.currency))), ...(s.tip ? [row('Tip', money(s.tip, s.currency))] : []), row('Total', money(s.total, s.currency)), '', `Paid by card ending ${s.card}`].join('\n')
}
