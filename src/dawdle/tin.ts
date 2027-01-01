// Lights out: a sardine tin is a bed. Seven fit. There are eight.
// Every seventh of the progress somebody leaps out of the page and flops in. At 99 the bed is full and the little one is
// still outside. At 100 they roll over, he gets in, and the lid comes up like a blanket.
import { add, clamp, hill, inside, Loose, mix, NONE, pick, PI, qmul, rx, ry, rz, smooth, spring, TAU, type V3 } from './maths'
import { ball, bone, cushion, loft, melt, roundBox, strip, Tube, wrap } from './shapes'
import { BUBBLE, COTTON, FUR, GOLD, KNIT, LACQUER, LID, PLAIN, SKIN } from './shaders'
import { BEAD, Blink, CALM, drawFace, glide, type Mood } from './face'
import type { Scene } from './scene'
import type { Stage } from './stage'

const N = 8, LITTLE = N - 1, HW = 2.95, HD = 0.86, R = 0.42, HIGH = 0.64, FLOOR = 0.24, BEHIND = 1.62
const roomy = (i: number) => -2.8 + 0.8 * (i + 0.5), snug = (i: number) => (i === LITTLE ? 2.5 : -2.8 + 0.715 * (i + 0.5))
/** The progress at which each of the first seven gets in. */
export const TAKES = [13, 27, 41, 55, 69, 83, 96]
const CORAL: V3 = [0.80, 0.135, 0.085], BRASS: V3 = [0.90, 0.64, 0.27], CREAM: V3 = [0.90, 0.82, 0.68], NAVY: V3 = [0.045, 0.135, 0.27], SILVER: V3 = [0.78, 0.85, 0.87]
const TINT: V3[] = [[1, 1, 1], [1, 1.1, 0.98], [0.98, 0.94, 1.08], [1.08, 1.02, 0.96], [0.92, 1.08, 1.04], [1.04, 0.95, 1.06], [0.98, 1.06, 0.96], [1.04, 1.1, 1.02]]
const LONG = 0.87, THICK = 0.075, TIGHT = 0.06
/** The ending, in seconds from 100. */
export const END = { leaps: 0.46, lands: 1.14, key: 1.32, tucked: 2.16, asleep: 2.5, done: 3.0 }
const FLIGHT = 0.68, DIP = 0.15, DIVE = 0.56

const body = () => wrap(melt(0.14, ball([0.12, 0, 0], [0.5, 0.335, 0.28]), bone([-0.2, 0, 0], [-0.55, 0, -0.01], 0.2, 0.065)), (p, n) => {
  const k = smooth(p[2] + 0.03 * n[2] - 0.62 * Math.max(0, p[0] - 0.27) + 0.012 * Math.sin(p[0] * 11), 0.035, 0.075), c = [0, 1, 2].map((i) => mix(NAVY[i], SILVER[i], k))
  const spot = Math.exp(-(((p[2] - 0.0) / 0.018) ** 2)) * (Math.abs(((p[0] * 7 + 9) % 1) - 0.5) < 0.22 && p[0] < 0.3 ? 1 : 0)
  return [mix(c[0], 0.015, spot * 0.7), mix(c[1], 0.05, spot * 0.7), mix(c[2], 0.12, spot * 0.7)]
}, 28)
type Fish = { st: 'out' | 'come' | 'in' | 'go'; k: number; t: number; roll: Loose; flat: Loose; x: Loose; mood: Mood; blink: Blink; sleep: number; near: number; side: number; poked: number; glance: number; at: [number, number]; rise: number; from: number }

export function tin(): Scene {
  const line = roundBox(HW, HD, R), wall = loft(line, [[-0.05, -0.3], [-0.01, -0.12], [0, 0.0], [0, 0.09], [0.014, 0.12], [0, 0.15], [0, 0.49], [0.014, 0.52], [0, 0.55], [0, HIGH - 0.03]])
  const rim = loft(line, [[-0.004, HIGH - 0.05], [0.03, HIGH - 0.045], [0.045, HIGH - 0.015], [0.03, HIGH + 0.018], [0, HIGH + 0.026], [-0.03, HIGH + 0.012], [-0.045, HIGH - 0.03], [-0.05, HIGH - 0.1], [-0.05, FLOOR + 0.07], [-0.07, FLOOR + 0.02], [-0.12, FLOOR], [-0.3, FLOOR]], true)
  const quilt = strip(LONG, (s) => { const c = s < R ? R - Math.sqrt(R * R - (R - s) ** 2) : 0, w = HW - 0.02 - c; return [-w, w] }, 96, 110)
  const fish = body(), pillow = cushion(5.55, 0.62, 0.2, 170, 26), cap = new Tube(18, 26), pom = wrap(ball([0, 0, 0], 1), undefined, 12)
  const all: Fish[] = Array.from({ length: N }, (_, i) => ({ st: 'out', k: 0, t: 9, roll: new Loose(0, 2.6, 0.28), flat: new Loose(0, 4.2, 0.26), x: new Loose(roomy(i), 2.7, 0.62), mood: { ...CALM }, blink: new Blink(1 + pick(i) * 2.5), sleep: 0, near: 9, side: 0, poked: 9, glance: 1 + pick(i + 9) * 3, at: [0, 0], rise: 0, from: roomy(i) }))
  const heave = new Loose(0, 1.5, 0.16), list = new Loose(0, 0.9, 0.35), wag = new Loose(0, 2, 0.2), size = new Loose(1, 3.6, 0.28), hop = new Loose(0, 2.3, 0.2), lean = new Loose(0, 2.1, 0.22)
  const rings: { x: number; y: number; t: number; hard: number }[] = [], drops: { p: V3; v: V3; t: number; r: number }[] = []
  let t = 0, end = -1, lid = 0, was = 0, idle = 0, gap = 9, creak = 0
  const splash = (x: number, y: number, hard: number, n = 7) => {
    rings.push({ x, y, t: 0, hard }); if (rings.length > 9) rings.shift()
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 0.5 + Math.random() * 0.9; drops.push({ p: [x + Math.cos(a) * 0.2, y + Math.sin(a) * 0.12, 0.05], v: [Math.cos(a) * v, Math.sin(a) * v * 0.7, 1.9 + Math.random() * 1.9], t: 0, r: 0.022 + Math.random() * 0.034 }) }
  }
  const landed = (i: number, hard = 1) => {
    const f = all[i]; f.st = 'in'; f.t = 0; f.flat.v -= 9 * hard; f.roll.v += (pick(i + 3) - 0.5) * 9; heave.v -= 0.85 * hard; size.v += 2.6 * hard; hop.v -= 2.2 * hard; lean.v += 0.8 * hard
    all.forEach((o, j) => { if (o.st !== 'in' || j === i) return; const d = Math.abs(j - i), k = hard / (0.6 + d); o.roll.v += Math.sign(j - i) * 7 * k; o.flat.v += 4.5 * k; o.near = 0; o.side = Math.sign(i - j); o.sleep = Math.min(o.sleep, 0.4) })
  }
  const me: Scene = {
    view: { wide: 8.1, high: 4.05, mid: [0, 0.52, 0.3], tilt: 0.84, page: [0.60, 0.74, 0.76], shade: [0.03, 0.17, 0.22], sea: true }, bar: [-HW, HW, -HD - 0.2],
    tones: [...CREAM, ...CORAL, 0.55, 0.16, 0.13, 1, 1, 1], cues: [], look: null, number: { x: 0, y: 0, turn: 0, size: 1 }, full: false, done: false,
    poke(x) {
      idle = 0; let best = -1, far = 0.6; all.forEach((f, i) => { const d = Math.abs(f.x.x - x) + (f.st === 'in' ? 0 : 0.3); if (d < far && (f.st === 'in' || f.rise > 0.3)) { far = d; best = i } })
      heave.v -= 0.35; if (best < 0) { rings.push({ x: clamp(x, -3.4, 3.4), y: -1.1, t: 0, hard: 0.5 }); me.cues.push('plip'); return }
      const f = all[best]; f.poked = 0; f.flat.v -= 7; f.roll.v += (x > f.x.x ? -1 : 1) * 6; me.cues.push('squeak'); if (f.st !== 'in') { rings.push({ x: f.x.x, y: BEHIND, t: 0, hard: 0.6 }); f.rise = Math.max(0, f.rise - 0.7) }
      all.forEach((o, j) => { if (j !== best && Math.abs(j - best) === 1) { o.roll.v += Math.sign(j - best) * 3; o.near = 0; o.side = Math.sign(best - j) } })
    },
    step(dt, v) {
      t += dt; idle = Math.abs(v - was) > 0.01 ? 0 : idle + dt; was = v; gap += dt
      const inBed = all.filter((f, i) => i < LITTLE && (f.st === 'in' || f.st === 'come')).length, wants = end >= 0 ? N : TAKES.filter((a) => v >= a).length
      if (v >= 100 && end < 0 && inBed === LITTLE && all.every((f, i) => i === LITTLE || (f.st === 'in' && f.t > 0.12)) && all[LITTLE].st === 'out' && lid < 0.02) end = 0
      if (v < 99.5 && end >= 0) { end = -1; me.done = me.full = false }
      const e0 = end; if (end >= 0) end += dt; const passed = (x: number) => e0 < x && end >= x
      if (passed(0.02)) { me.cues.push('hey'); all.forEach((f, i) => { if (i < LITTLE) { f.near = 0; f.side = 1 } }) }
      // who gets in, who gets out
      if (end >= 0) { if (passed(END.leaps - DIP)) { all[LITTLE].st = 'come'; all[LITTLE].k = 0; all[LITTLE].from = all[LITTLE].x.x } }
      else if (wants > inBed && inBed < LITTLE && lid < 0.02 && gap > 0.19) { const i = all.findIndex((f) => f.st === 'out'); if (i >= 0 && i < LITTLE) { all[i].st = 'come'; all[i].k = 0; all[i].from = roomy(i) + 0.25; gap = 0 } }
      else if (wants < inBed && lid < 0.1 && gap > 0.085) { for (let i = LITTLE - 1; i >= 0; i--) if (all[i].st === 'in') { all[i].st = 'go'; all[i].k = 0; all[i].flat.v += 6; gap = 0; break } }
      if (end < 0 && lid < 0.1 && all[LITTLE].st === 'in') { all[LITTLE].st = 'go'; all[LITTLE].k = 0; gap = 0 }
      const cover = end >= END.key ? 1 : 0, l0 = lid; lid = clamp(lid + (cover ? 1 : -1) * dt / (cover ? END.tucked - END.key : 0.42))
      if (lid !== l0) { creak -= dt; if (creak < 0) { me.cues.push('creak'); creak = 0.09 } if (lid === 1 || lid === 0) { me.cues.push('clink'); heave.v -= 0.4; size.v += lid ? 1.5 : 0 } }
      if (passed(END.lands)) me.full = true
      if (passed(END.done)) me.done = true
      let load = 0
      all.forEach((f, i) => {
        f.t += dt; f.near += dt; f.poked += dt; f.blink.step(dt); f.roll.go(0, dt); f.flat.go(0, dt)
        const over = end >= 0 ? smooth(end, 0.10 + i * 0.045, 0.14 + i * 0.045) : lid > 0.05 ? 1 : 0, home = i === LITTLE ? snug(i) : mix(roomy(i), snug(i), over)
        if (end >= 0 && end < 0.6 && i < LITTLE && e0 < 0.10 + i * 0.045 && end >= 0.10 + i * 0.045) { f.roll.v -= 8; f.flat.v += 3; me.cues.push('rustle') }
        f.x.go(f.st === 'in' || f.st === 'go' ? home : f.st === 'come' ? mix(f.from, home, smooth(f.k, DIP, 1)) : i === LITTLE ? 2.55 : roomy(i) + 0.25, dt)
        if (f.st === 'come') {
          const k0 = f.k; f.k += dt / (DIP + FLIGHT); if (k0 < 0.18 && f.k >= 0.18) { splash(f.x.x, BEHIND, 1.15); me.cues.push('splash') }
          if (f.k >= 1) { landed(i, i === LITTLE ? 1.5 : 1); me.cues.push(i === LITTLE ? 'bigflop' : 'flop'); f.rise = 0 }
        } else if (f.st === 'go') { f.k += dt / DIVE; if (f.k >= 1) { f.st = 'out'; f.rise = 0; f.t = 0; splash(f.x.x, BEHIND, 0.9, 6); me.cues.push('splash') } }
        else if (f.st === 'out') {
          // the next one up is already looking over the edge
          const next = end < 0 && lid < 0.05 && i === inBed && (i === 0 || all[i - 1].st === 'in'), a = i ? TAKES[i - 1] : 0, b = i < LITTLE ? TAKES[i] : 99.4
          const up = next ? (i === LITTLE ? 1.18 : smooth((v - a) / (b - a), 0.04, 0.36)) : 0, c = i === LITTLE && next ? (f.t - 1) % 6.4 : 0, under = i === LITTLE && f.t > 1 ? hill(c, 4.4, 5.6) : 0
          f.rise += clamp((up * (1 - under) - f.rise) * (1 - Math.exp(-7 * dt)), -3.4 * dt, 3.4 * dt)
          if (!next && f.rise < 0.05) f.t = 0
        } else load += f.x.x
        f.glance -= dt; if (f.glance < 0) { f.glance = 1.2 + Math.random() * 3.4; f.at = Math.random() < 0.45 ? [0, 0] : [(Math.random() - 0.5) * 1.7, (Math.random() - 0.3) * 1.1] }
        // asleep, or on the way
        const tired = f.st === 'in' && (end > END.asleep + (i === LITTLE ? 0.42 : i * 0.05) || (end < 0 && lid < 0.02 && idle > 2 + pick(i + 5) * 1.6 && f.t > 1.4)) && f.poked > 1.3
        f.sleep += clamp((tired ? 1 : 0) - f.sleep, -7 * dt, (end >= 0 ? 4.5 : 1.7) * dt)
        const m: Mood = { ...CALM }, [lx, ly] = me.look ?? [99, 0]
        if (lx < 90 && idle < 2) { m.x = clamp((lx - f.x.x) * 0.55, -1, 1); m.y = clamp(ly, -1, 1) } else { m.x = f.at[0]; m.y = f.at[1] }
        if (f.st === 'come') Object.assign(m, { wide: 1.35, open: 0.75, smile: 1.2, y: 0.5, x: 0, happy: f.k > 0.5 ? 1 : 0 })
        else if (f.st === 'go') Object.assign(m, { wide: 1.4, open: 0.5, smile: 0.3, pupil: 0.45 })
        else if (f.st === 'in') {
          if (f.t < 0.75) Object.assign(m, { happy: f.t < 0.5 ? 1 : 0, open: f.t < 0.3 ? 0.6 : 0, smile: 1.4, blush: 0.9 })
          else if (f.near < 0.9) Object.assign(m, { x: f.side * 0.95, y: -0.1, wide: 1.25, smile: end >= 0 && end < 0.5 ? 0 : 1.2 })
          if (end >= 0 && end < 0.8 && i < LITTLE) Object.assign(m, { squeeze: end > 0.12 + i * 0.045 && end < 0.5 ? 1 : 0, smile: 0.1, wide: 1.3 })
          if (end > END.key && end < END.asleep) Object.assign(m, { y: -0.9, x: 0, wide: 1.1, smile: 1.3, blush: 0.9 })
          if (end > END.tucked && i === LITTLE && end < END.asleep + 0.42) Object.assign(m, { open: hill(end, END.tucked + 0.05, END.asleep + 0.45) * 1.1, smile: 0.2, happy: end > END.tucked + 0.18 ? 0.95 : 0 })
          m.lid = f.sleep; if (f.sleep > 0.3) Object.assign(m, { smile: 0.8, open: 0, happy: 0, squeeze: 0, blush: 0.8 })
        } else if (i === LITTLE) {
          const c = (f.t - 1) % 6.4
          if (f.t > 1) Object.assign(m, c < 1.5 || c > 5.6 ? { x: -1, y: -0.9, wide: 1.2, smile: -0.5, brow: -0.7 } : c < 3.4 ? { x: 0, y: 0.1, wide: 1.55, pupil: 0.95, smile: -0.9, brow: -1 } : { x: -0.8, y: -0.7, lid: 0.35, smile: -0.4, brow: -0.6 })
        } else Object.assign(m, { x: f.t % 3 < 1.6 ? -0.2 : 0, y: f.t % 3 < 1.6 ? -0.8 : 0.1, wide: 1.2, smile: 0.7 })
        if (f.poked < 1.1) Object.assign(m, f.poked < 0.22 ? { squeeze: 1, lid: 0, open: 0.4 } : end > END.asleep ? { lid: 0.55, x: 0, y: 0, smile: 0.5 } : { happy: 1, lid: 0, open: 0.55, smile: 1.5, blush: 1 })
        glide(f.mood, m, dt)
      })
      heave.go(0, dt); list.go(load * 0.0036, dt); wag.go(0, dt); size.go(1, dt); hop.go(0, dt); lean.go(0, dt)
      if (Math.floor(t / 1.7) !== Math.floor((t - dt) / 1.7) && end < 0 && all[LITTLE].rise > 0.7) rings.push({ x: all[LITTLE].x.x, y: BEHIND, t: 0, hard: 0.35 })
      if (end > END.done + 0.4 && Math.floor((t + 0.6) / 3.4) !== Math.floor((t + 0.6 - dt) / 3.4)) me.cues.push('snore')
      for (const r of rings) r.t += dt; while (rings.length && rings[0].t > 3) rings.shift()
      for (const d of drops) { d.t += dt; d.v[2] -= 9.5 * dt; d.p = [d.p[0] + d.v[0] * dt, d.p[1] + d.v[1] * dt, d.p[2] + d.v[2] * dt] } for (let i = drops.length - 1; i >= 0; i--) if (drops[i].p[2] < -0.02) drops.splice(i, 1)
      me.number = { x: 0, y: -hop.x * 0.5, turn: lean.x * 0.12, size: size.x }
    },
    draw(s: Stage) {
      s.time = t; s.chop = clamp(Math.abs(heave.v) * 1.3 + Math.abs(heave.x) * 3, 0, 1.4)
      for (const r of rings) s.ring(r.x, r.y, r.t, r.hard)
      // the boat everything else is in
      const calm = 0.010 * Math.sin(t * 1.3), T: V3 = [0, 0, -0.035 + heave.x * 0.16 + calm], B = qmul(ry(list.x + 0.004 * Math.sin(t * 0.9)), rx(0.012 * Math.sin(t * 1.1 + 1) + heave.x * 0.03)), inT = (v: V3) => inside(T, B, v)
      s.put(wall, T, B, { m: LACQUER, c: CORAL }); s.put(rim, T, B, { m: GOLD, c: BRASS }); s.put(pillow, inT([0, 0.46, FLOOR]), B, { m: COTTON, c: CREAM })
      const breath = Math.sin(t * TAU * 0.29), asleep = smooth(end, END.asleep, END.asleep + 0.6), f0 = LONG * smooth(lid) * 1.02
      all.forEach((f, i) => {
        const little = i === LITTLE, big = little ? 0.8 : 0.94 + pick(i + 2) * 0.09, x = f.x.x, bed: V3 = inT([x, little ? 0.12 : 0.05, FLOOR + 0.27 * big])
        let p: V3 = bed, pitch = 0.0, stretch = 1, wave = 0.1 * Math.sin(t * 2 + i), up = 0
        if (f.st === 'out') {
          if (f.rise < 0.02) return
          const z = mix(-0.72, -0.1, f.rise) * big + 0.025 * Math.sin(t * 2.4 + i); p = [x, BEHIND, z]; pitch = PI / 2 - 0.12; up = 1; s.ring(x, BEHIND, 0.30 * big, -0.5 * smooth(f.rise, 0.3, 0.7))
        } else if (f.st === 'come') {
          const T0 = DIP / (DIP + FLIGHT), u = clamp((f.k - T0) / (1 - T0))
          if (f.k < T0) { p = [x, BEHIND, mix(mix(-0.72, -0.1, f.rise) * big, -0.85, smooth(f.k / T0))]; pitch = PI / 2; stretch = 0.92 }
          else {
            const h = little ? 1.5 : 1.25, z0 = -0.85; p = [x, mix(BEHIND, bed[1], u), mix(z0, bed[2], u) + 4 * h * u * (1 - u) + (1 - u) * smooth(u, 0, 0.3) * 0.45]; stretch = 1 + 0.16 * (1 - smooth(u, 0, 0.45))
            pitch = little ? PI / 2 + smooth(u, 0.12, 0.94) * 1.5 * PI : i % 2 ? PI / 2 + smooth(u, 0.18, 0.97) * 1.5 * PI : (PI / 2) * (1 - smooth(u, 0.42, 0.98)); wave = Math.sin(u * 26) * 0.6; up = 1 - smooth(u, 0.7, 1)
          }
        } else if (f.st === 'go') { const u = clamp(f.k); p = [x, mix(bed[1], BEHIND, u), mix(bed[2], -0.75, u) + 4 * 0.95 * u * (1 - u) + u * (1 - u) * 1.4]; pitch = 0.75 * hill(u, 0, 0.6) - (PI / 2) * smooth(u, 0.35, 0.95); stretch = 1 + 0.12 * hill(u, 0, 0.8); wave = Math.sin(u * 26) * 0.5; up = 1 }
        else { const wake = hill(f.poked, 0, 0.4); s.dent(p[0], p[1] + 0.42, 0.26, 0.075 * smooth(f.t, 0, 0.12)); p = add(p, [0, 0, f.flat.x * 0.05 + wake * 0.02]) }
        const flat = clamp(f.flat.x, -0.5, 0.5), rest = f.st === 'in' ? 1 : 0, sigh = rest * (0.012 + 0.02 * f.sleep) * (asleep > 0.5 ? breath : Math.sin(t * (f.sleep > 0.5 ? 1.7 : 2.6) + i * 1.3))
        const q = qmul(rx(pitch), rest || f.st === 'go' ? B : NONE, rz(PI / 2 + (rest ? (pick(i) - 0.5) * 0.10 + f.roll.x * 0.05 : 0)), rx(clamp(f.roll.x, -1.2, 1.2) * 0.42), ry(rest ? -0.17 : 0))
        const z: V3 = [big * stretch * (1 - flat * 0.10), big * (1 / Math.sqrt(stretch)) * (1 - flat * 0.22), big * (1 / Math.sqrt(stretch)) * (1 + flat * 0.42 + sigh)]
        s.put(fish, p, q, { m: SKIN, c: TINT[i], s: z })
        const on = (v: V3): V3 => inside(p, q, [v[0] * z[0], v[1] * z[1], v[2] * z[2]])
        const flick = wave + f.roll.x * 0.25, tq = qmul(q, rz(flick * 0.5), ry(0.35 * rest + flick * 0.3)), tail = on([-0.56, 0, 0])
        for (const d of [-1, 1]) s.put(BEAD, inside(tail, tq, [-0.10 * big, d * 0.075 * big, 0]), qmul(tq, rz(d * -0.62)), { m: SKIN, c: [NAVY[0] * 1.5, NAVY[1] * 1.5, NAVY[2] * 1.5], s: [0.17 * big, 0.075 * big, 0.028 * big] })
        s.put(BEAD, on([-0.02, 0, -0.27]), qmul(q, ry(0.5)), { m: SKIN, c: NAVY, s: [0.16 * big, 0.022 * big, 0.1 * big] })
        // fins: out for balance in the air, by his sides in bed, over the blanket when it is there
        const tucked = rest * smooth(lid, 0.93, 1), flap = up * (0.7 + 0.5 * Math.sin(t * 24 + i)) + rest * hill(f.poked, 0, 0.9) * Math.abs(Math.sin(t * 20)) * 0.8
        for (const d of [-1, 1]) {
          if (tucked > 0.02) { const c = spring((lid >= 1 && end > 0 ? end - END.tucked + 0.05 : 1) / 0.22) * tucked, h = inT([x - d * 0.155 * big, -HD + LONG - 0.055, HIGH + 0.165 + (little ? -0.02 : 0) + sigh * 0.5]); if (c > 0.02) s.put(BEAD, h, qmul(B, rz(-PI / 2 + d * 0.25), ry(0.2)), { m: SKIN, c: [NAVY[0] * 2, NAVY[1] * 1.9, NAVY[2] * 1.8], s: [0.115 * c * big, 0.062 * c * big, 0.035 * c] }) }
          else s.put(BEAD, on([-0.06 + flap * 0.06, d * (0.33 + flap * 0.05), 0.03 + flap * 0.08]), qmul(q, rz(d * (2.5 - flap * 1.1)), ry(-0.3)), { m: SKIN, c: [NAVY[0] * 2, NAVY[1] * 1.9, NAVY[2] * 1.8], s: [0.145 * big, 0.062 * big, 0.026 * big] })
        }
        const fq = qmul(q, ry(-PI / 2), rx(PI)), fc = on([0.2, 0, 0])
        drawFace(s, { at: fc, q: fq, out: (y, zz) => 0.283 * z[2] * Math.sqrt(Math.max(0.08, 1 - ((zz / z[0] + 0.08) / 0.5) ** 2 - (y / z[1] / 0.335) ** 2)), eye: 0.104 * big * (little ? 1.18 : 1), apart: 0.135 * big, high: 0.085 * big, mouth: 0.165 * big, lid: [0.20, 0.36, 0.52], cheeks: SILVER }, f.mood, f.blink.k)
        if (little) { // a nightcap, with a bobble that swings
          const sway = clamp(f.roll.x * 0.35 + (f.st === 'come' ? -0.7 : 0) + 0.06 * Math.sin(t * 2), -0.9, 0.9), pts: V3[] = Array.from({ length: 19 }, (_, j) => { const u = j / 18; return on([0.36 + 0.40 * u - 0.26 * u * u * u, (0.52 + sway * 0.4) * u * u, -0.05 - 0.12 * u]) })
          cap.bend(pts, (u) => big * (u < 0.06 ? 0.262 + u * 0.4 : 0.285 * (1 - smooth(u, 0.02, 1.15)) + 0.018), { reach: 1 }); s.put(cap, [0, 0, 0], NONE, { m: KNIT, more: [30, 22, 4, 0] })
          s.put(pom, pts[18], NONE, { m: FUR, fur: 0.05, c: CREAM, s: 0.062 * big })
        }
        if (rest) s.bumps.set([-x, 0.30 * big, (little ? 0.05 : 0.075) + 0.022 * asleep * breath + flat * 0.05, 0], i * 4)
        if (i === 3 && asleep > 0.6 && f.poked > 1.5) { const c = (t * 0.29 + 0.75) % 1, g = c < 0.5 ? smooth(c / 0.5) : 1 - smooth((c - 0.5) / 0.5) * 0.8; s.put(BEAD, on([0.12 + g * 0.05, 0.07, 0.30 + g * 0.08]), NONE, { m: BUBBLE, s: 0.03 + 0.085 * g }) }
      })
      // the lid, its roll and its key
      const Rl = Math.sqrt(TIGHT ** 2 + ((LONG - f0) * THICK) / PI), lq = qmul(B, rz(PI / 2)), a = (-TAU * (Rl - TIGHT)) / THICK
      s.put(quilt, inT([0, -HD + 0.005, HIGH + 0.024]), lq, { m: LID, c: CORAL, more: [Math.max(0.012, f0), LONG, THICK, TIGHT] })
      const kz = HIGH + 0.024 + Rl + 0.10 * smooth(Math.min(f0, 0.34), 0, 0.34), ky = -HD + f0, off = smooth(lid, 0.9, 1), key = (u: number, r: number): V3 => inT([HW + u, ky + Math.sin(a) * r, kz + Math.cos(a) * r])
      if (off < 1) { const g: V3 = [0.62, 0.40, 0.13]; s.line([key(-0.12, 0), key(0.2, 0)], 0.032, g); s.line(Array.from({ length: 19 }, (_, i) => { const w = (i / 18) * TAU; return key(0.36 - 0.17 * Math.cos(w), 0.145 * Math.sin(w)) }), 0.030, g) }
      for (const d of drops) s.put(BEAD, d.p, NONE, { m: PLAIN, c: [0.72, 0.86, 0.90], s: d.r, more: [1.4, 0, 0, 0] })
    },
  }
  return me
}
