// Purl: a cat knits the loading bar. The yarn runs out at the end, and there is someone inside the ball.
import { arc, chase, clamp, curve, hump, inside, lerp, Loose, mix, NONE, qmul, rx, ry, rz, smooth, TAU, type Q, type V3 } from './maths'
import { ball, bone, capped, melt, Tube, wrap } from './shapes'
import { FUR, GLOSS, KNIT, METAL, PLAIN, WOOD, YARN } from './shaders'
import { BEAD, Blink, eye, mixC, type Scene } from './parts'
import type { Stage } from './stage'

const GREY: V3 = [0.155, 0.165, 0.19], SMOKE: V3 = [0.06, 0.066, 0.08], MILK: V3 = [0.84, 0.79, 0.71], GINGER: V3 = [0.74, 0.31, 0.075], AMBER: V3 = [0.48, 0.15, 0.03], ROSE: V3 = [0.70, 0.29, 0.28], WOOL: V3 = [0.52, 0.055, 0.05], BRASS: V3 = [0.78, 0.50, 0.17], OAK: V3 = [0.62, 0.36, 0.16]
const START = -2.52, LAST = 2.12, HALF = 0.43, LINE = -0.34, NEST: V3 = [3.24, -0.22, 0], BED = 2.72, HOME = 0.52
const f4 = (c: V3, f = 1): [number, number, number, number] => [...c, f]
/** The same head for both, in other colours. */
const HEAD = (coat: V3, stripe: V3) => wrap(melt(0.05, ball([0, 0, 0], [0.28, 0.35, 0.238]), ball([0.1, 0.15, -0.09], [0.17, 0.16, 0.14]), ball([0.1, -0.15, -0.09], [0.17, 0.16, 0.14]), ball([0.235, 0.05, -0.085], 0.08), ball([0.235, -0.05, -0.085], 0.08), bone([-0.02, 0.185, 0.13], [-0.02, 0.285, 0.41], 0.125, 0.014), bone([-0.02, -0.185, 0.13], [-0.02, -0.285, 0.41], 0.125, 0.014)), (p, n) => {
  const s = Math.abs(p[1]), ear = smooth(p[2], 0.22, 0.27) * smooth(s, 0.13, 0.18), inner = ear * smooth(n[0], 0.4, 0.7) * smooth(p[2], 0.37, 0.33), white = smooth(Math.hypot((p[1]) * 1.15, p[2] + 0.13), 0.17, 0.12) * smooth(p[0], 0.08, 0.17), lines = p[2] > 0.1 && s < 0.17 && ear < 0.5 ? smooth(Math.cos(p[1] * 50), 0.2, 0.7) * smooth(p[2], 0.1, 0.17) : 0, cheek = s > 0.24 && p[2] < 0.06 ? smooth(Math.cos(p[2] * 48 + 1), 0.35, 0.8) * 0.8 : 0
  return f4(mixC(mixC(mixC(coat, stripe, Math.max(lines, cheek)), ROSE, inner), MILK, white), mix(1, 0.4, Math.max(white, inner)) * mix(0.12, 1, smooth(Math.hypot(p[0] - 0.24, s - 0.135, p[2] - 0.025), 0.045, 0.1)))
}, 40)
const BODY = () => wrap(melt(0.12, ball([0, 0, 0.4], [0.35, 0.41, 0.4]), ball([0.02, 0, 0.68], [0.26, 0.29, 0.24]), ball([0.1, 0.3, 0.2], [0.27, 0.17, 0.21]), ball([0.1, -0.3, 0.2], [0.27, 0.17, 0.21])), (p) => { const bib = smooth(Math.abs(p[1]) * 1.5 + Math.abs(p[2] - 0.62) * 0.75, 0.34, 0.24) * smooth(p[0], 0.08, 0.2), l = Math.abs(p[1]) > 0.16 ? smooth(Math.cos(p[2] * 27 + p[0] * 4), 0.4, 0.85) * 0.75 : 0; return f4(mixC(mixC(GREY, SMOKE, l), MILK, bib), 1.1) }, 34, [0, 0, 0.42])
const LOAF = () => wrap(melt(0.08, ball([0, 0, 0.19], [0.3, 0.2, 0.19]), ball([-0.1, 0, 0.17], [0.2, 0.22, 0.17])), (p) => f4(mixC(GINGER, AMBER, smooth(Math.cos(p[0] * 34), 0.35, 0.8) * 0.8)), 20, [0, 0, 0.17])
const PAW = (c: V3) => wrap(melt(0.02, ball([0, 0, 0], [0.095, 0.08, 0.07]), ball([0.06, 0.035, -0.01], 0.036), ball([0.07, 0, -0.01], 0.038), ball([0.06, -0.035, -0.01], 0.036)), () => f4(c, 0.6), 12)
const ring = (r: number, w: number) => new Tube(40, 8).bend(Array.from({ length: 41 }, (_, i): V3 => [0, r * Math.cos((i / 40) * TAU), r * Math.sin((i / 40) * TAU)]), () => w, { up: [1, 0, 0] })

export function purl(): Scene {
  const mother = HEAD(GREY, SMOKE), kitten = HEAD(GINGER, AMBER), body = BODY(), loaf = LOAF(), paw = PAW(MILK), sock = PAW(MILK), rim = ring(0.098, 0.0095), cap = wrap(ball([0, 0, 0], 1), undefined, 14), clew = wrap(ball([0, 0, 0], 1), undefined, 26)
  const scarf = new Tube(170, 52), arms = [0, 1].map(() => new Tube(10, 14, (u) => f4(mixC(GREY, MILK, smooth(u, 0.72, 0.8)), 1))), tail = new Tube(20, 12, (u) => f4(mixC(mixC(GREY, SMOKE, smooth(Math.cos(u * 34), 0.2, 0.7) * 0.8), SMOKE, smooth(u, 0.85, 0.92)), 1.3)), small = new Tube(12, 10, () => f4(GINGER, 1.2)), strand = new Tube(46, 7), pins = [0, 1].map(() => new Tube(8, 10, () => f4([1, 1, 1]))), fringe = Array.from({ length: 9 }, () => new Tube(6, 6)), bridge = new Tube(6, 6)
  bridge.bend(curve([[0, -0.036, 0], [0.012, 0, 0.018], [0, 0.036, 0]], 6), () => 0.009)
  fringe.forEach((f, i) => { const y = LINE + (i / 8 - 0.5) * 0.76, b = Math.sin(i * 7.3) * 0.05; f.bend(curve([[-3.0, y, 0.05], [-3.09, y + b * 0.4, 0.04], [-3.2 - Math.abs(b) * 0.5, y + b, 0.022]], 6), (u) => 0.021 * (1 + 0.3 * Math.sin(u * 5)) * (u > 0.95 ? 0.6 : 1)) })
  const yaw = new Loose(0, 1.7, 0.75), nod = new Loose(0.2, 1.9, 0.6), roll = new Loose(0, 1.6, 0.6), specs = new Loose(0, 3.4, 0.25), tug = new Loose(0, 3.2, 0.3), bob = new Loose(0, 3, 0.3), hop = new Loose(0, 3.4, 0.35), kit = new Loose(0, 3, 0.3), blink = new Blink(), wink = new Blink()
  let t = 0, edge = START, cat = START + 0.2, catFrom = cat, catTo = cat, scoot = 1, idle = 0, was = 0, end = -1, stitch = 0, speed = 0, size = 0.53, roller = 0, free = 0, tuck = 0, settle = 0, purrs = 9, sleepy = 0, joy = 0
  const me: Scene = {
    view: { wide: 8, high: 3.98, mid: [0.12, 0, 0.72], tilt: 0.43 }, bar: [-3.0, 3.0], band: 7, look: null, done: false,
    cues: [], tones: [...WOOL, 0.60, 0.082, 0.07, 0.44, 0.04, 0.042, ...WOOL],
    poke() { purrs = 0; me.cues.push('purr'); idle = 0; hop.v += 1.6; specs.v += 3; if (end > 2.6) kit.v += 2; else tug.v += 2 },
    step(dt, v) {
      t += dt; purrs += dt; blink.step(dt); wink.step(dt); idle = Math.abs(v - was) > 0.01 ? 0 : idle + dt; was = v
      if (v < 99.5 && end >= 0) { end = -1; me.done = false }
      const before = edge, goal = mix(START, LAST, Math.min(v, 99) / 99)
      if (free < 0.02 || end >= 0) edge = chase(edge, goal, 7, 5.5, dt)
      if (v >= 100 && end < 0 && Math.abs(edge - LAST) < 0.03) end = 0
      const e0 = end; if (end >= 0) end += dt; const e = end, passed = (x: number) => e0 < x && e >= x
      speed = mix(speed, (edge - before) / dt, 1 - Math.exp(-12 * dt)); stitch += Math.abs(edge - before) * 13 + (e >= 0 && e < 0.55 ? 0 : 0)
      if (Math.floor(stitch / 2) !== Math.floor((stitch - Math.abs(edge - before) * 13) / 2)) { tug.v += 0.9; bob.v += 0.35; me.cues.push('click') }
      // she shuffles along on her bottom
      const seat = edge + 0.2; if (scoot >= 1 && Math.abs(seat - cat) > 0.24) { scoot = 0; catFrom = cat; hop.v += 1.1; specs.v += 1.5 }
      if (scoot < 1) { catTo = seat + clamp(speed * 0.1, -0.2, 0.2); scoot = Math.min(1, scoot + dt / (0.24 / (1 + Math.abs(speed) * 0.35))); cat = mix(catFrom, Math.min(catTo, LAST + 0.2), smooth(scoot)) }
      // the ball: every row takes some; at the end it spins right off
      const out = e >= 0 ? smooth(e, 0.55, 1.12) : 0
      size = e >= 0 ? mix(0.315, 0.2, out) : chase(size, mix(0.53, 0.315, clamp((edge - START) / (LAST - START))), 6, 2, dt); roller += (edge - before) / Math.max(size, 0.2) * 1.5 + (e > 0.5 && e < 1.15 ? dt * 26 * hump(e, 0.5, 0.65, 1.02, 1.15) : 0)
      if (passed(0.5)) { tug.v += 7; me.cues.push('whirr') } if (passed(1.54) || passed(2.44)) me.cues.push('step'); if (passed(2.95)) me.cues.push('hush'); if (passed(1.1)) { kit.v += 4.4; me.cues.push('pop'); specs.v += 9; hop.v += 2.2 }
      free = e >= 0 ? smooth(e, 1.02, 1.14) : chase(free, tuck > 0.05 ? 1 : 0, 9, 6, dt); settle = e >= 0 ? smooth(e, 1.95, 2.45) : chase(settle, 0, 9, 6, dt); tuck = e >= 0 ? smooth(e, 2.35, 3.1) : chase(tuck, 0, 8, 5, dt)
      if (passed(3.05)) me.done = true; joy = e >= 0 ? smooth(e, 3.1, 3.5) : chase(joy, 0, 8, 6, dt)
      sleepy = chase(sleepy, e < 0 ? smooth(idle, 3.8, 5.4) : 0, 5, 3, dt)
      const asks = e < 0 ? smooth(idle, 0.9, 1.3) * (1 - sleepy) : 0, sees = hump(e, 1.0, 1.15, 9e8, 9e9), works = e < 0 ? 1 - asks : 0, [lx, ly] = me.look ?? [0, 0]
      yaw.go(asks * (me.look ? lx * 0.5 : 0.15 * Math.sin(t * 0.9)) + works * -0.02 + (e >= 0 && e < 1 ? 0.55 : 0) + sees * 0.36 * (1 - joy * 0.55), dt)
      nod.go(works * (0.2 + 0.04 * Math.sin(stitch)) * (1 - sleepy) + sleepy * (0.55 + 0.05 * Math.sin(t * 1.5)) - asks * (0.02 + ly * 0.25) + sees * 0.14 + (e >= 0 && e < 1 ? 0.12 : 0), dt); roll.go(asks * 0.2 * Math.sin(t * 0.8) + sleepy * 0.16 + joy * 0.17, dt)
      specs.go(sleepy * 0.6, dt); tug.go(0, dt); bob.go(0, dt); hop.go(0, dt); kit.go(0, dt)
    },
    draw(s: Stage) {
      const e = end, pull = e >= 0 ? hump(e, 0.05, 0.4, 0.75, 1.1) : 0, tip: V3 = [edge, LINE, 0.47 + 0.02 * Math.sin(stitch) - sleepy * 0.12 - tuck * 0.3], done = smooth(e, 1.5, 1.95) * (e >= 0 ? 1 : 0), flat = Math.max(done, settle)
      // the scarf, from its cast-on edge up to the needles; at the end it lies down over the kitten
      const stop = mix(edge, 3.42, tuck), over = tuck, wave = arc(tuck) * 0.55, pts: V3[] = []
      for (let i = 0; i <= 170; i++) {
        const u = i / 170, x = mix(-3.0, stop, u), up = smooth(x, edge - Math.min(0.52, edge + 3), edge) * (1 - flat), back = smooth(x, BED - 0.62, BED - 0.16) * smooth(x, BED + 0.72, BED + 0.24), lift = smooth(x, LAST - 0.3, stop)
        pts.push([x + up * -0.02, LINE + 0.022 * Math.sin(x * 2.1), 0.052 + 0.012 * Math.sin(x * 3.7 + 1) + (tip[2] - 0.06) * up ** 1.5 + over * 0.375 * back + wave * lift])
      }
      const wide = (u: number, a: number) => { const c = Math.abs(Math.cos(a)), n = Math.abs(Math.sin(a)); return ((c ** 5 + n ** 5) ** -0.2) * HALF * (1 - 0.05 * smooth(u, 0.02, 0.0)) }
      scarf.bend(pts, wide, { flat: 0.1, ribbon: HALF * 2 }); s.put(scarf, [0, 0, 0], NONE, { m: KNIT, fur: 0.014, more: [10, 8, 0, 0.35], seed: 3 }); for (const f of fringe) s.put(f, [0, 0, 0], NONE, { m: PLAIN, c: WOOL, fur: 0.012 })
      // her
      const q = qmul(rz(-Math.PI / 2 + 0.06), ry(0.04 + sleepy * 0.06 + joy * 0.02 - pull * 0.07), rx(pull * 0.14 + arc(scoot) * 0.05 * Math.sign(speed) - joy * 0.05)), breath = 0.012 * Math.sin(t * (sleepy > 0.5 || joy > 0.5 ? 1.7 : 2.8)), sq = hop.x, bp: V3 = [cat, HOME, arc(scoot) * 0.075], on = (v: V3) => inside(bp, q, [v[0], v[1], v[2] * (1 + sq * 0.12)])
      s.put(body, bp, q, { m: FUR, fur: 0.05, s: [1 + breath - sq * 0.05, 1 + breath - sq * 0.05, 1 + sq * 0.12 + breath], more: [0, 0, -1.3, 0] })
      const flick = Math.sin(t * 1.4) * 0.09 + Math.max(0, Math.sin(t * 0.63)) ** 9 * 0.35 * (1 - sleepy)
      tail.bend(curve([on([-0.25, -0.2, 0.13]), on([-0.2, -0.5, 0.1]), on([0.03, -0.66, 0.1]), on([0.2, -0.62 + flick * 0.3, 0.13 + Math.abs(flick) * 0.4]), on([0.26, -0.5 + flick, 0.19 + Math.abs(flick)])], 20), (u) => mix(0.088, 0.07, u) * capped(1, 0.07)(u)); s.put(tail, [0, 0, 0], NONE, { m: FUR, fur: 0.045 })
      const hq = qmul(rz(-Math.PI / 2 + yaw.x), ry(nod.x), rx(roll.x)), hp = add3(on([0.13 + sleepy * 0.05, 0, 1.02 - sleepy * 0.06 + breath]), [0.05 * joy, 0, 0]), at = (v: V3) => inside(hp, hq, v)
      s.put(mother, hp, hq, { m: FUR, fur: 0.034, s: 1, more: [-1.1, 0, -0.5, 0] }); face(s, at, hq, sleepy > 0.55 || (pull > 0.4) ? 0 : blink.open * (1 - smooth(sleepy, 0.1, 0.5)) * (e > 1.05 && e < 1.9 ? 1.18 : 1), joy > 0.5 || (purrs < 0.9 && e < 0), 1, t)
      const slip = specs.x * 0.055, gq = qmul(hq, ry(0.08)); for (const y of [1, -1]) s.put(rim, at([0.318 + slip * 0.4, y * 0.133, 0.012 - slip]), qmul(gq, rz(y * 0.22)), { m: METAL, c: BRASS }); s.put(bridge, at([0.342 + slip * 0.4, 0, 0.022 - slip]), gq, { m: METAL, c: BRASS })
      // hands and needles
      const beat = Math.sin(stitch) * (1 - flat), put = flat, sides = [1, -1] as const
      sides.forEach((w, i) => {
        const rest: V3 = [cat + w * 0.2, 0.06, 0.52 - 0.1 * joy], hold: V3 = [tip[0] + w * (0.25 + 0.025 * beat * w), LINE + 0.10 - 0.015 * beat, tip[2] - 0.0 + 0.045 * beat * w - pull * 0.02], h = lerp(hold, rest, put), sh = on([0.13, w * 0.23, 0.72])
        arms[i].bend(curve([sh, add3(lerp(sh, h, 0.55), [w * 0.09, 0.02, -0.12]), h], 10), (u) => mix(0.115, 0.074, u)); s.put(arms[i], [0, 0, 0], NONE, { m: FUR, fur: 0.036 }); s.put(paw, h, qmul(rz(-Math.PI / 2 - w * 0.5 * (1 - put)), ry(0.2 + put * 0.9)), { m: FUR, fur: 0.02 })
        const lay = put, a: V3 = lerp([tip[0] - w * 0.10, LINE - 0.10 - 0.02 * beat * w, tip[2] + 0.05 + 0.02 * beat * w], [cat - 0.95 + w * 0.05, LINE + 0.42 + w * 0.05, 0.14], lay), b: V3 = lerp([tip[0] + w * 0.52, LINE + 0.22, tip[2] + 0.17 + 0.07 * beat * w], [cat - 1.75, LINE + 0.5 + w * 0.09, 0.14], lay)
        pins[i].bend(Array.from({ length: 9 }, (_, j) => lerp(a, b, j / 8)), (u) => 0.021 * smooth(u, -0.12, 0.12)); s.put(pins[i], [0, 0, 0], NONE, { m: WOOD, c: OAK, more: [1, 0, 0, 0] }); s.put(cap, b, NONE, { m: GLOSS, c: [0.05, 0.15, 0.14], s: 0.043, more: [0.3, 0, 0, 0] })
      })
      // who is in the ball
      const jump = e >= 0 ? arc(clamp((e - 1.12) / 0.42)) * 0.42 + arc(clamp((e - 1.95) / 0.5)) * 0.26 : arc(settle) * 0.2, peep = smooth(size, 0.44, 0.33), kx = mix(NEST[0], BED, settle), ky = mix(NEST[1], LINE - 0.24, settle), dizzy = e >= 0 ? hump(e, 1.12, 1.2, 1.7, 2) : 0, out = free
      const kq = qmul(rz(-Math.PI / 2 + 0.05 + dizzy * 0.5 * Math.sin(t * 9)), ry(0)), sh = e > 1.12 && e < 2 ? Math.sin(t * 40) * hump(e, 1.55, 1.62, 1.85, 1.95) : 0, scale = 0.62, wiggle = (e < 0 ? hump((t * 0.4) % 1, 0.1, 0.2, 0.5, 0.6) * peep * Math.sin(t * 24) : 0) * 0.07
      if (peep > 0.02 || out > 0) {
        const grown = mix(0.5, 1, Math.max(out, 0)), kp: V3 = [kx, ky, jump + (1 - out) * 0.05]
        if (out > 0.02) {
          s.put(loaf, kp, kq, { m: FUR, fur: 0.035, s: [1, 1, 1 + kit.x * 0.2].map((v) => v * grown) as V3 }); for (const y of [1, -1]) s.put(sock, inside(kp, kq, [0.34 * grown, y * 0.09, 0.05]), kq, { m: FUR, fur: 0.015, s: 0.72 * grown })
          small.bend(curve([inside(kp, kq, [-0.24, 0, 0.16]), inside(kp, kq, [-0.27, 0.22, 0.18]), inside(kp, kq, [-0.2, 0.37, mix(0.32, 0.1, tuck)]), inside(kp, kq, [-0.17, 0.36 + 0.05 * Math.sin(t * 4), mix(0.5, 0.08, tuck)])], 12), (u) => 0.05 * capped(1, 0.1)(u) * grown); s.put(small, [0, 0, 0], NONE, { m: FUR, fur: 0.03 })
        }
        const hq2 = qmul(kq, rz(sh * 0.3 + (joy > 0.2 ? 0 : 0.12 * Math.sin(t * 1.1))), ry(mix(0.05, 0.22, joy) - out * 0.02), rx(dizzy * 0.35 * Math.sin(t * 9 + 1) + sh * 0.4 + joy * 0.12 + wiggle * 2)), up = mix(1.96 * size - 0.30 + 0.12 * peep, 0.345, out), hp2 = inside(kp, kq, [mix(0, 0.21, out), 0, up + kit.x * 0.05 + 0.008 * Math.sin(t * 1.9)]), kat = (v: V3): V3 => inside(hp2, hq2, [v[0] * scale, v[1] * scale, v[2] * scale])
        s.put(kitten, hp2, hq2, { m: FUR, fur: 0.026, s: scale, more: [-1.1, 0, -0.5, 0] }); if (out > 0.5) face(s, kat, hq2, dizzy > 0.4 ? 0 : wink.open * (1 - smooth(e, 4.6, 5.4)), joy > 0.5 && e < 5.2, scale, t)
      }
      if (out < 0.98) {
        const k = size * (1 - out * 0.75), p: V3 = [NEST[0] + bob.x * 0.06 - tug.x * 0.03 + wiggle, NEST[1], Math.max(k * 0.98, size * 0.9) + Math.max(0, bob.x) * 0.08]
        const rq: Q = qmul(rx(0.3), ry(-roller), rx(0.5)); s.put(clew, p, rq, { m: YARN, c: WOOL, s: k, fur: 0.014, more: [15 / Math.max(0.35, k * 1.9), 0, 0, 0] })
      }
      // the yarn between them
      if (e < 1.14) { const a: V3 = [tip[0] + 0.05, LINE - 0.02, tip[2] + 0.03], b: V3 = [NEST[0] - size * 0.88, NEST[1] - 0.05, size * 1.2], far = b[0] - a[0], taut = clamp(tug.x * 0.35 + pull + Math.abs(speed) * 0.12), low = 0.03, pts2: V3[] = []
        for (let i = 0; i <= 46; i++) { const u = i / 46, x = mix(a[0], b[0], u), straight = mix(a[2], b[2], u), dip = straight - clamp(far, 0.2, 2.6) * 1.15 * 4 * u * (1 - u) * 0.5 - low, sag = low + 0.5 * (dip + Math.sqrt(dip * dip + 0.012)); pts2.push([x, mix(a[1], b[1], u) + (1 - taut) * 0.1 * Math.sin(u * 9 + 1) * Math.sin(u * Math.PI) * clamp(far * 0.5), mix(sag, straight, taut)]) }
        strand.bend(pts2, () => 0.019); s.put(strand, [0, 0, 0], NONE, { m: PLAIN, c: WOOL, fur: 0.012 }) }
    },
  }
  return me
}
function face(s: Stage, at: (v: V3) => V3, q: Q, open: number, happy: boolean, k: number, t: number) {
  for (const y of [1, -1]) { eye(s, at([0.262, y * 0.135, 0.022]), q, y * 0.42, 0.052 * k, open, happy); for (const j of [0, 1, 2]) s.put(BEAD, at([0.21, y * 0.29, -0.08 - j * 0.032]), qmul(q, rz(y * (1.25 + j * 0.06)), ry(-0.14 + j * 0.16 + 0.02 * Math.sin(t * 3))), { m: PLAIN, c: [0.9, 0.87, 0.8], s: [0.17 * k, 0.0032, 0.0032] }); s.put(MOUTH, at([0.322, y * 0.026, -0.128]), q, { m: PLAIN, c: [0.05, 0.02, 0.02], s: 0.028 * k }) }
  s.put(BEAD, at([0.326, 0, -0.058]), q, { m: GLOSS, c: ROSE, s: [0.022 * k, 0.032 * k, 0.02 * k], more: [0.3, 0, 0, 0] })
}
const MOUTH = new Tube(8, 5).bend(curve([[0, -1, 0.2], [0.1, 0, -0.55], [0, 1, 0.2]], 8), () => 0.2)
const add3 = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
