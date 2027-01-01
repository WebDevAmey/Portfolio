/** Joins points into triangles (Delaunay), and returns each side once. Used for both templates: the finger's and the face's. */
export function mesh(points: readonly (readonly [number, number])[], longest = Infinity): [number, number][] {
  type Tri = { a: number; b: number; c: number; x: number; y: number; r: number }
  const n = points.length, p = [...points, [-60, -60], [60, -60], [0, 90]] as [number, number][]
  const tri = (a: number, b: number, c: number): Tri => { const [ax, ay] = p[a], [bx, by] = p[b], [cx, cy] = p[c], d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by)) || 1e-9, A = ax * ax + ay * ay, B = bx * bx + by * by, C = cx * cx + cy * cy, x = (A * (by - cy) + B * (cy - ay) + C * (ay - by)) / d, y = (A * (cx - bx) + B * (ax - cx) + C * (bx - ax)) / d; return { a, b, c, x, y, r: (ax - x) ** 2 + (ay - y) ** 2 } }
  let all = [tri(n, n + 1, n + 2)]
  for (let i = 0; i < n; i++) {
    const [x, y] = p[i], side = new Map<string, [number, number] | null>(), keep: Tri[] = []
    for (const t of all) { if ((x - t.x) ** 2 + (y - t.y) ** 2 >= t.r) { keep.push(t); continue } for (const [u, v] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]]) { const k = u < v ? `${u},${v}` : `${v},${u}`; side.set(k, side.has(k) ? null : [u, v]) } }
    for (const s of side.values()) if (s) keep.push(tri(s[0], s[1], i)); all = keep
  }
  const out = new Map<string, [number, number]>()
  for (const t of all) for (const [u, v] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]]) if (u < n && v < n && Math.hypot(p[u][0] - p[v][0], p[u][1] - p[v][1]) < longest) out.set(`${Math.min(u, v)},${Math.max(u, v)}`, [u, v])
  return [...out.values()]
}
