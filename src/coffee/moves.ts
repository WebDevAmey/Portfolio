import { Spring, clamp, type Move } from '../swipe/moves'
import { PUSHES } from './shaders'
type At = { b: number; m: number; on: boolean; busy: boolean; hover: number; x: number; y: number; dt: number; calm: boolean; way: number }
/** `b` plays the scene from 0 to 1. Undoing never runs it backwards: `m` clears it the way it would really go, stirred or blown away. */
function scene(before: string, after: string, ms: number, hand: 1 | -1, span: [number, number], rest: (a: At) => { q: number[]; busy: boolean }): Move {
  const px = new Spring(0), py = new Spring(0), open = new Spring(0); let on = false, b = 0, m = 0, want = 0, way = 1, held = false, byHand = false, b0 = 0, goal = 0
  return {
    q: [0], label: () => (on ? after : before), on: () => on, open: () => open.x > 0.04 || open.to > 0.5,
    down() { held = true; byHand = false; b0 = goal = m > 0 ? 0 : b },
    drag({ dx }) { if (on) { way = Math.sign(dx) || 1; want = clamp(Math.abs(dx) / 260, 0, 0.32) } else if (dx * hand > 0 || byHand) { byHand = true; goal = clamp(b0 + (dx * hand) / 300, 0, 0.9) } },
    up({ dx, vx }, moved) { held = false; if (on) { if (moved && (Math.abs(dx) > 70 || Math.abs(vx) > 380)) { on = false; way = Math.sign(dx) || 1 } } else if (byHand) on = goal > 0.22 || vx * hand > 380; want = 0; byHand = false },
    tap() { on = !on; want = 0 },
    step(dt, hover, mx, calm, my) {
      if (calm && !byHand) { b = on ? 1 : 0; m = 0 }
      else if (byHand) { m = 0; b += (goal - b) * Math.min(1, dt * 14) }
      else if (on) { if (Math.abs(m - want) > 0.001) m += clamp(want - m, -dt * 3, dt * 8); else { m = want; if (b < 1 && !held) b = Math.min(1, b + (dt * 1000) / ms) } }
      else if (b > 0) { m += dt / 1.05; if (m >= 1) b = m = 0 }
      const wide = (on || byHand) && b > 0 && b >= span[0] && b < span[1] ? 1 : 0; open.to = wide; open.step(dt, wide ? 120 : 135, wide ? 18.5 : 21); if (calm) open.rest()
      px.to = mx; py.to = my; px.step(dt, 260, 30); py.step(dt, 260, 30); if (calm) { px.rest(); py.rest() }
      const run = (on && b < 1) || (!on && b > 0) || m > 0 || held, r = rest({ b, m, on: (on || byHand) && m === 0, busy: run, hover: calm ? 0 : hover, x: px.x, y: py.x, dt, calm, way })
      this.q = [r.q[0], calm ? 0 : hover, px.x, py.x, b, m, ...r.q.slice(1, 7), open.x, ...r.q.slice(7)]
      return run || r.busy || !open.still() || (!calm && hover > 0.01)
    },
  }
}
const go = (s: Spring, to: number, dt: number, k: number, z = 0.92) => { s.to = to; s.step(dt, k, 2 * Math.sqrt(k) * z) }
const ez = (v: number) => { const x = clamp(v); return x * x * (3 - 2 * x) }, part = (v: number, a: number, b: number) => clamp((v - a) / (b - a))
const quiet = (s: Spring[], calm: boolean) => { if (calm) for (const z of s) z.rest(); return !s.every((z) => z.still(0.04)) }

/** Fractions of the whole pour: milk goes in, a breath, then one pull through the middle. */
const P = { in: 0.13, full: 0.66, lift: 0.705, cut: 0.8, end: 0.87 }
export function pour(before: string, after: string): Move {
  const x = new Spring(200), y = new Spring(-190), tilt = new Spring(0.1), show = new Spring(0), flow = new Spring(0); let clock = 0
  return scene(before, after, 5000, -1, [0, P.end], ({ b, on, hover, x: mx, dt, calm }) => {
    const T = part(b, P.in, P.full), pull = part(b, P.lift, P.cut), at = on && b < P.end - 0.03, peek = !on && b === 0 && hover > 0.3
    const i = Math.max(0, PUSHES.findIndex((p) => T <= p.b)), p = PUSHES[i], prev = PUSHES[Math.max(0, i - 1)], cy = prev.y + (p.y - prev.y) * ez(part(T, p.a, p.a + (p.b - p.a) * 0.4)), S = 0.895 * 97; clock += dt
    const hy = b < P.lift - 0.02 ? ((cy - 0.05) / 1.04) * S : -0.94 * S + 1.8 * S * ez(pull), hx = b > P.in && b < P.full ? Math.sin(T * 60) * 3.2 : 0
    if (at) { go(x, hx + (b < P.in ? 14 : 3), dt, 420); go(y, Math.max(-150, hy - (b < P.in ? 104 : pull > 0 ? 112 : 78)), dt, 300); go(tilt, b < P.in - 0.03 ? 0.3 : T >= 1 && pull === 0 ? 0.62 : 0.98 - T * 0.1, dt, 170, 0.8) }
    else if (peek) { go(x, 60 + mx * 0.08, dt, 110); go(y, -116, dt, 110); go(tilt, 0.22 - mx * 0.0014, dt, 110, 0.7) }
    else { go(x, 205, dt, 60); go(y, -190, dt, 60); go(tilt, 0.05, dt, 80) }
    go(show, at || peek ? 1 : 0, dt, at || peek ? 160 : 190)
    go(flow, at && b > P.in - 0.012 ? (T < 1 ? 1 : pull > 0 && pull < 0.97 ? 0.45 : 0) : 0, dt, 640); const busy = quiet([x, y, tilt, show, flow], calm)
    return { q: [hy, x.x, y.x, tilt.x, clamp(show.x), clamp(flow.x), hx, T, ez(pull)], busy }
  })
}

export function season(before: string, after: string): Move {
  const x = new Spring(210), y = new Spring(-190), show = new Spring(0), turn = new Spring(0), jx = new Spring(210), jy = new Spring(-190), jt = new Spring(0.1), jug = new Spring(0), flow = new Spring(0)
  return scene(before, after, 4700, 1, [0, 0.86], ({ b, m, on, hover, x: mx, dt, calm, way }) => {
    const milk = part(b, 0.13, 0.36) * (1 - ez(m * 1.4)), cream = part(b, 0.38, 0.55) * (1 - ez(m * 1.6)), pouring = on && b < 0.38, taps = part(b, 0.6, 0.76) * 4.6, at = on && b > 0.5 && b < 0.765, peek = !on && b === 0 && hover > 0.3
    if (pouring) { go(jx, -5, dt, 300); go(jy, -112, dt, 220); go(jt, b < 0.1 ? 0.3 : 0.86 + milk * 0.12, dt, 170, 0.8) } else if (peek) { go(jx, 44 + mx * 0.08, dt, 110); go(jy, -112, dt, 110); go(jt, 0.22 - mx * 0.0014, dt, 110, 0.7) } else { go(jx, 210, dt, 60); go(jy, -190, dt, 60); go(jt, 0.05, dt, 80) }
    go(jug, pouring || peek ? 1 : 0, dt, 170); go(flow, on && b > 0.122 && b < 0.355 ? 1 : 0, dt, 640)
    const beat = taps > 0 && taps < 3 ? taps % 1 : 0.5, hit = taps > 0 && taps < 3 ? Math.exp(-((beat / 0.13) ** 2)) + Math.exp(-(((beat - 1) / 0.13) ** 2)) : 0
    if (at) { go(x, -4, dt, 260); go(y, -158 + hit * 13, dt, 1500, 0.7); go(turn, 0.16 - hit * 0.3, dt, 1100, 0.7) } else { go(x, 205, dt, 70); go(y, -215, dt, 70); go(turn, 0.5, dt, 80) } go(show, at ? 1 : 0, dt, 200)
    const busy = quiet([x, y, show, turn, jx, jy, jt, jug, flow], calm)
    return { q: [0, way, x.x, y.x, clamp(show.x), turn.x, taps < 4.6 ? taps : 0, milk, cream, jx.x, jy.x, jt.x, clamp(jug.x), clamp(flow.x), b >= 1 ? 1 : part(b, 0.42, 1), part(taps, 0.3, 3.2)], busy }
  })
}
