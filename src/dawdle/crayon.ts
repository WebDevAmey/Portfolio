// Down to the last bit: a crayon colours the bar in, and gets shorter as he goes.
// The bar is a shape from a colouring book. At 99 there is one white patch left and hardly any crayon. At 100 he spends
// himself on it. Then all that wax comes off the page in one piece, rolls itself up, and is a crayon again.
import { add, arc, clamp, curve, inside, lerp, Loose, mix, mul, NONE, pick, PI, qmix, qmul, rx, ry, rz, smooth, spring, TAU, turn, type Q, type V3 } from './maths'
import { lathe, sheet, strip } from './shapes'
import { PAPER, PLAIN, WAX, WAXY } from './shaders'
import { BEAD, Blink, CALM, drawFace, glide, type Mood } from './face'
import type { Scene } from './scene'
import type { Stage } from './stage'

const L = 2.8, A = 0.37, DX = 0.097, STROKES = (2 * L) / DX, LEFT = STROKES * 0.94, TALL = 2.02, STUB = 0.74, RAD = 0.36
const THICK = 0.064, TIGHT = 0.05, WAXC: V3 = [0.86, 0.115, 0.075], WRAP: V3 = [0.96, 0.50, 0.38], GLOVE: V3 = [0.93, 0.89, 0.81], INK: V3 = [0.02, 0.014, 0.014]
/** The ending, in seconds from 100. */
export const END = { goes: 0.42, gone: 1.16, peels: 1.5, rolled: 2.34, stands: 3.0, done: 3.2 }
/** How tall he is with that many strokes in. */
export const tall = (ph: number) => (ph < LEFT ? mix(TALL, STUB, ph / LEFT) : mix(STUB, 0.16, smooth((ph - LEFT) / (STROKES - LEFT)) * 0.4 + 0.6 * clamp((ph - LEFT) / (STROKES - LEFT))))
/** Where the tip is after that many strokes. The shader works it out the same way. */
const tip = (ph: number): V3 => { const n = Math.floor(ph), f = ph - n, up = n % 2 ? -1 : 1, x = -L + ph * DX, far = Math.max(0, Math.abs(x) - (L - A)); return [x, clamp(up * (2 * f - 1), -1, 1) * Math.sqrt(Math.max(0.02, A * A - far * far)) * 0.97, 0] }
const DOODLES: V3[][] = [
  Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * TAU + PI; return [0.021 * 16 * Math.sin(a) ** 3, 0.021 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)), 0] as V3 }),
  Array.from({ length: 41 }, (_, i) => { const k = (i / 40) * 5, n = Math.min(4, Math.floor(k)), f = k - n, at = (j: number): V3 => [0.33 * Math.sin((j * 4 * PI) / 5), 0.33 * Math.cos((j * 4 * PI) / 5), 0]; return lerp(at(n), at(n + 1), f) }),
  Array.from({ length: 41 }, (_, i) => { const u = i / 40, a = u * TAU * 2.6, r = 0.05 + 0.29 * u; return [r * Math.cos(a), r * Math.sin(a), 0] as V3 }),
]
type Bit = { p: V3; v: V3; t: number; s: number; kind: 0 | 1; q: number; rest: boolean }

export function crayon(): Scene {
  const shaft = lathe([[0, -1], [RAD, -1], [RAD, -0.75], [RAD, -0.5], [RAD, -0.25], [RAD, 0]].map(([r, z]) => [r, z] as [number, number]), 48)
  const top = lathe([[RAD, 0], [RAD * 0.99, 0.02], [RAD * 0.95, 0.042], [RAD * 0.86, 0.055], [RAD * 0.5, 0.058], [0.001, 0.058]], 48)
  const nib = lathe([[0.001, 0], [0.075, 0.004], [0.105, 0.03], [0.17, 0.17], [0.235, 0.29], [0.262, 0.315], [0.33, 0.325], [RAD, 0.345], [RAD, 0.37]], 48)
  const paper = lathe([[RAD + 0.012, -1.75], ...Array.from({ length: 16 }, (_, i) => [RAD + 0.022, -1.7 + i * 0.105] as [number, number]), [RAD + 0.012, -0.075], [RAD, -0.07]], 72)
  const bar = strip(2 * L + 0.12, () => [-A - 0.06, A + 0.06], 420, 30), curl = sheet(0.2, 0.12, 10, 3, (x, y) => [x, y, x * x * 5])
  const lx = new Loose(0, 2.3, 0.3), ly = new Loose(0, 2.6, 0.34), sq = new Loose(0, 3.4, 0.26), yaw = new Loose(0, 2.2, 0.6), size = new Loose(1, 3.6, 0.28), hop = new Loose(0, 2.6, 0.22), arms = [0, 1].map(() => [0, 1, 2].map(() => new Loose(0, 3, 0.45)))
  const blink = new Blink(), mood: Mood = { ...CALM }, bits: Bit[] = [], drawn: { at: V3; kind: number; k: number }[] = []
  let t = 0, ph = 0, vp = 0, end = -1, was = 0, idle = 0, away = 0, awayV = 0, up = 0, poked = 9, born = 9, ghost = 0, torn = TALL, busy = 0, glance = 2, at: [number, number] = [0, 0], full = false, peel = -1, tada = 9
  const shed = (p: V3, n: number, kind: 0 | 1, up2 = 1) => { for (let i = 0; i < n; i++) if (bits.length < 46) bits.push({ p: [p[0] + (Math.random() - 0.5) * 0.3, p[1] - 0.12 + (Math.random() - 0.5) * 0.2, p[2]], v: [(Math.random() - 0.5) * 2.2, -0.3 - Math.random() * 1.2, up2 * (1 + Math.random() * 1.4)], t: 0, s: 0.6 + Math.random() * 0.7, kind, q: Math.random() * TAU, rest: false }) }
  const flying = () => end >= END.rolled && end < END.stands
  const me: Scene = {
    view: { wide: 8.5, high: 4.25, mid: [0, 0.62, 0.42], tilt: 0.74, page: [0.84, 0.76, 0.64], shade: [0.23, 0.13, 0.085] }, bar: [-L, L, -A - 0.36],
    tones: [...GLOVE, ...WRAP, 0.5, 0.2, 0.1, 1, 1, 1], cues: [], look: null, number: { x: 0, y: 0, turn: 0, size: 1 }, full: false, done: false,
    poke(x) { poked = 0; idle = 0; sq.v -= 10; lx.v += (x > tip(ph)[0] ? -1 : 1) * 5; me.cues.push('squeak') },
    step(dt, v) {
      t += dt; poked += dt; born += dt; tada += dt; idle = Math.abs(v - was) > 0.01 ? 0 : idle + dt; was = v; blink.step(dt)
      const want = v >= 99.5 ? LEFT : (LEFT * v) / 99.5
      if (v < 99.5 && end >= 0 && end < END.gone - 0.04) { end = -1; me.full = false }
      if (v < 99.5 && end >= END.done) { end = -1; me.done = me.full = false; ph = 0; ghost = Math.min(ghost, 1) }
      if (v >= 100 && end < 0 && ph > LEFT - 0.05 && away < 0.02 && born > 0.3) { end = 0; me.cues.push('gulp') }
      const e0 = end; if (end >= 0) end += dt; const passed = (x: number) => e0 < x && end >= x, ph0 = ph
      // the drawing itself: as fast as your progress, up to a frantic 25 strokes a second
      if (end < 0) {
        const go = away < 0.03 ? clamp((want - ph) * 7, -46, 25) : 0; vp += (go - vp) * (1 - Math.exp(-dt * 16)); ph = clamp(ph + vp * dt, 0, LEFT); if (Math.abs(want - ph) < 0.004) ph = want
      } else if (end < END.gone) { ph = Math.max(ph, mix(LEFT, STROKES, smooth(end, END.goes, END.gone - 0.03))); vp = (ph - ph0) / dt }
      busy += ((Math.abs(vp) > 0.6 ? 1 : 0) - busy) * (1 - Math.exp(-dt * 12))
      const n0 = Math.floor(ph0), n1 = Math.floor(ph); if (n0 !== n1 && end < END.gone) { me.cues.push('scratch'); if (vp > 5 && Math.random() < 0.5) shed(tip(ph), 1, 1, 0.7); ly.v += (n1 % 2 ? -1 : 1) * 1.6; hop.v += 0.25 }
      const h = tall(ph); if (end < END.gone && h < torn - 0.21) { torn = h; const p = tip(ph); shed([p[0], p[1], 0.45], 2, 0); me.cues.push('tear') } if (h > torn) torn = h
      // stop halfway and he finds something else to draw
      const wander = end < 0 && idle > 1.5 && Math.abs(want - ph) < 0.05 && ph > 3 && v < 98.9 && drawn.length < 4
      const spot = drawn[drawn.length - 1]
      if (wander && away === 0 && (!spot || spot.k >= 1)) { if (!drawn.some((d) => Math.abs(d.at[0] - tip(ph)[0]) < 0.8)) { drawn.push({ at: [clamp(tip(ph)[0], -2.5, 2.5), 1.08, 0], kind: drawn.length % 3, k: 0 }); awayV = 1; sq.v += 6; me.cues.push('boing') } }
      const cur = drawn[drawn.length - 1], leave = !cur || cur.k >= 1 || idle < 0.2 || end >= 0
      if (awayV > 0 && leave && away >= 1) { awayV = -1; sq.v += 6; me.cues.push('boing') } else if (awayV > 0 && idle < 0.2 && away < 1) awayV = -1
      const a0 = away; away = clamp(away + (awayV * dt) / 0.42); up = arc(away) * 0.75; if ((a0 < 1 && away >= 1) || (a0 > 0 && away <= 0)) { sq.v -= 8; me.cues.push('land'); size.v += 0.7; if (away <= 0) awayV = 0 }
      if (awayV > 0 && away >= 1 && cur && cur.k < 1) { const k0 = cur.k; cur.k = Math.min(1, cur.k + dt / 1.15); if (k0 === 0 || Math.floor(k0 * 2) !== Math.floor(Math.min(0.99, cur.k) * 2)) me.cues.push('doodle') }
      if (passed(END.gone)) { me.full = true; size.v += 5; hop.v -= 3; const p = tip(STROKES); shed([p[0], p[1], 0.2], 6, 0, 1.6); shed([p[0], p[1], 0.12], 9, 1, 1.3); me.cues.push('pop') }
      if (passed(END.peels)) { me.cues.push('peel'); ghost = 1 }
      peel = end >= END.peels && end < END.rolled ? (2 * L + 0.12) * (1 - smooth(end, END.peels, END.rolled) ** 1.25) : end >= END.rolled ? 0 : -1
      if (passed(END.rolled)) { me.cues.push('boing'); torn = TALL }
      if (passed(END.stands)) { sq.v -= 13; me.cues.push('thud'); size.v += 2.4; hop.v -= 2.4; born = 0; tada = 0; ph = 0; vp = 0; lx.x = ly.x = 0; me.cues.push('tada') }
      if (passed(END.done)) me.done = true
      if (end >= END.rolled) ph = 0
      if (end < 0 || end > END.gone) { if (end < 0) ghost = Math.max(0, ghost - dt / 1.2) }
      if (end >= END.peels || v < 1) for (const d of drawn) d.k = Math.max(0, d.k - dt * 2.2); if (end >= END.peels || v < 1) while (drawn.length && drawn[drawn.length - 1].k <= 0) drawn.pop()
      const spd = clamp(vp / 18, -1, 1), strain = end >= 0 && end < END.goes ? smooth(end, 0.05, END.goes) : 0
      lx.go(spd * -0.30 - (awayV && away > 0 && away < 1 ? 0 : 0) + (busy < 0.3 ? 0.05 * Math.sin(t * 1.9) : 0), dt); ly.go((end >= 0 && end < END.gone ? 0.02 : 0) + busy * 0.10, dt)
      sq.go(strain * 0.9 + (away >= 1 ? 0.08 * Math.sin(t * 26) : 0), dt); size.go(1, dt); hop.go(0, dt)
      glance -= dt; if (glance < 0) { glance = 1 + Math.random() * 2.6; at = Math.random() < 0.5 ? [0, 0] : [(Math.random() - 0.4) * 1.8, (Math.random() - 0.4)] }
      const last = end < 0 && ph > LEFT - 0.6 && idle > 0.25, c = idle % 5
      yaw.go(busy * 0.42 * Math.sign(vp || 1) + (last && c < 1.6 ? 0.5 : 0) + (tada < 9 && end > END.done ? 0.12 * Math.sin(t * 1.4) : 0), dt)
      // feelings
      const m: Mood = { ...CALM }, short = 1 - (h - STUB) / (TALL - STUB), [px, py] = me.look ?? [99, 0]
      if (px < 90) { m.x = clamp((px - tip(ph)[0]) * 0.5, -1, 1); m.y = clamp(py - 0.2, -1, 1) } else [m.x, m.y] = at
      if (busy > 0.4) Object.assign(m, { x: 0.8 * Math.sign(vp), y: -0.95, wide: 0.95, smile: mix(1.1, -0.2, smooth(short, 0.45, 0.95)), brow: vp > 9 ? 0.75 : 0, open: vp > 14 ? 0.35 : 0, blush: 0.5 + 0.5 * clamp(vp / 20) })
      else if (away > 0.02 || awayV) Object.assign(m, { x: 0, y: -0.9, smile: 1.4, open: 0, happy: cur && cur.k > 0.96 ? 1 : 0, blush: 0.9 })
      if (last) Object.assign(m, c < 1.6 ? { x: 0.9, y: -0.9, wide: 1.25, smile: -0.4, brow: -0.8 } : c < 2.3 ? { x: 0, y: -1.1, wide: 0.9, smile: -0.8, brow: -0.9 } : { x: 0, y: 0.15, wide: 1.5, pupil: 0.9, smile: -1, brow: -1 })
      if (end >= 0 && end < END.goes) Object.assign(m, end < 0.2 ? { x: 0, y: 0.1, wide: 1.2, brow: 0.6, smile: 0 } : { squeeze: 1, brow: 0.9, smile: -0.2, blush: 1 })
      else if (end >= END.goes && end < END.gone) Object.assign(m, { squeeze: 1, brow: 1, open: 0.5, smile: 0, blush: 1 })
      if (tada < 1.5) Object.assign(m, { happy: tada < 1 ? 1 : 0, open: tada < 1.1 ? 0.95 : 0.2, smile: 1.6, blush: 0.9, brow: 0, squeeze: 0, x: 0, y: 0 })
      if (poked < 1) Object.assign(m, poked < 0.2 ? { squeeze: 1, open: 0.3, happy: 0 } : { happy: 1, open: 0.7, smile: 1.6, blush: 1, brow: 0 })
      glide(mood, m, dt)
      for (const b of bits) { b.t += dt; if (b.rest) continue; const drag = b.kind ? 0.2 : 2.6; b.v = [b.v[0] * (1 - drag * dt), b.v[1] * (1 - drag * dt), b.v[2] - (b.kind ? 9 : 4.2) * dt]; if (!b.kind) b.v[2] = Math.max(b.v[2], -1.1); b.p = add(b.p, mul(b.v, dt)); if (b.p[2] < 0.02) { b.p[2] = 0.02; b.rest = true } }
      for (let i = bits.length - 1; i >= 0; i--) if (bits[i].t > 2.6) bits.splice(i, 1)
      me.number = { x: 0, y: -hop.x * 0.4, turn: 0, size: size.x }; full = me.full
      // where the hands would like to be, from the shoulder: along, out, up
      const wave = Math.sin(t * 9) * 0.12, pose: [V3, V3] = tada < 1.3 ? [[0, 0.36, 0.47 + wave], [0, 0.36, 0.47 - wave]] : busy > 0.4 ? [[0.1, 0.48, 0.12 + 0.14 * Math.sin(ph * PI)], [0.1, 0.48, 0.12 - 0.14 * Math.sin(ph * PI)]] : last && c > 2.3 ? [[0.26, 0.10, -0.12], [0.26, 0.10, -0.12]] : end >= 0 && end < END.gone ? [[0.05, 0.42, -0.2], [0.05, 0.42, -0.2]] : away >= 1 ? [[0.05, 0.36, 0.05 + wave * 0.5], [0.12, 0.2, -0.3]] : tada > 1.3 && tada < 3.2 ? [[0.05, 0.42, 0.42], [0.08, 0.12, -0.34]] : [[0.12, 0.13, -0.34], [0.12, 0.13, -0.34]]
      if (tada > 1.3 && tada < 3.2) pose[0][1] = 0.38 + 0.16 * Math.sin(t * 11)
      pose.forEach((p, i) => p.forEach((x, j) => arms[i][j].go(x, dt)))
    },
    draw(s: Stage) {
      s.scribble = [end >= END.rolled ? 0 : ph, DX, L, A]; s.ghost = [ghost * 0.9, peel >= 0 ? peel : 0]
      const P: V3 = [-L, 0, 0]
      s.put(bar, [P[0], 0, 0.003], NONE, { m: WAX, c: WAXC, seed: 1, more: [99, 100, THICK, TIGHT] })
      if (peel !== 0) s.put(bar, [P[0], 0, 0.006], NONE, { m: WAX, c: WAXC, seed: 0, more: [peel > 0 ? peel : 99, peel > 0 ? 2 * L + 0.12 : 100, THICK, TIGHT] })
      for (const d of drawn) if (d.k > 0.01) { const pts = DOODLES[d.kind], n = d.k * 40, line = pts.slice(0, Math.floor(n) + 1); if (n < 40) line.push(lerp(pts[Math.floor(n)], pts[Math.floor(n) + 1], n % 1)); if (line.length > 1) s.line(line.map((p, i) => add(add(d.at, p), [0, 0, -0.012 + 0.006 * pick(i)])), 0.034, WAXC) }
      for (const b of bits) { const k = 1 - smooth(b.t, 2, 2.6); if (b.kind) s.put(BEAD, b.p, NONE, { m: WAXY, c: WAXC, s: 0.034 * b.s * k + 1e-3 }); else s.put(curl, b.p, qmul(rz(b.q), rx(b.rest ? 0 : Math.sin(b.t * 9 + b.q)), ry(b.rest ? 0.1 : Math.cos(b.t * 7) * 0.7)), { m: PLAIN, c: b.s > 0.95 ? GLOVE : WRAP, s: b.s * 1.1 * k + 1e-3, more: [0.2, 0, 0, 0] }) }
      if (end >= END.gone && end < END.rolled) return
      // him. Everything hangs from the top of his head, because the bottom is what goes
      let h = tall(ph), foot = tip(ph), q: Q, tear = Math.max(0.02, h - 0.40), fatten = 1, faceIn = 1
      if (away > 0 || awayV) { const d = drawn[drawn.length - 1], pts = d ? DOODLES[d.kind] : null, n = d ? clamp(d.k) * 40 : 0, on = d && pts ? add(d.at, lerp(pts[Math.floor(n)], pts[Math.min(40, Math.floor(n) + 1)], n % 1)) : foot; foot = lerp(foot, on, smooth(away)); foot[2] = up }
      const stiff = clamp(sq.x, -0.5, 0.6)
      q = qmul(rx(-0.13 - ly.x * 0.5), ry(lx.x))
      if (flying()) {
        const u = clamp((end - END.rolled) / (END.stands - END.rolled)), k = smooth(u, 0.05, 0.6); h = mix(2 * A, TALL, k); fatten = mix(1.02, 1, k); tear = Math.max(0.02, (TALL - 0.40) * smooth(u, 0.45, 0.95)); faceIn = 0
        const to = tip(0), lie = qmul(rz(0.0), rx(-PI / 2)); q = qmul(ry(smooth(u, 0.02, 0.96) * TAU), qmix(lie, rx(-0.13), smooth(u, 0.1, 0.75)))
        const mid: V3 = [mix(-L + 0.1, to[0], u) + arc(u) * 0.34, mix(0, to[1] + 0.12, u), mix(RAD, TALL / 2, u) + arc(u) * 1.05]; foot = add(mid, turn(q, [0, 0, -h / 2]))
      }
      const low = h < 0.62 ? h / 0.62 : 1, sz: V3 = [fatten * (1 - stiff * 0.16), fatten * (1 - stiff * 0.16), 1 + stiff * 0.16], H = h * sz[2], crown = inside(foot, q, [0, 0, H])
      const cone = 0.37 * low
      s.put(nib, foot, q, { m: WAXY, c: WAXC, s: [sz[0], sz[1], low * sz[2]] })
      s.put(shaft, crown, q, { m: WAXY, c: WAXC, s: [sz[0], sz[1], Math.max(0.02, H - 0.05 - cone * sz[2])] })
      s.put(top, inside(crown, q, [0, 0, -0.058]), q, { m: WAXY, c: WAXC, s: [sz[0], sz[1], 1] })
      if (tear > 0.1) s.put(paper, crown, q, { m: PAPER, c: WRAP, s: [sz[0], sz[1], sz[2]], more: [tear, 0, 0, 0] })
      if (!faceIn || (end >= END.stands && born < 0.02)) return
      const pop = born < 1 ? spring(born / 0.24) : 1, down = Math.min(0.50, h * 0.52), fq = qmul(q, rz(-PI / 2 + yaw.x)), R = (RAD + 0.024) * sz[0], squish = clamp(h / 0.72, 0.35, 1)
      drawFace(s, { at: inside(crown, q, [0, 0, -down * sz[2]]), q: fq, out: (y) => Math.sqrt(Math.max(0.02, R * R - y * y)), eye: 0.122 * pop * mix(0.75, 1, squish), apart: 0.152, high: 0.09 * squish, mouth: 0.235 * squish, lid: WRAP, cheeks: WRAP }, mood, blink.k)
      // arms like lines he could have drawn himself
      if (h > 0.4) for (const [i, d] of [-1, 1].entries()) {
        const a = arms[i], sh: V3 = [0.02, d * R * 0.97, -Math.min(0.80, h * 0.72) + down], o = inside(crown, q, [0, 0, -down * sz[2]]), g = pop * mix(0.72, 1, squish), hand: V3 = [sh[0] + a[0].x * g, sh[1] + d * a[1].x * g, sh[2] + a[2].x * g], el = lerp(sh, hand, 0.5); el[1] += d * 0.12 * g; el[2] -= 0.09 * g
        const w = curve([sh, el, hand].map((v) => inside(o, fq, v)), 9); s.line(w, 0.03, INK); s.put(BEAD, w[9], fq, { m: PLAIN, c: GLOVE, s: 0.078 * g, more: [0.4, 0, 0, 0] })
      }
      // sweat, when there is not much left of him
      const drip = !full && ph > LEFT * 0.8 && end < END.gone ? (t * 0.8) % 1 : -1; if (drip > 0 && drip < 0.9) s.put(BEAD, inside(crown, fq, [R * 0.72, -R * 0.74, -0.05 - drip * 0.3 * squish]), fq, { m: PLAIN, c: [0.45, 0.74, 0.90], s: [0.03, 0.03, 0.045].map((x) => x * spring(drip / 0.2) * (1 - smooth(drip, 0.7, 0.9)) + 1e-3) as V3, more: [2, 0, 0, 0] })
    },
  }
  return me
}
