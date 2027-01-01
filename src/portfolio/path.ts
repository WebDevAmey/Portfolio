/** A polyline that knows how long it is. `p` is x,y pairs and `s` is the distance travelled at each one. */
export type Line = { p: Float32Array; s: Float32Array; L: number }
export type Placed = { line: Line; x: number; y: number }

export function measure(p: Float32Array): Line {
  const n = p.length / 2, s = new Float32Array(n)
  for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.sqrt((p[i * 2] - p[i * 2 - 2]) ** 2 + (p[i * 2 + 1] - p[i * 2 - 1]) ** 2)
  return { p, s, L: s[n - 1] }
}

/** Soft thread cannot turn on the spot, so corners are relaxed by averaging neighbours. The two ends stay put. */
export function relax(p: Float32Array, times: number) {
  let a = p, b = new Float32Array(p)
  for (let k = 0; k < times; k++) { for (let i = 2; i < p.length - 2; i++) b[i] = a[i] * 0.5 + (a[i - 2] + a[i + 2]) * 0.25; [a, b] = [b, new Float32Array(b)] }
  return a
}

/** Pixels between samples. Close enough that a point sliding along the line never ticks from one corner to the next. */
const FINE = 2
const SVG = 'http://www.w3.org/2000/svg'
/** Reads an SVG path as `n + 1` evenly spaced points. Browsers measure a long path from its start for every point, so each piece is measured on its own. */
export function points(d: string, count: (length: number) => number) {
  const parts: { el: SVGPathElement; L: number }[] = []; let x = '0', y = '0', total = 0
  for (const [, c, rest] of d.matchAll(/([MLCA])([^MLCA]*)/g)) {
    const v = rest.match(/-?[\d.]+/g) ?? [], size = { M: 2, L: 2, C: 6, A: 7 }[c]!
    for (let i = 0; i + size <= v.length; i += size) {
      const to = v.slice(i, i + size)
      if (c !== 'M') { const el = document.createElementNS(SVG, 'path'); el.setAttribute('d', `M${x} ${y}${c}${to.join(' ')}`); const L = el.getTotalLength(); parts.push({ el, L }); total += L }
      x = to[size - 2]; y = to[size - 1]
    }
  }
  const n = count(total), p = new Float32Array((n + 1) * 2); let k = 0, gone = 0
  for (let i = 0; i <= n; i++) { const s = (total * i) / n; while (k < parts.length - 1 && s > gone + parts[k].L) gone += parts[k++].L; const q = parts[k].el.getPointAtLength(s - gone); p[i * 2] = q.x; p[i * 2 + 1] = q.y }
  return { p, L: total }
}
const kept = new Map<string, Line>()
/** Turns an SVG path into a line fitted inside a box, keeping its proportions. The answer is kept, because pages turn often and windows rarely change size. */
export function fit(d: string, vb: [number, number, number, number], w: number, h: number, soften = 5, ax = 0.5): Line {
  const key = `${w} ${h} ${soften} ${ax} ${d}`, had = kept.get(key); if (had) return had
  const k = Math.min(w / vb[2], h / vb[3]), ox = (w - vb[2] * k) * ax - vb[0] * k, oy = (h - vb[3] * k) / 2 - vb[1] * k, { p } = points(d, (L) => Math.max(8, Math.ceil((L * k) / FINE)))
  for (let i = 0; i < p.length; i += 2) { p[i] = p[i] * k + ox; p[i + 1] = p[i + 1] * k + oy }
  const line = measure(relax(p, soften * (4 / FINE) ** 2)); if (kept.size > 40) kept.clear(); kept.set(key, line); return line
}

export const ends = ({ line: { p }, x, y }: Placed) => {
  const n = p.length, a = Math.min(n - 2, 6), u = (dx: number, dy: number) => { const l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l] as const }
  return { from: [p[0] + x, p[1] + y] as const, out: u(p[a] - p[0], p[a + 1] - p[1]), to: [p[n - 2] + x, p[n - 1] + y] as const, on: u(p[n - 2] - p[n - 2 - a], p[n - 1] - p[n - 1 - a]) }
}

/** The loose stretch between two drawings: leaves one and arrives at the other without a kink. */
export function link(a: Placed, b: Placed): Placed {
  const A = ends(a), B = ends(b), d = Math.hypot(B.from[0] - A.to[0], B.from[1] - A.to[1]), h = Math.min(520, Math.max(50, d * 0.42)), n = 56, p = new Float32Array((n + 1) * 2)
  for (let i = 0; i <= n; i++) {
    const t = i / n, m = 1 - t, c0 = m * m * m, c1 = 3 * m * m * t, c2 = 3 * m * t * t, c3 = t * t * t
    for (const j of [0, 1] as const) p[i * 2 + j] = c0 * A.to[j] + c1 * (A.to[j] + A.on[j] * h) + c2 * (B.from[j] - B.out[j] * h) + c3 * B.from[j]
  }
  return { line: measure(p), x: 0, y: 0 }
}

/** Lays `n` evenly spaced points on a chain of lines, covering `len` from `start`. This is what makes one thread slide from drawing to drawing. */
export function lay(chain: Placed[], start: number, len: number, n: number, out: Float32Array) {
  let c = 0, base = 0, k = 1
  for (let i = 0; i < n; i++) {
    const s = Math.max(0, start + (len * i) / (n - 1))
    while (c < chain.length - 1 && s > base + chain[c].line.L) { base += chain[c].line.L; c++; k = 1 }
    const { line: l, x, y } = chain[c], q = Math.min(l.L, s - base), last = l.s.length - 1
    while (k < last && l.s[k] < q) k++
    const a = l.s[k - 1], t = Math.min(1, Math.max(0, (q - a) / (l.s[k] - a || 1)))
    out[i * 2] = l.p[k * 2 - 2] + (l.p[k * 2] - l.p[k * 2 - 2]) * t + x; out[i * 2 + 1] = l.p[k * 2 - 1] + (l.p[k * 2 + 1] - l.p[k * 2 - 1]) * t + y
  }
}

export type Hold = [number, number]
/** Which drawing the page is at. Whole numbers are finished drawings, anything between is thread on the move. */
export function whereabouts(holds: Hold[], y: number) {
  for (let i = 0; i < holds.length; i++) {
    if (y > holds[i][1]) continue
    if (y >= holds[i][0] || i === 0) return i
    const a = holds[i - 1][1], t = (y - a) / (holds[i][0] - a || 1); return i - 1 + t * t * (3 - 2 * t)
  }
  return holds.length - 1
}
