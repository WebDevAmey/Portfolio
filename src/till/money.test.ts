import { expect, test } from 'vitest'
import { money, receiptText, sum, tipOf } from './money'
const items = [{ name: 'Roses', price: 3200 }, { name: 'Vase', price: 1650 }]
test('adds up in cents', () => { expect(sum(items)).toBe(4850); expect(tipOf(4850, 15)).toBe(728); expect(money(5578)).toBe('$55.78') })
test('receipt lists every line and skips an empty tip', () => {
  const sale = { shop: 'Shop', items, tip: 0, total: 4850, card: '4021', at: new Date(2026, 0, 2, 9, 5), currency: 'USD' }
  expect(receiptText(sale)).toContain('Roses                     $32.00'); expect(receiptText(sale)).not.toContain('Tip'); expect(receiptText({ ...sale, tip: 728 })).toContain('$7.28')
})
