import { create } from 'zustand'

/** All money is whole cents. */
export const usd = (cents: number, digits = 0) => (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: digits, maximumFractionDigits: digits })
export const CATS = ['Food', 'Home', 'Travel', 'Shopping', 'People'] as const
export type Cat = (typeof CATS)[number]
export type Tx = { id: number; name: string; cat: Cat; cents: number; ago: number; declined?: 'frozen' | 'limit'; when?: number; bill?: number; card?: boolean }
export type Bill = { id: number; name: string; cents: number; day: number; paid: boolean }
/** Days until the next pay lands. Bills and the daily allowance are both measured against it. */
export const PAYDAY = 14
export const GOAL = { name: 'Lisbon', target: 300000, past: [30000, 62000, 90000, 121000, 154000, 184000] }

/** What came in and went out, January to November. The current month is worked out live. */
export const PAST: [number, number][] = [[5120, 4610], [5120, 4385], [5340, 4720], [5120, 4060], [5480, 4895], [5480, 4310], [5480, 5010], [5480, 5905], [5760, 4640], [5480, 4425], [5480, 4570]]
export const PAY = 548000
const BASE: Record<Cat, number> = { Food: 50145, Home: 42120, Travel: 38490, Shopping: 71225, People: 35900 }

export const billsLeft = (b: Bill[]) => b.reduce((a, x) => a + (x.paid ? 0 : x.cents), 0)
/** Money that is not already spoken for before payday. */
export const free = (s: Pick<Account, 'balance' | 'bills' | 'monthly'>) => s.balance - billsLeft(s.bills) - s.monthly
export const daily = (cents: number) => Math.floor(Math.max(0, cents) / PAYDAY / 100) * 100
export const totals = (tx: Tx[]) => { const t = { ...BASE }; for (const x of tx) if (!x.declined) t[x.cat] += x.cents; return t }
const TO_GO = GOAL.target - GOAL.past[GOAL.past.length - 1]
/** What it takes each month, in whole dollars, to reach the goal in so many months. */
export const monthlyFor = (months: number) => Math.ceil(TO_GO / months / 100) * 100
/** Months until the goal is met, and never less than one. */
export const monthsTo = (monthly: number) => Math.max(1, Math.ceil(TO_GO / monthly))

type Account = {
  balance: number; bills: Bill[]; monthly: number; limit: number; used: number; frozen: boolean; tx: Tx[]; next: number
  send: (to: string, cents: number) => number
  payBill: (id: number) => number
  /** Takes back a transfer or a bill as if it never happened. */
  undo: (tx: number) => void
  /** A card purchase. Refused when frozen or over the limit. */
  buy: (name: string, cat: Cat, cents: number) => boolean
  sort: (tx: number, cat: Cat) => void
  set: (p: Partial<Pick<Account, 'monthly' | 'limit' | 'frozen'>>) => void
}
export const makeAccount = () => create<Account>((set, get) => {
  const add = (t: Omit<Tx, 'id' | 'ago'>) => { const id = get().next; set((s) => ({ next: id + 1, tx: [{ ...t, id, ago: 0, when: Date.now() }, ...s.tx], balance: t.declined ? s.balance : s.balance - t.cents })); return id }
  return {
    balance: 291400, monthly: 23200, limit: 100000, used: 64000, frozen: false, next: 100,
    bills: [{ id: 1, name: 'Rent', cents: 145000, day: 2, paid: false }, { id: 2, name: 'Electricity', cents: 8600, day: 5, paid: false }, { id: 3, name: 'Internet', cents: 4500, day: 8, paid: false }, { id: 4, name: 'Insurance', cents: 11200, day: 12, paid: false }],
    tx: [{ id: 5, name: 'Greenmarket', cat: 'Food', cents: 3720, ago: 0, card: true }, { id: 4, name: 'Caltrain', cat: 'Travel', cents: 1125, ago: 0, card: true }, { id: 3, name: 'Muji', cat: 'Shopping', cents: 5850, ago: 1, card: true }, { id: 2, name: 'Water', cat: 'Home', cents: 3180, ago: 2 }, { id: 1, name: 'Tartine', cat: 'Food', cents: 1840, ago: 3, card: true },
      { id: 6, name: 'Night cab', cat: 'Travel', cents: 1860, ago: 4, card: true }, { id: 7, name: 'Jonah', cat: 'People', cents: 4000, ago: 5 }, { id: 8, name: 'Corner grocer', cat: 'Food', cents: 6410, ago: 5, card: true }, { id: 9, name: 'Desk lamp', cat: 'Shopping', cents: 12900, ago: 6, card: true }, { id: 10, name: 'Gas', cat: 'Home', cents: 4120, ago: 7 }, { id: 11, name: 'Bakery', cat: 'Food', cents: 925, ago: 8, card: true }, { id: 12, name: 'Leo', cat: 'People', cents: 2500, ago: 8 }, { id: 13, name: 'Running socks', cat: 'Shopping', cents: 3990, ago: 9, card: true }],
    send: (to, cents) => add({ name: to, cat: 'People', cents }),
    payBill: (id) => { const b = get().bills.find((x) => x.id === id)!; if (b.paid) return -1; set((s) => ({ bills: s.bills.map((x) => (x.id === id ? { ...x, paid: true } : x)) })); return add({ name: b.name, cat: 'Home', cents: b.cents, bill: id }) },
    undo: (id) => set((s) => { const t = s.tx.find((x) => x.id === id); return t ? { tx: s.tx.filter((x) => x.id !== id), balance: s.balance + t.cents, bills: s.bills.map((b) => (b.id === t.bill ? { ...b, paid: false } : b)) } : s }),
    buy: (name, cat, cents) => { const s = get(), declined = s.frozen ? 'frozen' : s.used + cents > s.limit ? 'limit' : undefined; add({ name, cat, cents, declined, card: true }); if (!declined) set({ used: s.used + cents }); return !declined },
    sort: (id, cat) => set((s) => ({ tx: s.tx.map((x) => (x.id === id ? { ...x, cat } : x)) })),
    set: (p) => set(p),
  }
})
export const useAccount = makeAccount()
