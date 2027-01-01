// Long: a sausage dog who is the loading bar. His front walks to supper, his back stays in bed.
import { arc, chase, clamp, curve, hump, inside, Loose, mix, NONE, pick, qmul, rx, ry, rz, smooth, TAU, type V3 } from './maths'
import { ball, bone, capped, cushion, lathe, melt, Tube, wrap } from './shapes'
import { CORD, FUR, GLOSS, KNIT, PLAIN } from './shaders'
import { BEAD, Blink, eye, Foot, mixC, type Scene } from './parts'
import type { Stage } from './stage'

const COAT: V3 = [0.33, 0.115, 0.042], TAN: V3 = [0.70, 0.36, 0.13], NOSE: V3 = [0.014, 0.010, 0.010], BED: V3 = [0.036, 0.105, 0.073], PINK: V3 = [0.72, 0.17, 0.17]
const TOP = 0.2, BACK = -2.5, NEAR = -1.42, FAR = 1.92, SHORT = 1.12, HIPS = TOP + 0.47, THICK = 0.265, BOWL = 3.5
const t3 = (c: V3, f = 1): [number, number, number, number] => [c[0], c[1], c[2], f]
const HEAD = () => wrap(melt(0.09, ball([0, 0, 0.02], [0.255, 0.225, 0.225]), bone([0.1, 0, -0.03], [0.47, 0, -0.105], 0.15, 0.088), ball([0.06, 0.12, -0.06], 0.13), ball([0.06, -0.12, -0.06], 0.13), ball([0.18, 0.085, 0.105], 0.075), ball([0.18, -0.085, 0.105], 0.075), bone([0.2, 0, -0.14], [0.4, 0, -0.165], 0.075, 0.06)), (p) => {
  const side = Math.abs(p[1]), low = smooth(p[2] + p[0] * 0.24, 0.045, -0.045) * smooth(p[0], 0.0, 0.16), brow = 1 - smooth(Math.hypot(p[0] - 0.215, (side - 0.095) * 1.1, p[2] - 0.172), 0.022, 0.042)
  return t3(mixC(COAT, TAN, clamp(low + brow)), mix(1, 0.35, smooth(p[0], 0.12, 0.42)) * mix(0.12, 1, smooth(Math.hypot(p[0] - 0.235, side - 0.135, p[2] - 0.07), 0.045, 0.1)))
}, 34)
// an ear hangs from its top edge
const EAR = () => wrap(melt(0.06, ball([0, 0, -0.04], [0.09, 0.045, 0.09]), ball([-0.015, 0, -0.27], [0.15, 0.04, 0.19])), () => t3(mixC(COAT, [0.09, 0.028, 0.013], 0.62)), 18, [0, 0, -0.18])
const PAW = () => wrap(melt(0.03, ball([0, 0, 0.065], [0.105, 0.088, 0.075]), ball([0.085, 0.045, 0.045], 0.045), ball([0.1, 0, 0.045], 0.047), ball([0.085, -0.045, 0.045], 0.045)), () => t3(TAN, 0.6), 14, [0, 0, 0.05])
const RUMP = () => wrap(melt(0.1, ball([0, 0, 0], [0.27, 0.262, 0.262]), ball([-0.04, 0.11, -0.1], 0.18), ball([-0.04, -0.11, -0.1], 0.18)), (p) => t3(mixC(COAT, TAN, smooth(p[2], -0.12, -0.24) * 0.8)), 20)
const CHEST = () => wrap(melt(0.1, ball([0, 0, 0], [0.26, 0.262, 0.262]), ball([0.09, 0, -0.06], 0.2)), (p) => t3(mixC(COAT, TAN, smooth(p[2] - p[0] * 0.3, -0.12, -0.24) * 0.9)), 20)
const DISH = () => lathe([[0, 0], [0.3, 0], [0.345, 0.012], [0.36, 0.03], [0.345, 0.075], [0.335, 0.15], [0.338, 0.185], [0.33, 0.2], [0.315, 0.202], [0.303, 0.19], [0.29, 0.12], [0.2, 0.075], [0, 0.07]], 56)
const KIBBLE = () => wrap(melt(0.02, ball([0, 0, 0], [0.05, 0.05, 0.03]), ball([0.03, 0.02, 0], 0.028)), undefined, 6)

export function long(): Scene {
  const head = HEAD(), ear = EAR(), paw = PAW(), rump = RUMP(), chest = CHEST(), dish = DISH(), kibble = KIBBLE(), bed = cushion(6.1, 1.42, TOP * 1.04)
  const piping = new Tube(160, 7), bodyT = new Tube(72, 34, () => t3(COAT)), knit = new Tube(110, 40), neck = new Tube(14, 24, () => t3(COAT)), tail = new Tube(16, 10, (t) => t3(mixC(COAT, TAN, smooth(t, 0.75, 1)), 1.2)), legs = [0, 1, 2, 3].map(() => new Tube(8, 14, (t) => t3(mixC(COAT, TAN, smooth(t, 0.35, 0.75)), 0.8))), collar = [0, 1].map(() => new Tube(10, 40))
  piping.bend(Array.from({ length: 161 }, (_, i): V3 => { const t = (i / 160) * TAU, e = (x: number, k: number) => Math.sign(x) * Math.abs(x) ** k; return [e(Math.cos(t), 0.16) * 3.065, e(Math.sin(t), 0.34) * 0.725, TOP * 0.5] }), () => 0.024)
  const feet = [0, 1].map((i) => new Foot([BACK, i ? -0.15 : 0.15, TOP], 0.1)).concat([0, 1].map((i) => new Foot([NEAR + (i ? 0.1 : -0.1), i ? -0.15 : 0.15, TOP], 0.24)))
  const sag = new Loose(0, 2.6, 0.28), jolt = new Loose(0, 3.4, 0.22), earA = new Loose(0, 2.7, 0.24), earB = new Loose(0, 2.9, 0.24), yaw = new Loose(-0.4, 1.7, 0.8), nod = new Loose(0, 2.1, 0.7), roll = new Loose(0, 1.7, 0.6), squeeze = new Loose(0, 3, 0.3), hop = new Loose(0, 3.2, 0.35)
  const blink = new Blink()
  let front = NEAR, back = BACK, t = 0, idle = 0, was = 0, end = -1, speed = 0, down = 0, wag = 0, wagAt = 0, wave = 0, bark = 9, shake = 0, reel = SHORT, landed = false
  const lifted = [false, false, false, false]
  const me: Scene = {
    view: { wide: 7.5, high: 3.5, mid: [0.36, 0, 0.52], tilt: 0.45 }, bar: [-3.05, 3.05], look: null, done: false, band: 5,
    cues: [], tones: [0.80, 0.41, 0.06, 0.84, 0.74, 0.56, 0.42, 0.05, 0.035, 0.42, 0.05, 0.035],
    poke() { bark = 0; me.cues.push('woof'); hop.v += 2.4; sag.v -= 1.6; idle = 0 },
    step(dt, value) {
      t += dt; bark += dt; blink.step(dt)
      if (Math.abs(value - was) > 0.01) idle = 0; else idle += dt
      const again = value < was - 0.5 && value < 99.5; was = value
      if (again && end >= 0) { end = -1; me.done = false; landed = false }
      const goal = mix(NEAR, FAR, Math.min(value, 99) / 99), before = front
      if (value >= 100 && end < 0 && Math.abs(front - FAR) < 0.06) end = 0
      if (end < 0) {
        front = chase(front, goal, 9, 7, dt)
        // going back to the start: his back end walks home first, and pulls the rest along
        if (back > BACK) { back = chase(back, BACK, 8, 7.5, dt); front = Math.max(front, back + SHORT * 0.9) }
      } else {
        end += dt; const e = end
        if (e < 0.72) front = FAR + 0.09 * smooth(e, 0, 0.6) + 0.006 * Math.sin(e * 70)
        else if (e < 1.06) back = mix(BACK, front - SHORT * 0.86, ((e - 0.72) / 0.34) ** 1.9)
        else {
          if (!landed) { landed = true; me.cues.push('boing'); jolt.v += 4.6; squeeze.v += 9; earA.v += 14; earB.v += 12; nod.v += 7; sag.v += 2 }
          const f = FAR + 0.42 * smooth(e, 1.06, 1.3) + 0.1 * smooth(e, 2.2, 2.7); front = f; back = chase(back, f - SHORT, 7, 5, dt)
          if (e > 1.5) me.done = true
        }
      }
      speed = mix(speed, (front - before) / dt, 1 - Math.exp(-14 * dt))
      const L = front - back, taut = clamp((L - SHORT) / (FAR - BACK - SHORT)), sleepy = end < 0 ? smooth(idle, 4.2, 6) : 0
      down = chase(down, sleepy, 4, 3, dt)
      reel = end < 0 ? Math.max(L, chase(reel, L, 6, 7, dt)) : chase(reel, Math.max(L, 2.1), 9, 14, dt)
      sag.go(0.16 * taut + 0.05 * Math.sin(front * 7.4) * clamp(Math.abs(speed)) - (end > 0 && end < 0.72 ? 0.10 * smooth(end, 0, 0.5) : 0), dt); jolt.go(0, dt); squeeze.go(0, dt); hop.go(0, dt)
      wave = Math.exp(-bark * 2.2) * 0.05
      const glad = end > 1.3 ? 1 : end > 0 ? 0.3 : clamp(0.35 + Math.abs(speed) * 0.5) * (1 - down) + (bark < 1.4 ? 0.6 : 0); wag = mix(wag, glad, 1 - Math.exp(-5 * dt)); wagAt += dt * (7 + 13 * wag)
      // where he looks
      const eats = end > 2.15 ? hump(end % 7.2, 2.15, 2.7, 4.9, 5.3) + (end > 7.2 ? hump(end % 7.2, 0.6, 1.1, 1.9, 2.15) * 0 : 0) : 0, strain = end >= 0 && end < 0.72 ? smooth(end, 0, 0.3) : 0
      const asks = end < 0 ? smooth(idle, 0.9, 1.3) * (1 - down) : end > 1.5 ? 1 - eats : 0, [lx, ly] = me.look ?? [0, 0]
      yaw.go(mix(-0.42, -1.42 + (me.look ? lx * 0.5 : 0.12 * Math.sin(t * 0.7)), asks) + down * -0.35 + (me.look ? -0.15 : 0), dt)
      nod.go(mix(0.05 + 0.05 * Math.sin(front * 14) * clamp(Math.abs(speed)), -0.02 - ly * 0.22, asks) + down * 0.2 - strain * 0.12 + eats * (0.98 + 0.12 * Math.sin(end * 15)), dt)
      roll.go(asks * (end > 0 ? 0.1 : 0.3 * Math.sin(t * 0.8 + 1)) , dt)
      earA.go(-speed * 0.05 + nod.v * 0.05 + yaw.v * 0.06, dt); earB.go(-speed * 0.05 + nod.v * 0.05 - yaw.v * 0.05, dt)
      shake = hump(end, 1.62, 1.72, 2.0, 2.15)
      // feet
      const walk = Math.abs(speed), flies = end > 0.72 && end < 1.08
      for (let i = 0; i < 4; i++) {
        const rear = i < 2, s = i % 2 ? -1 : 1, x = rear ? back : front, f = feet[i], mate = feet[rear ? 1 - i : 5 - i]
        if (rear && flies) { const k = (end - 0.72) / 0.36; f.put([x - 0.34 * smooth(k, 0, 0.5) + 0.3 * smooth(k, 0.7, 1), s * 0.17, TOP + 0.34 * arc(k)]); continue }
        const scrabble = rear && strain > 0.2 ? 0.1 * Math.sin(end * 26 + s * 1.57) : 0
        f.step(dt, [x + (rear ? -0.02 : 0.06) + (s > 0 ? 0.05 : -0.05) + down * (rear ? 0.12 : 0.2) + scrabble, s * (0.155 + down * 0.05), TOP], speed * (rear && end < 0 ? 0.3 : 1), mate.down || walk > 4); if (f.lift === 0 && lifted[i]) me.cues.push('step'); lifted[i] = f.lift > 0
      }
    },
    draw(s: Stage) {
      const breath = Math.sin(t * (down > 0.5 ? 1.7 : 3)) * 0.008 * (1 + down * 1.4), low = down * 0.235, e = end, fly = e > 0.72 && e < 1.06 ? arc((e - 0.72) / 0.36) * 0.34 : 0, strain = e >= 0 && e < 0.72 ? smooth(e, 0, 0.35) : 0, tremble = strain * 0.008 * Math.sin(t * 95), shimmy = shake * Math.sin(t * 42)
      const L = front - back, xf = front + jolt.x * 0.5, zf = HIPS + 0.03 - low + hop.x * 0.16 + shimmy * 0.012 - strain * 0.05, zb = HIPS - low + fly - strain * 0.1 + hop.x * 0.05 - squeeze.x * 0.02, xb = back + tremble * 2, taut = clamp((L - SHORT) / 3.3)
      const spine: V3[] = Array.from({ length: 9 }, (_, i) => { const u = i / 8, m = Math.sin(u * Math.PI); return [mix(xb, xf, u), 0.05 * Math.sin(u * TAU + t * 1.1) * taut * m + shimmy * 0.03 * m, mix(zb, zf, u) - sag.x * m + (wave * Math.sin(u * 14 - bark * 22) + 0.018 * Math.sin(u * 9 - front * 8) * clamp(Math.abs(speed) * 0.6)) * m + tremble * m - down * 0.02 * m] })
      const line = curve(spine, 110), thin = THICK * (1 - 0.13 * taut) + breath, plump = 1 + squeeze.x * 0.10
      s.put(bed, [0, 0, 0], NONE, { m: CORD, c: BED, more: [0, 0, 0, 1] }); s.put(piping, [0, 0, 0], NONE, { m: PLAIN, c: [0.62, 0.42, 0.2] })
      for (const f of feet) s.dent(f.p[0], f.p[1], 0.16, 0.035 * (1 - f.lift)); if (down > 0) for (const u of [0.1, 0.9]) s.dent(mix(back, front, u), 0, 0.42, 0.045 * down)
      // body, and the jumper over it
      bodyT.bend(curve(spine, 72), (u) => thin * plump * (1 - 0.14 * smooth(u, 0.02, 0.07) * (1 - smooth(u, 0.95, 0.985)))); s.put(bodyT, [0, 0, 0], NONE, { m: FUR, fur: 0.035 })
      const q0 = rz(0), folds = clamp((reel - L) / 1.0) * 0.6 + clamp(squeeze.x * 0.3)
      s.put(rump, inside(line[0], q0, [0, 0, 0]), qmul(q0, ry(-0.1 + fly * 0.6)), { m: FUR, fur: 0.045, s: thin / THICK * plump })
      const ch = line[110]; s.put(chest, ch, NONE, { m: FUR, fur: 0.045, s: thin / THICK * plump })
      const a = 0.05, b = 0.965, over = Array.from({ length: 111 }, (_, i) => { const u = (a + (b - a) * (i / 110)) * 110, k = Math.min(109, Math.floor(u)), w = u - k; return [0, 1, 2].map((j) => mix(line[k][j], line[k + 1][j], w)) as V3 })
      knit.bend(over, (u, an) => { const f = folds * smooth(u, 0.03, 0.16) * smooth(u, 0.97, 0.84); return thin * plump + 0.024 + 0.012 * Math.sin(an * 3 + u * 9) * f + f * 0.062 * Math.pow(Math.abs(Math.sin(u * 20 + Math.sin(an) * 0.4)), 1.4) }, { reach: reel * 0.92, around: 1 })
      s.put(knit, [0, 0, 0], NONE, { m: KNIT, fur: 0.012, more: [24, 11, 0, 0], seed: 1 })
      for (const k of [0, 1]) { const seg = k ? line.slice(101, 110) : line.slice(3, 12), n = curve(seg, 10), c = n[5], w = 0.17 / Math.max(0.05, Math.hypot(n[10][0] - n[0][0], n[10][2] - n[0][2])); collar[k].bend(n.map((p) => p.map((v, j) => c[j] + (v - c[j]) * w) as V3), (u) => thin * plump + 0.045 * Math.sqrt(1 - (u * 2 - 1) ** 4), { around: 1 }); s.put(collar[k], [0, 0, 0], NONE, { m: KNIT, fur: 0.012, more: [44, 12, 1, 0], seed: 2 }) }
      // legs
      feet.forEach((f, i) => {
        const rear = i < 2, y = i % 2 ? -1 : 1, hip: V3 = [(rear ? xb - 0.02 : xf + 0.02), y * 0.145, (rear ? zb : zf) - 0.12], foot: V3 = [f.p[0] - 0.02, f.p[1], f.p[2] + 0.075], knee: V3 = [mix(hip[0], foot[0], 0.55) + (rear ? -0.07 : 0.035), mix(hip[1], foot[1], 0.5) + y * 0.02, mix(hip[2], foot[2], 0.5)]
        legs[i].bend(curve([hip, knee, foot], 8), (u) => mix(rear ? 0.125 : 0.115, 0.074, smooth(u, 0, 0.8))); s.put(legs[i], [0, 0, 0], NONE, { m: FUR, fur: 0.032 })
        s.put(paw, [f.p[0], f.p[1], f.p[2] - 0.012 * (1 - f.lift)], qmul(rz(y * 0.12), ry(f.lift * (speed >= 0 ? 0.55 : -0.2))), { m: FUR, fur: 0.014 })
      })
      const w = Math.sin(wagAt) * (0.12 + 0.5 * wag), base = inside(line[0], q0, [-0.2, 0, 0.13]); const droop = down * 0.3 + strain * 0.15
      tail.bend(curve([base, [base[0] - 0.13, w * 0.07, base[2] + 0.1 - droop * 0.4], [base[0] - 0.25, w * 0.22, base[2] + 0.26 - droop], [base[0] - 0.29, w * 0.42, base[2] + 0.45 - droop * 1.7]], 16), (u) => mix(0.062, 0.016, u) * capped(1, 0.06)(u)); s.put(tail, [0, 0, 0], NONE, { m: FUR, fur: 0.045 })
      // head
      const eats = clamp((nod.x - 0.3) / 0.6), reachX = strain * 0.09, hq = qmul(rz(yaw.x + shimmy * 0.25), ry(nod.x), rx(roll.x + shimmy * 0.5)), hp: V3 = [ch[0] + 0.33 + reachX + eats * 0.27 - down * 0.02, ch[1] - 0.02 - 0.05 * clamp(-yaw.x), ch[2] + 0.355 - down * 0.27 - strain * 0.03 - eats * 0.2 + 0.012 * Math.sin(front * 14 + 1)]
      neck.bend(curve([[ch[0] + 0.02, ch[1], ch[2] + 0.05], [ch[0] + 0.17, ch[1], ch[2] + 0.19 - down * 0.1 - eats * 0.04], inside(hp, hq, [-0.07, 0, -0.06])], 14), (u) => mix(0.225, 0.165, u)); s.put(neck, [0, 0, 0], NONE, { m: FUR, fur: 0.04 })
      s.put(head, hp, hq, { m: FUR, fur: 0.034 })
      const at = (v: V3) => inside(hp, hq, v)
      s.put(BEAD, at([0.545, 0, -0.072]), hq, { m: GLOSS, c: NOSE, s: [0.048, 0.062, 0.046], more: [0.8, 0, 0, 0] })
      const happy = (e > 1.62 && eats < 0.3 && e > 4.9) || (bark < 0.55 && e < 0), open = strain > 0.3 ? 0 : down > 0.6 ? 0 : blink.open * (1 - smooth(down, 0.1, 0.6)) * (e > 0.72 && e < 1.4 ? 1.12 : 1)
      for (const y of [1, -1]) {
        eye(s, at([0.258, y * 0.146, 0.076]), hq, y * 0.6, 0.056, open, happy, 0.12)
        const flap = (y > 0 ? earB : earA).x, up = shake * Math.sin(t * 42 + y) * 0.9; s.put(ear, at([-0.035, y * 0.205, 0.165]), qmul(hq, ry(-clamp(flap, -1.2, 1.2) - nod.x * 0.75), rx(y * (0.22 + Math.abs(flap) * 0.35) + up)), { m: FUR, fur: 0.02, c: [0.9, 0.9, 0.9] })
      }
      const pant = Math.max(strain, bark < 0.4 ? 1 : 0, e > 5 && happy ? 1 : 0, clamp(Math.abs(speed) * 0.7 - 0.4)); if (pant > 0.1) s.put(BEAD, at([0.40, 0, -0.195 - 0.03 * pant]), qmul(hq, ry(0.5 + 0.12 * Math.sin(t * 13))), { m: GLOSS, c: PINK, s: [0.085 * pant, 0.05, 0.016], more: [0.25, 0, 0, 0] })
      // supper
      const clink = eats * 0.012 * Math.sin(t * 15); s.put(dish, [BOWL + clink, -0.02, 0], rx(clink * 0.6), { m: GLOSS, c: [0.80, 0.74, 0.62], more: [0.22, 0, 0, 0], s: 1.04 })
      for (let i = 0; i < 26; i++) { const r = 0.26 * Math.sqrt((i + 0.4) / 26), an = i * 2.4, gone = e > 2.7 && pick(i) < smooth(e, 2.7, 12) * 0.55; if (!gone) s.put(kibble, [BOWL + clink + r * Math.cos(an), -0.02 + r * Math.sin(an), 0.165 + 0.035 * pick(i + 9) + 0.04 * (1 - r / 0.26) + eats * 0.01 * Math.sin(t * 19 + i)], qmul(rz(an), rx(pick(i + 3) * 2)), { m: PLAIN, c: mixC([0.42, 0.17, 0.06], [0.62, 0.33, 0.12], pick(i + 5)), s: 1.15 }) }
    },
  }
  return me
}
