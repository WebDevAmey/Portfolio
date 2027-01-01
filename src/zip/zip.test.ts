import { describe, expect, it } from 'vitest'
import { crc32, pack, read, single, size, tidy, unpack, weigh, write } from './archive'
import { homes, MANY, nearest, shrink, Spring, along, CLIMB, PACKED } from './cling'
import { scale, wheels } from './Roll'

const t = (s: string) => new TextEncoder().encode(s), noise = Uint8Array.from({ length: 5000 }, (_, i) => (Math.sin(i * 12.9898) * 43758.5453) & 255)
describe('the zip', () => {
  it('knows the standard checksum', () => expect(crc32(t('123456789'))).toBe(0xcbf43926))
  it('squeezes text and leaves noise alone', async () => { const a = await pack('a.txt', t('hello '.repeat(900))), b = await pack('b.bin', noise); expect(a.method).toBe(8); expect(a.data.length).toBeLessThan(200); expect(b.method).toBe(0); expect(b.data.length).toBe(5000) })
  it('weighs exactly what it writes, and reads back the same', async () => {
    const l = await Promise.all([pack('Notes.md', t('fair '.repeat(500)), new Date(2026, 11, 27, 9, 30, 8)), pack('Café ☕.txt', t('é')), pack('empty.txt', new Uint8Array(0)), pack('n.bin', noise)]), z = write(l), back = read(z)
    expect(z.length).toBe(weigh(l)); expect(back.map((p) => p.name)).toEqual(l.map((p) => p.name)); expect(back[0].at).toEqual(l[0].at); expect(await unpack(back[0])).toEqual(t('fair '.repeat(500))); expect(await unpack(back[3])).toEqual(noise)
  })
  it('drops folders from names, and refuses what it cannot open', async () => {
    const z = write([await pack('../../up/a.txt', t('x')), await pack('b/a.txt', t('y')), await pack('b/', t(''))]); expect(read(z).map((p) => p.name)).toEqual(['a.txt', 'a 2.txt'])
    expect(() => read(t('not a zip at all, just words in a row'))).toThrow('not a zip'); expect(() => read(t('x'))).toThrow('not a zip')
    const one = write([await pack('a.txt', t('hello'))]), hurt = one.slice(); hurt[36] ^= 1; await expect(unpack(read(hurt)[0])).rejects.toThrow('damaged')
    const locked = one.slice(), dir = new DataView(locked.buffer).getUint32(locked.length - 6, true); locked[dir + 8] |= 1; expect(() => read(locked)).toThrow('locked')
  })
  it('names things', () => { expect(single('a.txt', ['a.txt', 'a 2.txt'])).toBe('a 3.txt'); expect(single('LICENSE', ['LICENSE'])).toBe('LICENSE 2'); expect(tidy(' My/Trip.zip ')).toBe('MyTrip'); expect(tidy('  ')).toBe('Archive') })
  it('writes sizes', () => { expect(size(0)).toEqual(['0', 'bytes']); expect(size(8780)).toEqual(['8.78', 'KB']); expect(size(224044)).toEqual(['224', 'KB']); expect(size(999600)).toEqual(['1.00', 'MB']) })
})
describe('the sticky body', () => {
  it('finds the nearest point of a box', () => { const b = { x: 100, y: 50, hw: 40, hh: 20 }; expect(nearest([200, 50], b)).toEqual({ x: 140, y: 50, d: 60 }); expect(nearest([100, 50], b).d).toBe(0); expect(nearest([200, 50], b, 10).x).toBe(130) })
  it('keeps every file on the card, in two rows that do not overlap', () => {
    for (const w of [343, 680]) for (let n = 1; n <= MANY; n++) { const { side, at } = homes(n, w, 436), top = Math.ceil(n / 2); expect(at).toHaveLength(n); for (const p of at) { expect(p.x - side / 2).toBeGreaterThanOrEqual(0); expect(p.x + side / 2).toBeLessThanOrEqual(w) } for (let i = 1; i < n; i++) if (i !== top) expect(at[i].x - at[i - 1].x).toBeGreaterThanOrEqual(side) }
  })
  it('draws a smaller file smaller, but never tiny', () => { expect(shrink(0, 0)).toBe(1); expect(shrink(100, 100)).toBe(1); expect(shrink(1000, 512)).toBeCloseTo(0.8); expect(shrink(1000, 1)).toBe(0.66); expect(shrink(10, 200)).toBe(1) })
  it('settles, whatever the frame rate, and jumps when motion is off', () => { for (const dt of [1 / 30, 1 / 60, 1 / 144]) { const s = new Spring(0); s.to = 10; let n = 0; while (s.step(dt) && n++ < 2000); expect(s.x).toBe(10); expect(n * dt).toBeLessThan(2) } const s = new Spring(0); s.to = 5; expect(s.step(0.016, true)).toBe(false); expect(s.x).toBe(5) })
})
describe('the number wheels', () => {
  it('keeps one scale while the size falls', () => { expect(scale(919000)).toMatchObject({ unit: 'KB', dots: 0, digits: 3 }); expect(scale(8780)).toMatchObject({ unit: 'KB', dots: 2, digits: 3 }); expect(scale(0)).toMatchObject({ unit: 'bytes', digits: 1 }); expect(scale(999600).unit).toBe('MB') })
  it('rests on whole figures and carries at nine', () => { expect(wheels(919, 3)).toEqual([9, 1, 9]); expect(wheels(42, 3)).toEqual([0, 4, 2]); expect(wheels(199.3, 3)).toEqual([1, 9, 9]); expect(wheels(199.96, 3)).toEqual([2, 10, 10]) })
})

it('packs down and zips without ever going back', () => {
  for (const k of [CLIMB, PACKED]) { const v = Array.from({ length: 101 }, (_, i) => along(i / 100, k)); expect(v[0]).toBe(0); expect(v[100]).toBe(1); for (let i = 1; i < v.length; i++) expect(v[i]).toBeGreaterThanOrEqual(v[i - 1]) }
})
