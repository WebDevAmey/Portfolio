import { describe, expect, it } from 'vitest'
import { known, misheard, plain, write } from './letters'
import { PUSHES } from './shaders'
describe('the barista', () => {
  it('knows every plain letter', () => expect(known("ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz-'.")).toBe(true))
  it('drops accents, and says so when it cannot write a name', () => { expect(plain('Zoë')).toBe('Zoe'); expect(known(plain('अमेय'))).toBe(false) })
  it('writes in order, centred, inside its own width', () => { for (const n of ['Al', 'Kate', 'Maximilliana', "O'Neil-Fitz"]) { const { dots, width } = write(n), xs = dots.filter((d) => d.pen).map((d) => d.x); expect(Math.min(...xs)).toBeCloseTo(-Math.max(...xs)); expect(Math.max(...xs) * 2).toBeLessThan(width); expect(dots.every((d, i) => !i || d.at >= dots[i - 1].at)).toBe(true); expect(dots[dots.length - 1].at).toBe(1) } })
  it('always gets it wrong three ways', () => { for (const n of ['Kate', 'Priya', 'Bo', 'Sam', 'Christopher', 'Li', 'Zed']) { const m = misheard(n); expect(new Set(m).size).toBe(3); expect(m).not.toContain(n) } })
  it('pours each push after the one before', () => { expect(PUSHES[PUSHES.length - 1].b).toBeLessThanOrEqual(1); expect(PUSHES.every((p, i) => p.b > p.a && (!i || p.a >= PUSHES[i - 1].b - 1e-9))).toBe(true) })
})
