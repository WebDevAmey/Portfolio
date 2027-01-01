import { describe, expect, it } from 'vitest'
import { billsLeft, daily, free, makeAccount, monthlyFor, monthsTo, PAY, totals } from './account'
const sum = (a: ReturnType<typeof makeAccount>) => Object.values(totals(a.getState().tx)).reduce((x, y) => x + y)
describe('money', () => {
  it('paying a bill does not change what is safe to spend, sending does', () => {
    const a = makeAccount(), before = free(a.getState()); a.getState().payBill(1); expect(free(a.getState())).toBe(before); expect(billsLeft(a.getState().bills)).toBe(24300)
    a.getState().send('Mira', 5000); expect(free(a.getState())).toBe(before - 5000)
  })
  it('undo puts everything back', () => { const a = makeAccount(), b = a.getState().balance, s = sum(a); const x = a.getState().payBill(2), y = a.getState().send('Leo', 1234); a.getState().undo(x); a.getState().undo(y); a.getState().undo(y); expect(a.getState().balance).toBe(b); expect(sum(a)).toBe(s); expect(a.getState().bills.every((k) => !k.paid)).toBe(true) })
  it('pays a bill only once', () => { const a = makeAccount(); a.getState().payBill(1); const b = a.getState().balance; expect(a.getState().payBill(1)).toBe(-1); expect(a.getState().balance).toBe(b) })
  it('refuses card payments when frozen or over the limit, and takes no money', () => {
    const a = makeAccount(), b = a.getState().balance; a.getState().set({ frozen: true }); expect(a.getState().buy('x', 'Food', 100)).toBe(false); a.getState().set({ frozen: false, limit: 64000 }); expect(a.getState().buy('x', 'Food', 100)).toBe(false); expect(a.getState().balance).toBe(b); expect(a.getState().used).toBe(64000)
    a.getState().set({ limit: 65000 }); expect(a.getState().buy('x', 'Food', 100)).toBe(true); expect(a.getState().balance).toBe(b - 100)
  })
  it('sorting moves money between categories without changing the total', () => { const a = makeAccount(), s = sum(a), f = totals(a.getState().tx).Food; a.getState().sort(3, 'Food'); expect(sum(a)).toBe(s); expect(totals(a.getState().tx).Food).toBe(f + 5850); expect(s).toBeLessThan(PAY) })
  it('saving more is never slower, and allowance never goes negative', () => { for (let n = 2; n <= 12; n++) { expect(monthsTo(monthlyFor(n))).toBe(n); expect(monthlyFor(n)).toBeLessThan(monthlyFor(n - 1)) } expect(daily(-500)).toBe(0); expect(daily(94200)).toBe(6700) })
})
