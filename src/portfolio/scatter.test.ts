import { expect, it } from 'vitest'
import { pieces } from './pieces'
import { gap, near, scatter } from './scatter'
import sheet from './spots.json'
const files = new Set(Object.keys(import.meta.glob(['/src/**/*.{ts,tsx,css}', '/*.html', '/public/portfolio/pieces/**/*.webp'])).map((f) => f.slice(1))), existsSync = (f: string) => files.has(f)
const { size, spots } = scatter(pieces)
it('gives every piece room, across the joins too', () => {
  for (const a of spots) for (const b of spots) if (a !== b) expect(gap(a, b, size)).toBeGreaterThanOrEqual(110)
})
it('is scattered, not in rows or columns', () => {
  expect(new Set(spots.map((s) => s.x)).size).toBeGreaterThan(spots.length * 0.9); expect(new Set(spots.map((s) => s.y)).size).toBeGreaterThan(spots.length * 0.9)
})
it('matches the saved places the page uses. If not, run npm run scatter', () => { expect(sheet).toEqual({ size, spots }) })
it('takes the short way round', () => { expect(near(900, 1000)).toBe(-100); expect(near(-900, 1000)).toBe(100); expect(near(300, 1000)).toBe(300) })
it('lists pieces that exist, once each', () => {
  expect(new Set(pieces.map((p) => p.id)).size).toBe(pieces.length)
  for (const p of pieces) { const d = `src/${p.dir ?? p.id}`, from = p.from?.map((f) => `src/${f}`) ?? [existsSync(`${d}/main.tsx`) ? `${d}/main.tsx` : `${d}/main.ts`]; for (const f of [...from, p.page.replace(/#.*/, ''), `public${p.image}`, `public${p.small}`]) expect(existsSync(f), `${p.id}: ${f}`).toBe(true) }
  expect(pieces.some((p) => ['calibre', 'bloom', 'split', 'swipe', 'brand'].includes(p.id))).toBe(false)
})
