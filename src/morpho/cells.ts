/** Cuts a shape into cells. Every cell is a ring of RAYS points around its centre, so any two shapes can morph into each other. */
export const RAYS = 72, COUNT = 72
export type XY = [number, number]
export type Cell = { c: XY; ring: XY[] }

export const random = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const angle = (k: number) => (k / RAYS) * Math.PI * 2

/** Spreads COUNT points evenly over wherever `inside` is true. `mirror` keeps left and right the same. */
export function spread(hw: number, hh: number, inside: (x: number, y: number) => boolean, seed: number, mirror = false): XY[] {
  const rnd = random(seed), pts: XY[] = [], spine = mirror ? 4 : 0, free = mirror ? (COUNT - spine) / 2 : COUNT
  while (pts.length < free) { const x = mirror ? rnd() * hw : (rnd() * 2 - 1) * hw, y = (rnd() * 2 - 1) * hh; if (inside(x, y)) pts.push([x, y]) }
  const mid: XY[] = Array.from({ length: spine }, (_, i) => [0, hh * (-0.45 + i * 0.25)])
  const all = (): XY[] => (mirror ? [...pts, ...mid, ...pts.map(([x, y]): XY => [-x, y])] : pts)
  for (let turn = 0; turn < 24; turn++) {
    const now = all(), sum = pts.map(() => [0, 0, 0])
    for (let y = -hh; y <= hh; y += 3) for (let x = mirror ? 0 : -hw; x <= hw; x += 3) {
      if (!inside(x, y)) continue
      let best = 0, near = Infinity
      now.forEach((p, i) => { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < near) { near = d; best = i } })
      if (best < pts.length) { sum[best][0] += x; sum[best][1] += y; sum[best][2]++ }
    }
    sum.forEach(([x, y, n], i) => { if (n) pts[i] = [x / n, y / n] })
  }
  return all()
}

/** Voronoi cells inside a box, with a point placed exactly on each corner. */
export function cut(sites: XY[], hw: number, hh: number): Cell[] {
  return sites.map((c, i) => {
    // each wall is n·p = d, seen from the centre
    const walls: [number, number, number][] = [[1, 0, hw - c[0]], [-1, 0, hw + c[0]], [0, 1, hh - c[1]], [0, -1, hh + c[1]]]
    sites.forEach((s, j) => { if (j === i) return; const x = s[0] - c[0], y = s[1] - c[1], l = Math.hypot(x, y); walls.push([x / l, y / l, l / 2]) })
    const hit: number[] = [], ring: XY[] = []
    for (let k = 0; k < RAYS; k++) {
      const x = Math.cos(angle(k)), y = Math.sin(angle(k)); let r = Infinity
      walls.forEach(([nx, ny, d], w) => { const f = nx * x + ny * y; if (f > 1e-6 && d / f < r) { r = d / f; hit[k] = w } })
      ring.push([x * r, y * r])
    }
    for (let k = 0; k < RAYS; k++) {
      const n = (k + 1) % RAYS; if (hit[k] === hit[n]) continue
      const [a, b, d] = walls[hit[k]], [e, f, g] = walls[hit[n]], det = a * f - b * e; if (Math.abs(det) < 1e-6) continue
      const p: XY = [(d * f - b * g) / det, (a * g - d * e) / det]
      const far = (q: XY) => Math.hypot(q[0] - p[0], q[1] - p[1]), near = far(ring[k]) < far(ring[n]) ? k : n
      if (far(ring[near]) < 6) ring[near] = p
    }
    return { c, ring }
  })
}
/** A plain rectangle as one cell, for drawing the whole thing unbroken. */
export const whole = (hw: number, hh: number): Cell => cut([[0, 0]], hw, hh)[0]
