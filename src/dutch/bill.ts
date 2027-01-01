export type Dish = { id: string; name: string; cents: number; size: number }
export type Person = { id: string; name: string }
export const dishes: Dish[] = [
  { id: 'soup', name: 'Pumpkin soup', cents: 900, size: 132 }, { id: 'pizza', name: 'Pepperoni pizza', cents: 2400, size: 188 },
  { id: 'gnocchi', name: 'Gnocchi', cents: 1900, size: 144 }, { id: 'cake', name: 'Red velvet', cents: 800, size: 120 },
]
/** You paid at the table, so you are first and any odd cent lands on you. */
export const people: Person[] = [{ id: 'you', name: 'You' }, { id: 'ana', name: 'Ana' }, { id: 'june', name: 'June' }]
export const total = dishes.reduce((s, d) => s + d.cents, 0)
/** `eaters[d]` lists who shared dish d. */
export function shares(cents: number, who: number[]) { const out = people.map(() => 0), n = who.length; if (!n) return out; const each = Math.floor(cents / n), over = cents - each * n; [...who].sort((a, b) => a - b).forEach((p, i) => { out[p] = each + (i < over ? 1 : 0) }); return out }
export const owed = (eaters: number[][]) => eaters.reduce((sum, who, d) => shares(dishes[d].cents, who).map((c, p) => c + sum[p]), people.map(() => 0))
export const open = (eaters: number[][]) => dishes.reduce((s, d, i) => s + (eaters[i].length ? 0 : d.cents), 0)
export const tips = [0, 10, 15, 20]
/** Add a tip to what everyone owes, in proportion. Odd cents land on whoever paid. */
export function tipped(due: number[], percent: number) { const sum = due.reduce((a, b) => a + b, 0), extra = Math.round(sum * percent / 100); if (!extra) return due; const add = due.map((c) => Math.floor(c / sum * extra)); add[0] += extra - add.reduce((a, b) => a + b, 0); return due.map((c, i) => c + add[i]) }
export const money = (c: number) => `$${(c / 100).toFixed(2)}`
/** Tens, ones, tenths and hundredths, as wheels show them. */
export const wheels = (c: number) => [Math.floor(c / 1000) % 10, Math.floor(c / 100) % 10, Math.floor(c / 10) % 10, c % 10]
/** Where each person's slice starts and ends, in degrees clockwise from the right. The cut starts at the top and runs right to left, so every slice already leans toward the seat it is going to. */
export function cuts(weight: number[]) { const sum = weight.reduce((a, b) => a + b, 0) || 1; let a = -90; const out: [number, number][] = []; for (let p = weight.length - 1; p >= 0; p--) { const b = a + weight[p] / sum * 360; out[p] = [a, b]; a = b } return out }
/** A wedge as a CSS clip shape, reaching past the plate so only the straight cuts show. */
export function wedge(a: number, b: number) {
  if (b - a > 359.5) return 'none'; if (b - a < .3) return 'polygon(0 0,0 0,0 0)'
  const n = Math.max(2, Math.ceil((b - a) / 18)), pt = ['50% 50%']; for (let i = 0; i <= n; i++) { const t = (a + (b - a) * i / n) * Math.PI / 180; pt.push(`${(50 + Math.cos(t) * 56).toFixed(2)}% ${(50 + Math.sin(t) * 56).toFixed(2)}%`) } return `polygon(${pt.join()})`
}
