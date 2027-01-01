// Hatch: a hen fills an egg box, one egg for every eighth. Each egg grows under her until she has to hop on.
// At the end she calls, and they answer: a wobble, a crack, a peek, and out.
import { add, arc, chase, clamp, curve, dot, hump, inside, lerp, Loose, mix, mul, NONE, norm, pick, qmul, rx, ry, rz, smooth, TAU, turn, type Q, type V3 } from './maths'
import { ball, bone, lathe, melt, sheet, Tube, wrap } from './shapes'
import { CLAY, FEATHER, FUR, GLOSS, PLAIN, SHELL } from './shaders'
import { BEAD, Blink, eye, mixC, type Scene } from './parts'
import type { Stage } from './stage'

const N = 8, GAP = 0.735, cupX = (i: number) => (i - (N - 1) / 2) * GAP - 0.12, RIM = 0.43, SEAT = 0.4, OUT = 3.55, TILT = 0.47, FRONT = -Math.PI / 2
const MILK: V3 = [0.97, 0.89, 0.78], PEACH: V3 = [0.84, 0.42, 0.19], CORAL: V3 = [0.80, 0.105, 0.085], CORN: V3 = [0.92, 0.47, 0.06], YOLK: V3 = [0.97, 0.66, 0.13], BOX: V3 = [0.47, 0.60, 0.66], PINK: V3 = [0.95, 0.36, 0.28], WHITE: V3 = [1.5, 1.5, 1.5]
const EGGS: V3[] = [[0.86, 0.55, 0.42], [0.92, 0.84, 0.70], [0.56, 0.75, 0.70], [0.88, 0.70, 0.56], [0.87, 0.62, 0.36], [0.66, 0.74, 0.52], [0.86, 0.60, 0.57], [0.58, 0.72, 0.80]]
const f4 = (c: V3, f = 1): [number, number, number, number] => [...c, f]
const TRAY = () => sheet(6.5, 1.34, 330, 110, (x, y) => {
  const l = cupX(0) - GAP * 0.5 - 0.04, r = cupX(N - 1) + GAP * 0.5 + 0.04, cx = (l + r) / 2, X = x + cx, k = Math.round((X - cupX(0)) / GAP), c = cupX(clamp(k, 0, N - 1)), d = Math.hypot(X - c, y)
  const qx = Math.max(Math.abs(x) - (r - l) / 2 + 0.2, 0), qy = Math.max(Math.abs(y) - 0.43 + 0.2, 0), edge = Math.hypot(qx, qy) - 0.2, wall = smooth(edge, 0.085, -0.02)
  const near = smooth(Math.abs(y), 0.2, 0.42), dip = near * 0.075 * Math.cos(((X - c) / GAP) * TAU), bowl = 0.3 * smooth(d, 0.355, 0.17)
  return [X, y, edge > 0.085 ? -0.03 : -0.03 + (RIM + 0.03 - dip - bowl) * wall]
})
const EGG = () => lathe(Array.from({ length: 41 }, (_, i): [number, number] => { const a = (i / 40) * Math.PI, z = -Math.cos(a); return [0.222 * Math.sin(a) * (1 - 0.13 * z), 0.285 * z] }), 56)
const BODY = () => wrap(melt(0.16, ball([0, 0, 0], [0.4, 0.36, 0.34]), ball([0.14, 0, 0.02], 0.3), bone([-0.24, 0, 0.1], [-0.47, 0, 0.33], 0.19, 0.1), ball([-0.05, 0, -0.13], [0.33, 0.31, 0.2])), (p) => f4(mixC(MILK, PEACH, smooth(p[0] * 0.7 - p[2] * 0.8, -0.34, -0.6)), 1), 32)
const HEAD = () => wrap(ball([0, 0, 0], [0.2, 0.19, 0.185]), (p) => f4(MILK, mix(0.8, 0.08, smooth(p[0], 0, 0.1))), 18)
const COMB = () => wrap(melt(0.03, ball([0.075, 0, 0.012], [0.052, 0.05, 0.05]), ball([0, 0, 0.035], [0.056, 0.055, 0.072]), ball([-0.078, 0, 0.012], [0.052, 0.05, 0.05])), undefined, 18)
const BEAK = () => wrap(melt(0.03, bone([0, 0, 0], [0.085, 0, -0.018], 0.052, 0.02)), undefined, 12)
const WING = () => wrap(melt(0.08, ball([0, 0, 0], [0.22, 0.06, 0.17]), ball([-0.18, 0, 0.02], [0.14, 0.04, 0.09])), (p) => f4(mixC(MILK, PEACH, smooth(p[0], -0.1, -0.32)), 0.8), 18)
const CLAW = () => wrap(melt(0.014, bone([0, 0, 0.02], [0.11, 0, 0.014], 0.024, 0.015), bone([0, 0, 0.02], [0.085, 0.06, 0.014], 0.024, 0.015), bone([0, 0, 0.02], [0.085, -0.06, 0.014], 0.024, 0.015)), undefined, 22, [0, 0, 0.02])
const PLUME = () => wrap(melt(0.03, ball([0, 0, 0], [0.12, 0.05, 0.012]), bone([-0.1, 0, 0], [-0.17, 0, 0], 0.012, 0.005)), (p) => f4(mixC(MILK, PEACH, smooth(p[0], 0.02, 0.12))), 12)
const CHICK = () => wrap(melt(0.05, ball([0, 0, 0], [0.165, 0.165, 0.15]), ball([0.02, 0, 0.15], [0.152, 0.152, 0.145])), (p) => f4(mixC(YOLK, [1, 0.80, 0.34], smooth(p[2], 0.05, 0.25) * 0.5), mix(1, 0.08, smooth(p[0], 0.06, 0.12) * smooth(p[2], 0.06, 0.12))), 20, [0, 0, 0.06])

/** When each egg starts, how long until it peeks, and until it is out. The last one keeps everybody waiting. */
export const starts = (i: number) => (i < N - 1 ? 1.62 + i * 0.125 : 2.86), peeks = (i: number) => (i < N - 1 ? 0.44 : 0.4), outs = (i: number) => (i < N - 1 ? 0.76 + (i % 3) * 0.03 : 0.72)
const POP = 0.7, DOWN = 1.42, LID = starts(N - 1) + outs(N - 1), FLIGHT = 0.56, WAVE = LID + FLIGHT + 0.22
/** Between two turns, the short way. */
const between = (a: Q, b: Q, k: number): Q => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1, q = a.map((x, i) => mix(x, b[i] * s, k)) as Q, l = Math.hypot(...q) || 1; return q.map((x) => x / l) as Q }
/** A dark round eye with two sparks in it. */
const spark = (s: Stage, at: V3, q: Q, out: number, size: number, open: number, happy: number) => {
  const shut = happy > 0.5, k = shut ? smooth(happy, 0.5, 1) : 1
  eye(s, shut || open < 0.17 ? inside(at, qmul(q, rz(out)), [-size * 0.32, 0, 0]) : at, q, out, size * (shut ? mix(0.8, 1, k) : 1), open * (1 - 0.8 * smooth(happy, 0.1, 0.5)), shut)
  if (shut || open < 0.6) return
  const to = turn(qmul(q, rz(out)), [1, 0, 0]), cam: V3 = [0, -Math.cos(TILT), Math.sin(TILT)]; if (dot(to, cam) < 0.12) return
  const a = norm(add(mul(cam, 0.8), [-0.42, 0, 0.62])), b = norm(add(mul(cam, 0.9), [0.4, 0, -0.32])), put = (d: V3, r: number, far: number) => s.put(BEAD, add(at, mul(d, size * far)), NONE, { m: PLAIN, c: WHITE, s: size * r, more: [0.1, 0, 0, 0] })
  put(a, 0.3 * open, 0.86); put(b, 0.15 * open, 0.9)
}

type Chick = { pop: Loose; yaw: Loose; tip: Loose; hop: Loose; lid: Loose; blink: Blink; joy: number; glad: number; next: number; to: number; run: number }
export function hatch(): Scene {
  const tray = TRAY(), egg = EGG(), body = BODY(), head = HEAD(), comb = COMB(), beak = BEAK(), wing = WING(), claw = CLAW(), plume = PLUME(), chick = CHICK()
  const neck = new Tube(14, 24, () => f4(MILK, 1)), legs = [0, 1].map(() => new Tube(6, 8))
  const squash = new Loose(0, 2.7, 0.34), turnTo = new Loose(-0.95, 2, 0.8), nod = new Loose(0, 2.4, 0.62), tilt = new Loose(0, 2, 0.6), flap = new Loose(0, 4, 0.36), box = new Loose(0, 4.2, 0.26), fluff = new Loose(0, 1.7, 0.6), tail = new Loose(0, 3, 0.28), lift = new Loose(0, 2.6, 0.5), hat = new Loose(0, 3.4, 0.3), blink = new Blink()
  const chicks: Chick[] = Array.from({ length: N }, (_, i) => ({ pop: new Loose(0, 2.7, 0.42), yaw: new Loose(FRONT, 1.7, 0.62), tip: new Loose(0, 2, 0.5), hop: new Loose(0, 2.9, 0.34), lid: new Loose(0, 3.6, 0.32), blink: new Blink(), joy: 0, glad: 0, next: 1 + pick(i) * 2, to: FRONT, run: 0 }))
  const rock = Array.from({ length: N }, () => new Loose(0, 2.6, 0.15)), grown = Array.from({ length: N }, () => new Loose(0, 3, 0.42)), press = new Loose(0, 5, 0.6)
  const plumes: { t: number; p: V3; v: V3; s: number }[] = []
  let t = 0, laid = 0, mode: 'in' | 'sit' | 'lay' | 'back' = 'in', k = 0, from = cupX(0), to = cupX(0), at = cupX(0), air = 0, off = false, idle = 0, was = 0, end = -1, swell = 0, cluck = 9, glad = 0, joy = 0, facing = 0, sleepy = 0, proud = 0, glance = 9, stir = 1.4, wave = -1, over = -2, held = -2, fly = 0, strain = 0, low = 0, hang = 0
  const shed = (x: number, z: number, n: number) => { for (let i = 0; i < n; i++) plumes.push({ t: 0, p: [x - 0.1 + i * 0.12, -0.25, z], v: [(i - (n - 1) / 2) * 0.9 + 0.5, -2.5 - pick(i + t) * 0.5, 1.5 + pick(i * 3 + t) * 0.5], s: pick(i + t * 7) * TAU }) }
  const land = (hard: number) => { squash.v -= 6 * hard; tail.v -= 5 * hard; box.v -= 0.75 * hard; nod.v += 2.4 * hard; rock.forEach((r, i) => { if (i < laid) r.v += (i % 2 ? 1 : -1) * 1.5 * hard * Math.exp(-Math.abs(at - cupX(i)) * 0.7) }) }
  /** What is under the pointer: -2 nothing, -1 the hen, or the number of an egg. */
  const under = (p: [number, number] | null) => { if (!p) return -2; const x = 0.34 + p[0] * 3.95, z = 0.8 + p[1] * 2.07; if (Math.abs(x - at) < 0.5 && z > 0.15 && z < 1.9) return -1; const i = Math.round((x - cupX(0)) / GAP); return i >= 0 && i < laid && z > 0.05 && z < 1.35 ? i : -2 }
  const out = (i: number) => chicks[i].pop.x > 0.6
  const cheer = (i: number, up = 2.6) => { const c = chicks[i]; c.hop.v += up; c.lid.v += up * 0.55; c.glad = 1.1; me.cues.push('chirp') }
  const me: Scene = {
    view: { wide: 7.9, high: 3.69, mid: [0.34, 0, 0.8], tilt: TILT }, bar: [cupX(0) - 0.4, cupX(7) + 0.4], cues: [], tones: new Array(12).fill(1), band: 5, look: null, done: false,
    press(on, p) { held = on ? under(p) : -2; if (held >= 0 && !out(held)) rock[held].v += 2 },
    poke(p) {
      const i = p ? under(p) : -1
      if (i >= 0) { if (out(i)) cheer(i); else { rock[i].v += pick(t) > 0.5 ? 5 : -5; me.cues.push('click') } return }
      cluck = 0; glad = 1.2; idle = 0; me.cues.push('cluck'); flap.v += 9; squash.v += 3.4; tail.v += 5
      if (me.done) wave = 0; else if (pick(t) > 0.5) shed(at, 1, 1)
    },
    step(dt, v) {
      t += dt; cluck += dt; glance += dt; glad -= dt; blink.step(dt)
      if (Math.abs(v - was) > 0.01) { if (sleepy > 0.5) { squash.v += 4; tail.v += 6; flap.v += 7 } idle = 0 } else idle += dt
      was = v
      if (v < 99.5 && end >= 0) { end = -1; me.done = false; wave = -1 }
      const want = v >= 100 ? N : Math.min(N - 1, Math.floor(v / 12.4)), away = Math.abs(want - laid), part = laid >= N - 1 ? clamp((v - 86.8) / 12.2) : clamp((v - laid * 12.4) / 12.4)
      if (end < 0) {
        if (mode === 'sit') {
          air = Math.max(0, air - dt * 3.4)
          if (laid < want) { if (laid === N - 1) { if (v >= 100) end = 0 } else { mode = 'lay'; k = 0; from = at; to = cupX(laid + 1); off = false } }
          else if (laid > want && fly <= 0 && air <= 0 && chicks.every((c) => c.pop.x < 0.04 && c.run < 0.04)) { mode = 'back'; k = 0; from = at; to = cupX(laid - 1); off = false }
        } else {
          // crouch, jump, land: the crouch is what makes the jump look like hers
          k = Math.min(1, k + dt / (mode === 'in' ? 0.42 : mode === 'lay' ? 0.6 / (1 + 0.32 * Math.max(0, away - 1)) : (from > cupX(N - 1) + 0.4 ? 0.5 : 0.34 / (1 + 0.14 * away))))
          const u = mode === 'in' ? 0.5 + k / 2 : clamp((k - 0.24) / 0.76)
          if (mode !== 'in' && k > 0.24 && !off) { off = true; squash.v += 7; tail.v += 5; flap.v += 7; if (mode === 'lay') { rock[laid].v += 2.6; grown[laid].v += 2.2; laid++; me.cues.push('pop') } }
          at = mix(from, to, mix(u, smooth(u), 0.45)); air = arc(u) * (mode === 'in' ? 0.55 : 0.4 + 0.1 * Math.abs(to - from))
          if (k >= 1) { const laying = mode === 'lay'; if (mode === 'back') laid--; mode = 'sit'; air = 0; me.cues.push('land'); land(laying ? 1 : 0.7); if (laying) glance = 0 }
        }
      } else {
        const e0 = end; end += dt; const passed = (x: number) => e0 < x && end >= x
        if (passed(POP)) { me.cues.push('bigpop'); laid = N; grown[N - 1].v += 2; squash.v += 10; flap.v += 16; tail.v += 8; box.v -= 1.4; shed(at, 0.9, 1); from = at; rock[N - 1].v = 3.4 }
        if (end > POP) { const u = clamp((end - POP) / (DOWN - POP)); at = mix(from, OUT, mix(u, smooth(u), 0.4)); air = u < 1 ? 0.98 * arc(u) : 0 }
        if (passed(DOWN)) { land(1.3); me.cues.push('thud') }
        if (passed(DOWN + 0.1)) { cluck = 0; me.cues.push('cluck') }
        for (let i = 0; i < N; i++) { const s = starts(i); if (passed(s + 0.12)) me.cues.push('crack'); if (passed(s + outs(i))) { me.cues.push('chirp'); chicks[i].lid.v += i < N - 1 ? 1.5 : 0; chicks[i].glad = 0.9 } }
        if (passed(LID + FLIGHT)) { hat.v -= 5; squash.v -= 3.5; glad = 99; me.cues.push('click') }
        if (passed(LID + FLIGHT + 0.12)) me.done = true
        if (passed(WAVE)) wave = 0
      }
      if (end < 0 && glad > 9) glad = 0
      if (wave >= 0) { const w0 = wave; wave += dt; for (let i = 0; i < N; i++) { const s = (N - 1 - i) * 0.075; if (w0 <= s && wave > s && out(i)) cheer(i, 2.5) } if (wave > 1) wave = -1 }
      // the next egg grows under her and lifts her, little by little
      const sitting = mode === 'sit' && end < 0 && air <= 0
      strain = chase(strain, end >= 0 && end < POP ? smooth(end, 0, 0.5) : 0, 14, 9, dt); swell = chase(swell, sitting ? part : 0, 9, 5, dt); lift.go(end >= 0 ? (end < POP ? 0.17 : 0) : (sitting || (mode === 'lay' && !off)) ? smooth(part) * 0.17 : 0, dt)
      grown.forEach((g, i) => { g.go(i < laid ? 1 : i === laid && (sitting || end >= 0 || (mode === 'lay' && !off)) ? 0.4 + 0.6 * smooth(part) : 0, dt) })
      sleepy = chase(sleepy, sitting && glad < 0 && !me.still ? smooth(idle, 4.2, 5.8) : 0, sitting && idle > 1 ? 3 : 9, 3, dt)
      const asks = sitting ? Math.max(smooth(idle, 0.9, 1.3) * (1 - sleepy), joy) : 0, [lx, ly] = me.look ?? [0, 0], peers = hump(end, 2.72, 3.05, LID - 0.12, LID + 0.05)
      proud = chase(proud, end > LID + FLIGHT - 0.1 ? 1 : 0, 6, 4, dt); const stands = end < 0 && at > cupX(N - 1) + 0.4 && air <= 0; low = chase(low, end > POP + 0.3 || stands ? 1 : 0, 9, 7, dt); facing = chase(facing, end > DOWN || (stands && facing > 0.5) ? 1 : 0, 6.5, 6.5, dt); hang = chase(hang, air > 0.03 ? 1 : 0, 26, 22, dt); joy = chase(joy, glad > 0 || proud > 0.9 ? 1 : 0, 16, 9, dt)
      const back = hump(glance, 0.1, 0.24, 0.5, 0.72) * (away > 1 ? 0 : 1), side = (x: number) => clamp((lx * 3.95 + 0.34 - x) * 0.4, -0.6, 0.6)
      const watch = me.look ? FRONT + side(at) : FRONT + 0.22 * Math.sin(t * 0.8), aim = end > DOWN ? mix(-Math.PI + 0.5, FRONT + 0.1 + (me.look ? side(at) : 0.12 * Math.sin(t * 0.7)), proud) : mode === 'lay' ? -0.6 : mix(mix(-0.95, watch, asks), -2.35, back)
      turnTo.go(aim, dt); nod.go(back * 0.32 + asks * (-0.04 - ly * 0.16) + sleepy * 0.42 + strain * 0.24 + peers * 0.3 - (air > 0 ? 0.12 : 0) + 0.03 * Math.sin(t * 2.3) - proud * 0.05, dt); tilt.go(asks * 0.2 * Math.sin(t * 0.9) + peers * 0.3 + proud * 0.1 * Math.sin(t * 2.2) + back * 0.12, dt)
      squash.go(mode === 'lay' && !off ? -0.3 : mode === 'back' && !off ? -0.2 : -strain * 0.3 - (held === -1 ? 0.34 : 0), dt); flap.go(air > 0.02 && mode !== 'in' ? 0.8 + 0.5 * Math.sin(t * 38) : 0.02 + swell * 0.05 + (sitting ? joy * (0.42 + 0.26 * Math.sin(t * 30)) : 0) + proud * (0.1 + 0.08 * Math.sin(t * 2.2)), dt)
      box.go(0, dt); fluff.go(swell * 0.5 + sleepy * 0.9 + strain * 0.5, dt); tail.go(0, dt); hat.go(0, dt); press.go(held === -1 ? 1 : 0, dt)
      // life in the shells: now and then one of them moves, more often as the end comes near
      stir -= dt; if (stir < 0) { stir = mix(2.4, 0.9, v / 100) * (0.7 + 0.6 * pick(t)); if (laid > 1 && end < 0) rock[Math.floor(pick(t * 3) * laid)].v += pick(t * 5) > 0.5 ? 2.2 : -2.2 }
      const on = under(me.look); if (on !== over) { over = on; if (on >= 0 && !out(on)) rock[on].v += 1.7 }
      rock.forEach((r, i) => r.go(0, dt))
      chicks.forEach((c, i) => {
        const e = end >= 0 ? end - starts(i) : -1
        if (e >= 0) c.run = Math.max(c.run, smooth(e, 0.1, peeks(i))); else if (c.pop.x < 0.06) c.run = Math.max(0, c.run - dt * 6)
        c.pop.feel(end < 0 ? 4 : 2.7, end < 0 ? 0.9 : 0.42).go(e > outs(i) ? (held === i ? 0.62 : 1) : e > peeks(i) ? 0.3 : 0, dt)
        if (end < 0 && c.pop.x < 0) { c.pop.x = 0; c.pop.v = 0 }
        if (e > 0 && e < peeks(i)) rock[i].v += Math.cos(e * 30) * mix(10, 34, e / peeks(i)) * dt * 2
        if (end > DOWN + 0.1 && end < starts(0) + 0.05 && Math.abs(end - DOWN - 0.12 - i * 0.02) < dt) rock[i].v += i % 2 ? 1.6 : -1.6
        c.glad -= dt; c.joy = chase(c.joy, c.glad > 0 || (over === i && c.pop.x > 0.8) ? 1 : 0, 18, 10, dt); c.blink.step(dt); c.hop.go(0, dt); c.lid.go(0, dt)
        c.next -= dt; if (c.next < 0) { c.next = 1.1 + Math.random() * 2.4; const r = Math.random(); c.to = r < 0.3 ? FRONT + 0.5 : r < 0.7 ? FRONT : FRONT + (Math.random() - 0.5) * 1.2; if (r > 0.8 && end > WAVE + 1 && c.pop.x > 0.9) { c.hop.v += 1.3; c.lid.v += 0.6 } }
        const peek = e > peeks(i) && e < outs(i); c.yaw.go(peek ? FRONT + (i % 2 ? 0.35 : -0.35) * Math.sin((e - peeks(i)) * 16) : me.look && end > WAVE ? FRONT + side(cupX(i)) : e < outs(i) + 0.6 ? FRONT : c.to, dt); c.tip.go(over === i ? 0.22 : 0.07 * Math.sin(t * 1.6 + i * 1.3), dt)
      })
      fly = clamp(fly + (end >= LID ? dt / FLIGHT : end < 0 ? -dt / 0.3 : 0))
      for (const p of plumes) p.t += dt; while (plumes.length && plumes[0].t > 2.8) plumes.shift()
    },
    draw(s: Stage) {
      s.put(tray, [0, 0, box.x * 0.1], NONE, { m: CLAY, c: BOX })
      // her
      const tremble = strain * 0.009 * Math.sin(t * 62), breath = 0.012 * Math.sin(t * (sleepy > 0.5 ? 1.8 : 3)) * (1 + sleepy * 1.2), ground = mix(SEAT + 0.33, 0.55, Math.max(facing, low)) + lift.x, z = ground + air + (air ? 0 : box.x * 0.08) - sleepy * 0.04
      const sq = clamp(squash.x, -0.45, 0.5), fat = 1 + fluff.x * 0.07 + breath, size: V3 = [fat * (1 - sq * 0.36), fat * (1 - sq * 0.36), fat * (1 + sq * 0.5)]
      const bob = proud * 0.05 * Math.sin(t * 4.4), ang = mix(mix(-0.78, -Math.PI + 0.62, facing), FRONT - 0.42, proud * facing), fwd = rz(ang), lean = qmul(fwd, ry(clamp(-tail.x * 0.35, -0.3, 0.3) - strain * 0.08), rx(bob)), hc: V3 = [at + tremble, 0.02, z - Math.max(0, -sq) * 0.1]
      s.put(body, hc, lean, { m: FEATHER, fur: 0.05, s: size, more: [-1.4, 0, -0.5, 0] })
      for (const y of [1, -1]) { const a = clamp(flap.x, -0.1, 1.5); s.put(wing, inside(hc, lean, [-0.02 - a * 0.03, y * (0.325 * size[1] + a * 0.09), 0.03 + a * 0.12]), qmul(lean, rx(y * (a * 1.1 + 0.08)), rz(y * 0.12), ry(-0.1 - a * 0.12)), { m: FEATHER, fur: 0.04, more: [-1.4, 0, -0.4, 0] }) }
      const peer = hump(end, 2.72, 3.05, LID - 0.12, LID + 0.05), rel = clamp(turnTo.x - ang, -1.25, 1.25), hq = qmul(rz(ang + rel), ry(nod.x), rx(tilt.x)), base = inside(hc, lean, [0.12 * size[0], 0, 0.1 * size[2]])
      const hp = add(inside(hc, lean, [0.2 + peer * 0.14, 0, 0.5 + sq * 0.2 - sleepy * 0.13 - strain * 0.13 - peer * 0.07 - press.x * 0.05]), [Math.cos(ang + rel) * 0.035, Math.sin(ang + rel) * 0.035, 0.01 * Math.sin(t * 3 - 0.6)])
      neck.bend(curve([base, lerp(base, hp, 0.55), inside(hp, hq, [-0.02, 0, -0.02])], 14), (u) => mix(0.29, 0.178, smooth(u, 0, 0.95)) * (1 + fluff.x * 0.07)); s.put(neck, [0, 0, 0], NONE, { m: FEATHER, fur: 0.042, more: [0, 0, -1.4, 0] })
      s.put(head, hp, hq, { m: FEATHER, fur: 0.024, more: [-1, 0, -0.6, 0] })
      const on = (p: V3) => inside(hp, hq, p), wob = clamp(tail.v * 0.02, -0.35, 0.35), talk = cluck < 0.5 ? Math.abs(Math.sin(cluck * 20)) : air > 0.3 && end >= 0 ? 0.8 : 0, tuck = smooth(fly, 0.8, 1)
      if (tuck < 0.98) s.put(comb, on([-0.01, 0, 0.18]), qmul(hq, ry(wob)), { m: PLAIN, c: CORAL, more: [0.35, 0, 0, 0], s: 1.05 * (1 - tuck) + 0.01 })
      s.put(beak, on([0.182, 0, -0.012]), qmul(hq, ry(-talk * 0.2)), { m: GLOSS, c: CORN, s: 0.86, more: [0.1, 0, 0, 0] }); s.put(beak, on([0.176, 0, -0.034]), qmul(hq, ry(0.16 + talk * 0.42)), { m: GLOSS, c: mixC(CORN, [0.6, 0.2, 0.03], 0.4), s: [0.66, 0.68, 0.5], more: [0.08, 0, 0, 0] })
      s.put(BEAD, on([0.158, 0, -0.128]), qmul(hq, rx(wob), ry(0.25)), { m: PLAIN, c: CORAL, s: [0.026, 0.034, 0.042], more: [0.35, 0, 0, 0] })
      const blush = clamp(0.35 + strain * 0.5 + joy * 0.35)
      for (const y of [1, -1]) {
        spark(s, on([0.146, y * 0.112, 0.036]), hq, y * 0.66, 0.047, strain > 0.3 ? 0 : (1 + Math.min(0.12, air * 0.4)) * (air > 0.25 || me.still ? 1 : blink.open) * (1 - smooth(sleepy, 0.2, 0.65)), joy * (strain > 0.3 ? 0 : 1))
        s.put(BEAD, on([0.119, y * 0.147, -0.043]), qmul(hq, rz(y * 0.9)), { m: PLAIN, c: mixC(MILK, PINK, 0.35 + blush * 0.5), s: [0.012, 0.034, 0.024], more: [0.05, 0, 0, 0] })
      }
      if (air > 0.02 || hang > 0.02 || low > 0.02) for (const [i, y] of [1, -1].entries()) {
        const hip = inside(hc, lean, [-0.02, y * 0.13, -0.2]), tucked = inside(hc, fwd, [-0.06 + 0.035 * Math.sin(t * 30 + y * 1.5) * hang, y * 0.13, -0.45]), foot = lerp([at + Math.sin(ang) * -y * 0.12, 0.02 + Math.cos(ang) * y * 0.12, low > 0.5 || end > 0 ? 0 : tucked[2]], tucked, hang)
        legs[i].bend(curve([hip, lerp(hip, foot, 0.5), [foot[0], foot[1], foot[2] + 0.02]], 6), () => 0.028); s.put(legs[i], [0, 0, 0], NONE, { m: PLAIN, c: CORN, more: [0.3, 0, 0, 0] }); s.put(claw, foot, qmul(fwd, ry(0.6 * hang)), { m: PLAIN, c: CORN, s: 1.1, more: [0.3, 0, 0, 0] })
      }
      // the eggs, and who is in them
      for (let i = 0; i < N; i++) {
        const g = clamp(grown[i].x, 0, 1.12); if (g < 0.03 || (i > laid)) continue
        const c = chicks[i], r = clamp(rock[i].x, -1.4, 1.4) * 0.17, q = qmul(ry(r), rx(r * 0.25), rz(pick(i + 4) * 6)), foot: V3 = [cupX(i), 0, SEAT - 0.27 + box.x * 0.08], p = add(foot, turn(q, [0, 0, 0.285 * g])), look = { m: SHELL, c: EGGS[i], seed: i * 0.37 + 0.2, s: g }, cut = 0.035, o = clamp(c.pop.x, 0, 1.25)
        if (c.run < 0.99 && o < 0.02) { s.put(egg, p, q, { ...look, more: [cut, 0, 0, c.run] }); continue }
        s.put(egg, p, q, { ...look, more: [cut, -1, 0, 1] })
        // the lid rides on the head from the very first peek, so nothing ever jumps
        const grow = mix(0.7, 1, smooth(o, 0, 0.9)), cq = qmul(ry(r * 0.6), rz(c.yaw.x), rx(c.tip.x), ry(0.03 * Math.sin(t * 3 + i))), hop = c.hop.x * 0.1, st = clamp(c.pop.v * 0.018 + c.hop.v * 0.02, -0.14, 0.14), cp: V3 = add(foot, turn(ry(r * 0.6), [0, -0.012, 0.285 + mix(-0.15, 0.14, o) + Math.max(-0.05, hop)])), body3: V3 = [grow * (1 - st * 0.6), grow * (1 - st * 0.6), grow * (1 + st)], on2 = (v: V3) => inside(cp, cq, [v[0] * body3[0], v[1] * body3[1], v[2] * body3[2]])
        const chirp = clamp(c.glad > 0.5 ? Math.abs(Math.sin(c.glad * 17)) : 0)
        s.put(chick, cp, cq, { m: FUR, fur: 0.034, s: body3, more: [-0.5, 0, -0.9, 0] })
        for (const y of [1, -1]) {
          spark(s, on2([0.143, y * 0.076, 0.176]), cq, y * 0.5, 0.033 * grow, me.still ? 1 : c.blink.open, c.joy); s.put(BEAD, on2([0.126, y * 0.116, 0.128]), qmul(cq, rz(y * 0.75)), { m: PLAIN, c: mixC(YOLK, PINK, 0.72), s: [0.01, 0.026, 0.017], more: [0.05, 0, 0, 0] })
          if (o > 0.4) s.put(BEAD, on2([-0.005, y * 0.166, 0.0 + c.joy * 0.025]), qmul(cq, rx(y * (0.2 + c.joy * (0.7 + 0.25 * Math.sin(t * 24))))), { m: FUR, fur: 0.026, c: YOLK, s: [0.07, 0.024, 0.052], more: [-0.5, 0, -0.9, 0] })
        }
        s.put(BEAD, on2([-0.02, 0, 0.292]), qmul(cq, ry(-0.5), rx(st * 3)), { m: FUR, fur: 0.03, c: YOLK, s: [0.022, 0.02, 0.05], more: [-0.6, 0, 0.6, 0] })
        s.put(beak, on2([0.16, 0, 0.142]), qmul(cq, ry(-chirp * 0.2)), { m: GLOSS, c: CORN, s: 0.52, more: [0.08, 0, 0, 0] }); s.put(beak, on2([0.156, 0, 0.128]), qmul(cq, ry(0.15 + chirp * 0.45)), { m: GLOSS, c: [0.75, 0.28, 0.04], s: [0.4, 0.42, 0.32], more: [0.08, 0, 0, 0] })
        const worn = smooth(o, 0.25, 0.9), capQ = between(q, qmul(cq, rx((pick(i + 2) - 0.5) * 0.3 * worn), ry(-0.14 * worn), rz(pick(i + 4) * 6 + Math.PI / 2 * worn)), worn), cap: V3 = add(on2([-0.012 * worn, 0, 0.215]), [0, 0, Math.max(0, c.lid.x) * 0.16])
        if (i === N - 1 && fly > 0) { const u = smooth(fly) * 0.35 + fly * 0.65, hatQ = qmul(hq, ry(-0.12), rx(0.1)), a = lerp(cap, add(inside(hp, hq, [-0.02, 0, 0.1]), [0, 0, Math.max(-0.02, hat.x * 0.1)]), u), full = mix(1, 1.12, u); s.put(egg, [a[0], a[1], a[2] + 0.72 * arc(fly)], qmul(between(capQ, hatQ, u), ry(u * TAU)), { ...look, s: full, more: [cut, 1, 0, 1] }) }
        else s.put(egg, cap, capQ, { ...look, more: [cut, 1, 0, 1] })
      }
      for (const p of plumes) { const slow = (1 - Math.exp(-2.6 * p.t)) / 2.6, z2 = Math.max(0.03, p.p[2] + p.v[2] * slow - 0.62 * Math.max(0, p.t - 0.25)), sway = Math.sin(p.t * 2.7 + p.s), gone = smooth(p.t, 0, 0.12) * smooth(p.t, 2.7, 2); s.put(plume, [p.p[0] + p.v[0] * slow + 0.2 * sway * clamp(p.t), p.p[1] + p.v[1] * slow, z2], qmul(rx(smooth(z2, 0.03, 0.4) * (0.95 + 0.3 * sway)), rz(p.s + 0.5 * Math.cos(p.t * 2.7 + p.s))), { m: PLAIN, s: 1.15 * gone + 0.001, more: [0.05, 0, 0, 0] }) }
    },
  }
  return me
}
