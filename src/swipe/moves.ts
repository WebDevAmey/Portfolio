/** How each button moves. No drawing here: a move turns hands into a few numbers (`q`) that its picture reads. */
export class Spring {
  v = 0; to: number
  constructor(public x: number) { this.to = x }
  step(dt: number, k: number, c: number) { this.v += ((this.to - this.x) * k - this.v * c) * dt; this.x += this.v * dt }
  still(e = 0.002) { return Math.abs(this.to - this.x) < e && Math.abs(this.v) < e * 20 }
  rest() { this.x = this.to; this.v = 0 }
}
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
/** Past the end it still gives, but less and less. */
export const rubber = (v: number, room: number) => (v * room) / (Math.abs(v) + room)
export type Drag = { dx: number; dy: number; vx: number; vy: number }
export interface Move {
  q: number[]; label(): string; /** True while the picture is bigger than the button. */ open?(): boolean; /** For buttons that are on or off. */ on?(): boolean; /** Degrees the whole button leans. */ lean?(): number
  down?(): void; drag(d: Drag): void; /** `moved` is false for a plain tap. */ up(d: Drag, moved: boolean): void
  /** Click, tap or keyboard: does the whole gesture by itself. */ tap(back?: boolean): void
  /** Returns true while anything is still moving. */ step(dt: number, hover: number, mx: number, calm: boolean, my: number): boolean
}

export function sling(before: string, after: string): Move {
  const at = new Spring(-108), px = new Spring(0), py = new Spring(0); let side = false, held = false, wind = 0
  const fire = (power: number) => { side = !side; at.to = side ? 104 : -108; at.v = (side ? 1 : -1) * (500 + power * 16); px.to = py.to = 0; px.v = (side ? 1 : -1) * power * 9; py.v = -power * 7 }
  return {
    q: [-108, 0, 0, 0], label: () => (side ? after : before), on: () => side,
    down() { held = true }, drag({ dx, dy }) { const l = Math.hypot(dx, dy) || 1, r = rubber(l, 62) / l; px.to = dx * r; py.to = dy * r },
    up(_, moved) { held = false; const l = Math.hypot(px.x, py.x); if (moved && l > 17) fire(l); else px.to = py.to = 0 },
    tap() { if (!wind) { wind = 0.15; px.to = side ? 24 : -24; py.to = 12 } },
    step(dt, _h, _m, calm) {
      if (wind) { wind = Math.max(0, wind - dt); if (!wind || calm) { wind = 0; fire(30) } }
      at.step(dt, 170, 23); const k = held || wind ? 1100 : 520, c = held || wind ? 58 : 17; px.step(dt, k, c); py.step(dt, k, c)
      if (calm && !held) [at, px, py].forEach((s) => s.rest())
      this.q = [at.x, px.x, py.x, clamp(at.v / 1100, -1, 1)]; return !!wind || !at.still(0.02) || !px.still(0.02) || !py.still(0.02)
    },
  }
}

export function peel(before: string, after: string): Move {
  const t = new Spring(0), a = new Spring(0.3), lift = new Spring(0); let on = false, held = false, t0 = 0
  return {
    q: [150, 0.3, 0], label: () => (on ? after : before), on: () => on,
    down() { held = true; t0 = t.x; t.v = 0 }, drag({ dx, dy }) { const v = t0 - dx / 420; t.to = v < 0 ? rubber(v, 0.02) : v > 1 ? 1 : v; a.to = clamp(0.3 - dy * 0.006, -0.35, 0.75) },
    up({ vx }, moved) { held = false; if (moved) on = Math.abs(vx) > 380 ? vx < 0 : on ? t.x > 0.83 : t.x > 0.17; t.to = on ? 1 : 0; t.v = clamp(-vx / 420, -4, 4); a.to = 0.3 },
    tap() { on = !on; t.to = on ? 1 : 0 },
    step(dt, h, _m, calm) {
      if (held) t.step(dt, 900, 58); else t.step(dt, 52, 14.4); a.step(dt, 120, 21); lift.to = h; lift.step(dt, 180, 24); if (calm && !held) [t, a].forEach((s) => s.rest())
      const x = t.x; this.q = [151 - lift.x * 9 * (1 - clamp(x * 6)) - x * 345, a.x, clamp((x - 0.42) / 0.42) ** 2 * (3 - 2 * clamp((x - 0.42) / 0.42))]; return held || !t.still(0.0006) || !a.still() || !lift.still()
    },
  }
}

export function drum(items: string[]): Move {
  const r = new Spring(0), dip = new Spring(0); let held = false, r0 = 0
  return {
    q: [0, 0, 0], label: () => items[((Math.round(r.to) % items.length) + items.length) % items.length],
    down() { held = true; r0 = r.x; r.v = 0; r.to = r.x }, drag({ dx }) { r.to = r0 - dx / 150 },
    up({ vx }) { held = false; const v = -vx / 150; r.to = Math.round(r.x + clamp(v * 0.24, -4, 4)); r.v = v },
    tap(back) { r.to = Math.round(r.to) + (back ? -1 : 1) },
    step(dt, _h, _m, calm) {
      if (held) r.step(dt, 1600, 78); else r.step(dt, 95, 17.5); if (calm && !held) r.rest(); dip.to = -clamp(Math.abs(r.v) * 1.1, 0, 8); dip.step(dt, 260, 17); if (calm) dip.rest()
      this.q = [r.x, r.v, dip.x]; return held || !r.still(0.0006) || !dip.still(0.01)
    },
  }
}

export function cord(before: string, after: string): Move {
  const x = new Spring(0), y = new Spring(0), dark = new Spring(0); let on = false, held = false, latched = false, auto = 0
  return {
    q: [0, 0, 0], label: () => (on ? after : before), on: () => on,
    down() { held = true }, drag({ dx, dy }) { x.to = rubber(dx, 46); y.to = dy > 0 ? rubber(dy, 58) : rubber(dy, 14) }, up() { held = false; x.to = y.to = 0 },
    tap() { auto = 0.17; y.to = 33 },
    step(dt, _h, _m, calm) {
      if (auto) { auto = Math.max(0, auto - dt); if (!auto) y.to = 0 }
      const tight = held || auto; x.step(dt, tight ? 700 : 150, tight ? 44 : 5.5); y.step(dt, tight ? 800 : 420, tight ? 46 : 13)
      if (!latched && y.x > 15) { latched = true; on = !on; dark.to = on ? 1 : 0 } if (latched && y.x < 6) latched = false // clicks once a pull, like a real one
      dark.step(dt, 40, 12.6); if (calm) { dark.rest(); if (!tight) { x.rest(); y.rest() } }
      this.q = [x.x, y.x, clamp(dark.x)]; return !!auto || held || !x.still(0.03) || !y.still(0.03) || !dark.still(0.0008)
    },
  }
}

export function binge(idle: string, some: (n: number) => string, all: string, max = 8): Move {
  const v = new Spring(0); let n = 0, n0 = 0, held = 0, next = 0, moved = false, down = false, grew = false
  const set = (k: number) => { n = clamp(Math.round(k), 0, max); v.to = n }
  return {
    q: [0], label: () => (n === 0 ? idle : n === max ? all : some(n)),
    down() { down = true; held = 0; next = 0.26; n0 = n; moved = grew = false }, drag({ dx }) { if (!grew) { moved = true; set(n0 + dx / 34) } },
    up(_, m) { down = false; if (!m && !moved && !grew) this.tap() }, tap(back) { set(back ? n - 1 : n === max ? 0 : n + 1) },
    step(dt, _h, _m, calm) {
      if (down && !moved) { held += dt; if (held > next && n < max) { grew = true; set(n + 1); next += Math.max(0.13, 0.3 - n * 0.026) } }
      v.step(dt, 230, 27); if (calm) v.rest(); this.q = [clamp(v.x, 0, max)]; return down || !v.still()
    },
  }
}

export function lens(before: string, after: string): Move {
  const u = new Spring(0), tilt = new Spring(0); let on = false, held = false, u0 = 0
  return {
    q: [0, 0], label: () => (on ? after : before), on: () => on, lean: () => tilt.x,
    down() { held = true; u0 = u.x; u.v = 0 }, drag({ dx }) { const k = u0 + dx / 190; u.to = k < 0 ? rubber(k, 0.05) : k > 1 ? 1 + rubber(k - 1, 0.05) : k; tilt.to = rubber(dx * 0.16, 17) },
    up({ vx }, moved) { held = false; if (moved) on = Math.abs(vx) > 350 ? vx > 0 : on ? u.x > 0.65 : u.x > 0.35; u.to = on ? 1 : 0; u.v = clamp(vx / 190, -5, 5) },
    tap() { on = !on; u.to = on ? 1 : 0; tilt.v += on ? 190 : -190 },
    step(dt, h, mx, calm) {
      if (held) u.step(dt, 900, 58); else { u.step(dt, 62, 15.5); tilt.to = h * clamp(mx / 160, -1, 1) * 5 } tilt.step(dt, 130, 15); if (calm && !held) { u.rest(); tilt.to = 0; tilt.rest() }
      this.q = [clamp(u.x, -0.06, 1.06), tilt.x]; return held || !u.still() || !tilt.still(0.02)
    },
  }
}
