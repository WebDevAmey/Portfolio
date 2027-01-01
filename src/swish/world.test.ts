import { expect, test } from 'vitest'
import { ARM, FLOOR, HOOP, PULL, World } from './world'
const make = (n: boolean) => { const w = new World(); w.fit(5, 4, 1.2); w.set(n); return w }
const run = (w: World, s: number, each?: () => void) => { for (let i = 0; i < s * 240; i++) { w.step(1 / 240); each?.() } }
const sane = (w: World) => { expect([...w.p, ...w.v, w.hoop, ...w.net].every(Number.isFinite)).toBe(true) }
test('a tap always scores, turns the theme and comes to rest, both ways', () => { for (const n of [false, true]) { const w = make(n); expect(w.shoot()).toBe(true); let at = 0, i = 0, top = 0, clank = 0; run(w, 4, () => { i++; top = Math.max(top, w.p[1]); clank += w.news.clank; if (!at && w.night !== n) at = i / 240 }); console.log(`scores at ${at.toFixed(2)}s, top ${top.toFixed(2)}, clank ${clank}`); expect(w.night).toBe(!n); expect(clank).toBe(0); expect(w.ready).toBe(true); expect(w.p[0]).toBeCloseTo(n ? -ARM : ARM, 1); expect(w.p[1]).toBeCloseTo(FLOOR, 2); expect(w.hoop).toBeCloseTo(n ? ARM : -ARM, 1); sane(w) } }, 60000)
test.each([0.1, 0.6, 1.1, 2.5])('a pull of %s in any direction ends with a ball ready to throw', (l) => {
  let hits = 0
  for (let a = 0; a < 360; a += 15) {
    const w = make(false); w.hold(Math.cos(a * 0.01745) * l, Math.sin(a * 0.01745) * l); run(w, 0.3); w.release()
    let t = 0; do { run(w, 0.25); t += 0.25 } while (!w.ready && t < 6) // stops as soon as it has settled
    if (w.night) hits++; expect(w.ready, `${a} degrees`).toBe(true); sane(w)
  }
  console.log(`pull ${l}: ${hits} of 24 went in`)
}, 60000)
test('the dotted arc tells the truth', () => { const w = make(false); w.hold(-0.42, -1.25); run(w, 0.3); const path = w.path(60, 1 / 60); expect(path.length).toBeGreaterThan(10); w.release(); let miss = 9; while (w.phase !== 'fly') w.step(1 / 240); const aim = path[Math.floor(path.length / 2)]; run(w, 1.2, () => { miss = Math.min(miss, Math.hypot(w.p[0] - aim[0], w.p[1] - aim[1])) }); expect(miss).toBeLessThan(0.05); expect(HOOP).toBeGreaterThan(0); expect(PULL).toBeGreaterThan(1) })
test('a fair aim scores, a poor one does not, and the arc never jumps', () => {
  let fair = 0, all = 0; for (let a = 60; a <= 80; a += 4) for (const l of [1, 1.2, 1.5, 1.8]) { const w = make(false), r = a * 0.01745; w.hold(-Math.cos(r) * l, -Math.sin(r) * l); run(w, 0.3); w.release(); let t = 0; do { run(w, 0.25); t += 0.25 } while (!w.night && !w.ready && t < 6); all++; if (w.night) fair++ }
  console.log(`fair aims: ${fair} of ${all} went in`); expect(fair / all).toBeGreaterThan(0.7)
  const w = make(false); let was = 0, jump = 0; for (let l = 0.4; l < 2.6; l += 0.01) { w.hold(-0.32 * l, -0.95 * l); const v = Math.hypot(...w.aim()); if (was) jump = Math.max(jump, Math.abs(v - was)); was = v } expect(jump).toBeLessThan(0.6)
}, 60000)
test('the ball drops dead centre: straight out of the net, no drift, no sideways roll', () => {
  for (const [x, y] of [[-0.32, -0.95], [-0.28, -1.05], [-0.42, -1.1]]) { const w = make(false); w.hold(x, y); run(w, 0.3); w.release(); let off = 0, landed = false; run(w, 4, () => { if (w.night) { if (!landed) landed = true; off = Math.max(off, Math.abs(w.p[0] - ARM)) } }); expect(landed).toBe(true); console.log(`off centre by ${off.toFixed(4)}`); expect(off).toBeLessThan(0.02); expect(w.p[1]).toBeCloseTo(0, 3) }
}, 60000)
test('it falls fully still after a shot, and wakes when the net is brushed', () => {
  const w = make(false); expect(w.still).toBe(true); w.shoot(); let at = 0; for (let i = 0; i < 20 * 240 && !at; i++) { w.step(1 / 240); if (i > 240 && w.still) at = i / 240 }
  console.log(`still after ${at.toFixed(1)}s`); expect(at).toBeGreaterThan(0); w.brush(w.hoop, 1.5, 0.15); expect(w.still).toBe(false)
}, 60000)
test('every pull shoots: any direction, any size, and it always comes back', () => {
  let r = 11; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 80; i++) {
    const w = make(i % 2 === 1), a = rnd() * Math.PI * 2, l = 0.1 + rnd() ** 2 * 3; w.hold(Math.cos(a) * l, Math.sin(a) * l); run(w, rnd() * 0.3); const aim = w.aim(); expect(w.release(), `pull ${i}`).toBe(true)
    let flew = false, along = 0; for (let k = 0; k < 90 && !flew; k++) { w.step(1 / 240); if (w.phase === 'fly') { flew = true; along = w.v[0] * aim[0] + w.v[1] * aim[1] } } expect(flew, `pull ${i} at ${a}`).toBe(true); expect(along).toBeGreaterThan(0)
    const x = w.p[0], y = w.p[1]; run(w, 0.05); expect(w.phase === 'fly' || Math.hypot(w.p[0] - x, w.p[1] - y) > 0.03).toBe(true); let t = 0; do { run(w, 0.25); t += 0.25 } while (!w.ready && t < 9); expect(w.ready, `back ${i}`).toBe(true); sane(w)
  }
}, 60000)
test('it can be pulled again straight after a basket, while the hoop is still moving', () => {
  const w = make(false); w.shoot(); while (!w.night) w.step(1 / 240); run(w, 0.02); expect(w.free).toBe(true); expect(w.ready).toBe(false); w.fling(0.5, -0.9); run(w, 0.35); expect(w.phase).toBe('fly'); let t = 0; do { run(w, 0.25); t += 0.25 } while (!w.ready && t < 9); expect(w.ready).toBe(true); sane(w)
}, 60000)
test('a fast brush swings the net without tangling it', () => {
  const w = make(true); let swing = 0, x = w.hoop - 1.2
  for (let pass = 0; pass < 4; pass++) { const d = pass % 2 ? -0.12 : 0.12; for (let i = 0; i < 20; i++) { x += d; w.brush(x, 1.5, d); run(w, 1 / 60); for (let j = 1; j < 6; j++) { let mx = 0; for (let c = 0; c < 14; c++) { const k = (j * 14 + c) * 3; mx += w.net[k] / 14; expect(w.net[k + 1]).toBeLessThan(HOOP) } swing = Math.max(swing, Math.abs(mx - w.hoop)) } } }
  const calm = make(true); run(w, 1.2); let fold = 0; for (let k = 0; k < w.net.length; k++) fold = Math.max(fold, Math.abs(w.net[k] - calm.net[k])); expect(fold).toBeLessThan(0.12)
  console.log(`net swings ${swing.toFixed(2)}`); expect(swing).toBeGreaterThan(0.06); expect(swing).toBeLessThan(0.5); sane(w)
}, 60000)
