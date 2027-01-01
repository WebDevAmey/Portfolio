import { dotAt, wide, wordAt } from './letters'
import { SHAPES } from './shapes'
import { same, Snake, type Cell } from './snake'
import { beforeEach, describe, expect, it, test } from 'vitest'
import { BREAK_IN, howOf, PHONE, useGuard } from './guard'
import { MATCH, marks, under } from './finger'
import { LAND } from './land'
import { mesh } from './mesh'
import { bytes, sha256 } from './sha'
import { bits, crack, invent, sixDigits } from './strength'
import { open, seal, tamper } from './vault'
const start = useGuard.getState(); beforeEach(() => useGuard.setState(start, true))
const g = () => useGuard.getState()

test('common passwords fall at once, long ones do not', () => { for (const p of ['password', 'P@ssw0rd', 'qwerty123', '12345678', 'aaaaaaaa']) expect(crack(bits(p)).n, p).toBe(0); expect(bits(invent())).toBeGreaterThan(90) })
test('a longer password is never weaker', () => { let last = 0; for (const p of ['k', 'kV', 'kV9', 'kV9$', 'kV9$x', 'kV9$xQ', 'kV9$xQ2']) { expect(bits(p)).toBeGreaterThan(last); last = bits(p) } })
test('crack times read well', () => { expect(crack(0)).toMatchObject({ n: 0, unit: 'seconds' }); expect(crack(38.6)).toMatchObject({ n: 2, unit: 'seconds' }); expect(crack(200).n).toBe(null); for (let b = 1; b < 94; b += .3) { const c = crack(b); if (c.n !== null) { expect(c.n).toBeLessThan(10001); expect(c.unit === 'century' || c.unit.endsWith('s') || c.n === 1).toBe(true) } } })
test('codes have six digits', () => { for (let i = 0; i < 50; i++) expect(sixDigits()).toMatch(/^\d{6}$/) })
test('an open remote desktop port lets a stranger in, a closed one does not', () => {
  g().cut('stranger'); for (let i = 0; i < BREAK_IN; i++) g().leak(3389); expect(g().devices.some((d) => d.id === 'stranger')).toBe(true)
  g().cut('stranger'); g().flip(3389); for (let i = 0; i < 20; i++) g().leak(3389); expect(g().devices.some((d) => d.id === 'stranger')).toBe(false)
})
test('devices join once, and use what was set up', () => { g().join(PHONE); g().join(PHONE); expect(g().devices.filter((d) => d.id === 'phone')).toHaveLength(1); expect(howOf(PHONE, { finger: false, face: true })).toBe('Face ID') })
test('the map has land where land is', () => { const b = Uint8Array.from(atob(LAND), (c) => c.charCodeAt(0)), at = (lat: number, lon: number) => { const i = Math.floor((90 - lat) / 1.5) * 240 + Math.floor((lon + 180) / 1.5); return (b[i >> 3] >> (7 - (i & 7))) & 1 }; expect(at(22, 10)).toBe(1); expect(at(19.5, 76)).toBe(1); expect(at(30, -45)).toBe(0) })

test('the rounds shown are the real SHA-256', async () => { for (const t of ['', 'abc', 'sunshine1', 'a'.repeat(55), 'b'.repeat(56), 'x'.repeat(130)]) { const b = new TextEncoder().encode(t), want = new Uint8Array(await crypto.subtle.digest('SHA-256', b)), run = sha256(b); expect([...bytes(run.out)], t).toEqual([...want]); expect(run.a).toHaveLength(68) } })
test('one changed letter and the message will not open, put back it does', async () => { const b = await seal('Landing at nine.', 132); expect(await open(b, b.text)).toBe('Landing at nine.'); for (const i of [0, 7, 40, 100, 131]) { const bad = tamper(b.text, i); expect(bad).not.toBe(b.text); expect(await open(b, bad), `${i}`).toBe(null) } })
test('a slow hash buys time, but does not save a common password', () => { expect(crack(60, 1.2e6).level).toBeGreaterThan(crack(60).level); expect(crack(bits('password'), 1.2e6).n).toBe(0); expect(crack(bits(''), 1.2e6).level).toBe(0) })
test('the print has real ends and forks, and a whole finger covers enough of them', () => { expect(marks.length).toBeGreaterThan(30); expect(marks.some((m) => m.fork) && marks.some((m) => !m.fork)).toBe(true); expect(under(.5, .62, .27)).toBeGreaterThanOrEqual(MATCH); expect(under(.5, .05, .27)).toBeLessThan(MATCH) })
test('a net joins neighbours once', () => { const m = mesh([[0, 0], [1, 0], [1, 1], [0, 1], [.5, .5]]); expect(m).toHaveLength(8) })

describe('the snake', () => {
  const bugs: Cell[] = [{ c: 8, r: 13 }, { c: 18, r: 5 }, { c: 26, r: 14 }]
  /** Every order you could click them in. */
  const orders = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]
  it.each(orders)('eats them in the order you click: %i %i %i', (...order: number[]) => {
    const z = new Snake(32, 20, 9), left = [...order], ate: number[] = []; let hit = 0
    for (let i = 0; i < 60 * 14 && left.length; i++) z.step(1 / 60, 17, () => bugs[left[0]], () => left.slice(1).map((k) => bugs[k]), (p) => { if (z.cells.slice(1, Math.floor(z.len)).some((b) => same(b, p))) hit++; const k = left.find((x) => same(bugs[x], p)); if (k !== undefined) { ate.push(k); left.splice(left.indexOf(k), 1); z.eat() } })
    expect(ate).toEqual(order); expect(hit).toBe(0); expect(z.full).toBe(17)
  })
  it('never turns back on itself, whatever key you press', () => {
    const z = new Snake(32, 20, 9); for (let i = 0; i < 200; i++) z.step(1 / 60, 17, () => null, () => [], () => {}); const d = z.dir; z.want = { c: -d.c, r: -d.r }; expect(same(z.turn(null), { c: -d.c, r: -d.r })).toBe(false)
  })
  it('stays on the disk when nobody steers it', () => { const z = new Snake(32, 20, 9); z.step(.5, 17, () => ({ c: 13, r: 17 }), () => [], () => {}); for (let i = 0; i < 900; i++) { z.step(1 / 60, 9, () => null, () => [], (p) => { if (p.c >= 0) expect(z.inside(p)).toBe(true) }); if (z.cells[0].c > 30) z.want = { c: 0, r: 1 }; if (z.cells[0].c > 30 && z.cells[0].r > 17) break } })
  it('leaves by the right edge when it is done', () => { const z = new Snake(32, 20, 9); for (let i = 0; i < 60 * 6 && !z.out; i++) z.step(1 / 60, 24, () => ({ c: 31, r: Math.min(19, Math.max(0, z.cells[0].r)) }), () => [], () => {}); expect(z.out).toBe(true) })
})
describe('drawn in dots', () => {
  it('has a letter for everything the dice can roll', () => { for (const c of 'abcdefghijklmnopqrstuvwxyz0123456789') { let n = 0; for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) if (dotAt(c, x, y)) n++; expect(n).toBeGreaterThan(4) } expect(wide('password')).toBe(31); expect(wordAt('a', 3, 0)).toBe(false) })
  it('stands every device on the table, centred', () => { for (const s of Object.values(SHAPES)) { expect(Math.min(...s.grains.map((g) => g.y))).toBe(0); expect(Math.max(...s.grains.map((g) => g.y))).toBe(s.h - 1); expect(Math.abs(Math.min(...s.grains.map((g) => g.x)) + Math.max(...s.grains.map((g) => g.x)))).toBeLessThan(.01) } })
})
