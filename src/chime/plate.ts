/** A square plate held by a screw in its middle, and the sand on it. Places on the plate run from 0 to 1. */
export type Note = { name: string; hz: number; m: number; n: number; mix: number }
/** Higher notes have busier figures, as on a real plate. In every pair one number is odd, which keeps the middle still whatever the mix, so the screw never rattles. */
export const NOTES: Note[] = ([['E4', 1, 2, -1], ['G4', 1, 3, -1], ['A4', 1, 3, 1], ['C5', 2, 3, -1], ['D5', 1, 5, 1], ['E5', 1, 5, -1], ['G5', 3, 5, 1], ['A5', 3, 5, -1], ['C6', 1, 7, 1], ['D6', 1, 7, -1], ['E6', 3, 7, 1], ['G6', 3, 7, -1], ['A6', 5, 7, -1]] as const).map(([name, m, n, s]) => {
  const semis = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[name[0]]! + 12 * (+name[1] + 1)
  return { name, m, n, hz: 440 * 2 ** ((semis - 69) / 12), mix: s < 0 ? -Math.PI / 4 : Math.PI / 4 }
})
const cos = Math.cos, sin = Math.sin, PI = Math.PI
/** How far the plate swings at a place. A square plate can ring in two ways at the same pitch, and `mix` is how much of each. */
export const swing = (k: Note, mix: number, x: number, y: number) => cos(mix) * cos(k.m * PI * x) * cos(k.n * PI * y) + sin(mix) * cos(k.n * PI * x) * cos(k.m * PI * y)
/** A finger on the plate stops it from moving there. This finds the mix that is still at the finger, closest to the one it had. */
export function damp(k: Note, mix: number, x: number, y: number) {
  const p = cos(k.m * PI * x) * cos(k.n * PI * y), q = cos(k.n * PI * x) * cos(k.m * PI * y); if (Math.hypot(p, q) < 0.02) return mix
  const a = Math.atan2(-p, q); return a + Math.round((mix - a) / PI) * PI
}

const G = 128
/** Thousands of grains. They hop where the plate swings and rest where it does not. */
export class Sand {
  /** x, y, height above the plate, and a number of its own for each grain */
  at: Float32Array; private vy: Float32Array; private wait: Float32Array; private f = new Float32Array((G + 1) * (G + 1)); private gx = new Float32Array((G + 1) * (G + 1)); private gy = new Float32Array((G + 1) * (G + 1)); private seed = 7; pouring = false; falling = 0; key = ''
  constructor(public count: number) { this.at = new Float32Array(count * 4); this.vy = new Float32Array(count); this.wait = new Float32Array(count); for (let i = 0; i < count; i++) this.at[i * 4 + 3] = this.rnd() }
  rnd() { let s = this.seed; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; this.seed = s; return (s >>> 0) / 4294967296 }
  /** New sand, shaken on from above. */
  sprinkle(quick = false) {
    this.pouring = false; this.falling = quick ? 0 : 1.15
    for (let i = 0; i < this.count; i++) { const k = i * 4; this.at[k] = 0.025 + this.rnd() * 0.95; this.at[k + 1] = 0.025 + this.rnd() * 0.95; this.clear(k); this.at[k + 2] = quick ? 0 : 1; this.vy[i] = 0; this.wait[i] = quick ? 0 : this.at[k] * 0.42 + this.rnd() * 0.3 }
  }
  /** Nothing lies on the screw. */
  private clear(k: number) { const { at } = this, x = at[k] - 0.5, y = at[k + 1] - 0.5, r = Math.hypot(x, y); if (r < 0.034 && r > 0) { at[k] = 0.5 + (x / r) * (0.034 + r * 0.3); at[k + 1] = 0.5 + (y / r) * (0.034 + r * 0.3) } }
  pour() { this.pouring = true; this.falling = 0; for (let i = 0; i < this.count; i++) { this.vy[i] = 0; this.wait[i] = this.rnd() * 0.16; this.at[i * 4 + 2] = 0 } }
  /** Works the figure out once on a grid, between two notes if the ruler is between two notes. */
  shape(a: Note, b: Note, t: number, mix: number, mixB: number) {
    const key = `${a.name}${b.name}${t.toFixed(3)}${mix.toFixed(4)}${mixB.toFixed(4)}`; if (key === this.key) return; this.key = key
    const { f, gx, gy } = this, size = a.m + a.n + (b.m + b.n - a.m - a.n) * t
    const row = (k: Note) => { const m = new Float32Array(G + 1), n = new Float32Array(G + 1); for (let i = 0; i <= G; i++) { m[i] = cos((k.m * PI * i) / G); n[i] = cos((k.n * PI * i) / G) } return [m, n, k] as const }
    const A = row(a), B = row(b), ca = cos(mix) * (1 - t), sa = sin(mix) * (1 - t), cb = cos(mixB) * t, sb = sin(mixB) * t
    for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) f[j * (G + 1) + i] = ca * A[0][i] * A[1][j] + sa * A[1][i] * A[0][j] + cb * B[0][i] * B[1][j] + sb * B[1][i] * B[0][j]
    for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) { const k = j * (G + 1) + i, l = i ? k - 1 : k, r = i < G ? k + 1 : k, u = j ? k - G - 1 : k, d = j < G ? k + G + 1 : k; gx[k] = ((f[r] - f[l]) * G) / ((r - l) * size); gy[k] = ((f[d] - f[u]) * G) / (((d - u) / (G + 1)) * size) }
  }
  /** `loud` is how hard the plate rings, 0 to 1. `stir` is how fast the figure is changing: then grains also take long hops, so no line runs short of sand. */
  step(dt: number, loud: number, stir = 0) {
    if (dt <= 0) return
    const { at, vy, wait, f, gx, gy } = this, k60 = dt * 60, hop = Math.sqrt(k60) * 0.034, pull = k60 * 0.0115 * (1 - 0.45 * loud), along = Math.sqrt(k60) * 0.014, leap = Math.min(0.05, stir * 0.03 * k60 * loud)
    if (this.falling > 0) this.falling = Math.max(0, this.falling - dt)
    for (let i = 0; i < this.count; i++) {
      const k = i * 4
      if (this.pouring) { if (wait[i] > 0) { wait[i] -= dt; continue } const y = at[k + 1], free = y > 1; vy[i] += (free ? 4.6 : 3.1 + at[k + 3]) * dt; at[k + 1] = Math.min(9, y + vy[i] * dt); if (!free) at[k] += (this.rnd() - 0.5) * 0.004 * k60; continue }
      if (at[k + 2] > 0) { if (wait[i] > 0) { wait[i] -= dt; continue } vy[i] += 7.5 * dt; at[k + 2] = Math.max(0, at[k + 2] - vy[i] * dt); if (at[k + 2] === 0) vy[i] = 0; continue }
      if (loud < 0.004) continue
      const x = at[k], y = at[k + 1], u = Math.min(G - 1, Math.floor(x * G)), v = Math.min(G - 1, Math.floor(y * G)), fx = x * G - u, fy = y * G - v, c = v * (G + 1) + u
      const blend = (g: Float32Array) => (g[c] * (1 - fx) + g[c + 1] * fx) * (1 - fy) + (g[c + G + 1] * (1 - fx) + g[c + G + 2] * fx) * fy
      const w = blend(f), dx = blend(gx), dy = blend(gy), s = loud * Math.abs(w), own = at[k + 3]
      if (s < 0.02 + own * own * own * 0.13) { // on a still line, grains only wander along it
        const l = Math.hypot(dx, dy); if (loud < 0.12 || l < 0.08) continue
        const a = ((this.rnd() - 0.5) * along * loud) / l; at[k] = Math.min(0.986, Math.max(0.014, x - dy * a)); at[k + 1] = Math.min(0.986, Math.max(0.014, y + dx * a)); this.clear(k); continue
      }
      const g = Math.sign(w) * Math.min(1, s * 3.4) * pull, a = this.rnd() < leap ? 0.2 : Math.min(0.03, hop * s)
      let nx = x + (this.rnd() + this.rnd() - 1) * a - dx * g, ny = y + (this.rnd() + this.rnd() - 1) * a - dy * g
      if (nx < 0.014) nx = 0.028 - nx; else if (nx > 0.986) nx = 1.972 - nx; if (ny < 0.014) ny = 0.028 - ny; else if (ny > 0.986) ny = 1.972 - ny
      at[k] = nx; at[k + 1] = ny; this.clear(k)
    }
  }
  /** A tap throws the sand away from the finger. */
  kick(x: number, y: number, by: number) { const { at } = this; for (let i = 0; i < this.count; i++) { const k = i * 4, dx = at[k] - x, dy = at[k + 1] - y, d = Math.hypot(dx, dy) + 1e-4; if (d < 0.2 && at[k + 2] === 0) { const f = by * (1 - d / 0.2) ** 2 * (0.4 + this.rnd()); at[k] = Math.min(0.985, Math.max(0.015, at[k] + (dx / d) * f)); at[k + 1] = Math.min(0.985, Math.max(0.015, at[k + 1] + (dy / d) * f)) } } }
  get gone() { if (!this.pouring) return false; const { at } = this; for (let i = 1; i < at.length; i += 4) if (at[i] < 1.05) return false; return true }
}

/** The ruler under the hand: `at` counts notes. */
export class Ruler {
  at: number; v = 0; to: number; held = false
  constructor(i: number) { this.at = this.to = i }
  drag(to: number) { const m = NOTES.length - 1; this.to = to < 0 ? to * 0.3 : to > m ? m + (to - m) * 0.3 : to }
  /** Let go: it carries on a little in the direction it was thrown, and stops on a note. */
  free() { this.held = false; this.go(Math.round(this.at + this.v * 0.14)) }
  go(i: number) { this.to = Math.min(NOTES.length - 1, Math.max(0, i)) }
  step(dt: number) { if (dt <= 0) return; const k = this.held ? 1600 : 210, c = 2 * Math.sqrt(k) * (this.held ? 1 : 0.86), n = Math.ceil(dt / 0.004), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((this.to - this.at) * k - this.v * c) * h; this.at += this.v * h } if (!this.held && Math.abs(this.to - this.at) < 0.0015 && Math.abs(this.v) < 0.02) { this.at = this.to; this.v = 0 } }
  get note() { return Math.min(NOTES.length - 1, Math.max(0, Math.round(this.at))) }
  get busy() { return this.held || this.at !== this.to }
}

export const TAPS = 5, PAUSE = 1300
/** Taps in quick succession make one pattern. A tap after a pause starts a new one. Times are in ms from the first tap. */
export function tap(p: { from: number; hits: number[] }, now: number) { const last = p.from + (p.hits.at(-1) ?? -Infinity); return now - last > PAUSE || p.hits.length >= TAPS ? { from: now, hits: [0] } : { from: p.from, hits: [...p.hits, now - p.from] } }

export function track(keys: [number, number][], t: number) { if (t <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const [a, x] = keys[i - 1], [b, y] = keys[i], u = (t - a) / (b - a); return x + (y - x) * u * u * (3 - 2 * u) } return keys.at(-1)![1] }
