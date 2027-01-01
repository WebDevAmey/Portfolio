import { add, ashore, CITIES, cross, gapOf, north, PICK, place, ROADS, S, times, turn, unit, walk, type V } from './world'

/** Small models of the building each city is known for, some trees, and the Himalaya. Everything is measured in squares of the load. */
const rgb = (h: string): V => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as V
const WHITE = rgb('#f7f7f5'), PALE = rgb('#e6e8e8'), STONE = rgb('#d3d7d9'), DARK = rgb('#6d757c'), LEAF = [rgb('#a3b29c'), rgb('#93a68e'), rgb('#b6c0aa')]
/** PLAIN keeps its own colour, GLASS has windows, ACCENT takes the colour of the stop. */
const PLAIN = 0, GLASS = 1, ACCENT = 2, SHUTTER = 3
/** Offset from its place, normal, colour, the place itself, window coordinates, kind and owner. */
export const STRIDE = 16
export const TREE = -1, PEAK = -2
/** Every city has three owners: its landmark, the streets around it, and the warehouse that takes the boxes in. */
export const STREET = 12, DEPOT = 24
/** The top of a warehouse door, and how high its label sits. */
export const GATE = 5.2, DEPOT_TOP = 12.5
/** How high the label of each city sits, in squares. */
export const TOPS = [13, 20, 14, 13.5, 15, 14, 12, 17, 15.5, 17, 13.5, 13]

export function sights() {
  const out: number[] = []; let b: V = [0, 0, 1], X: V = [1, 0, 0], Z: V = [0, 0, 1], who = 0, seed = 11
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, r = (a: number, c: number) => a + (c - a) * rnd()
  /** Stand somewhere: x runs east, y up, z south, towards the camera. */
  const stand = (p: V, id: number, spin = 0) => { const n = north(p), e = cross(n, p); b = p; who = id; X = unit(add(times(e, Math.cos(spin)), n, Math.sin(spin))); Z = cross(X, p) }
  const world = (p: V): V => add(add(times(X, p[0]), b, p[1]), Z, p[2])
  const put = (p: V, n: V, c: V, u = 0, v = 0, k = PLAIN) => out.push(...times(world(p), S), ...world(n), ...c, ...b, u, v, k, who)
  const quad = (q: V[], c: V, k = PLAIN, nu = 1, nv = 1) => { const n = unit(cross(add(q[1], q[0], -1), add(q[3], q[0], -1))), uv = [[0, 0], [nu, 0], [nu, nv], [0, nv]]; for (const i of [0, 1, 2, 0, 2, 3]) put(q[i], n, c, uv[i][0], uv[i][1], k) }
  const tri = (q: V[], c: V, k = PLAIN) => { const n = unit(cross(add(q[1], q[0], -1), add(q[2], q[0], -1))); q.forEach((p) => put(p, n, c, 0, 0, k)) }
  /** A block that may narrow towards the top: middle, size below, height from and to, size above. */
  const block = (x: number, z: number, w: number, d: number, y0: number, y1: number, c = WHITE, k = PLAIN, w1 = w, d1 = d, top = k === GLASS ? PLAIN : k) => {
    const [a, e, f, g] = [w / 2, d / 2, w1 / 2, d1 / 2], lo: V[] = [[x - a, y0, z + e], [x + a, y0, z + e], [x + a, y0, z - e], [x - a, y0, z - e]], hi: V[] = [[x - f, y1, z + g], [x + f, y1, z + g], [x + f, y1, z - g], [x - f, y1, z - g]], rows = Math.max(1, Math.round((y1 - y0) / 1.7))
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad([lo[i], lo[j], hi[j], hi[i]], c, k, Math.max(1, Math.round((i % 2 ? d : w) / 1.25)), rows) } quad(hi, c, top)
  }
  /** Anything round: a list of radius and height, turned about its middle. */
  const spun = (x: number, z: number, line: [number, number][], c = WHITE, k = PLAIN, N = 14) => {
    for (let j = 0; j < line.length - 1; j++) { const [r0, y0] = line[j], [r1, y1] = line[j + 1], l = Math.hypot(y1 - y0, r0 - r1) || 1, nr = (y1 - y0) / l, ny = (r0 - r1) / l
      for (let i = 0; i < N; i++) { const at = (q: number, R: number, y: number): [V, V] => { const t = (q / N) * Math.PI * 2; return [[x + Math.sin(t) * R, y, z + Math.cos(t) * R], [Math.sin(t) * nr, ny, Math.cos(t) * nr]] }, q = [at(i, r0, y0), at(i + 1, r0, y0), at(i + 1, r1, y1), at(i, r1, y1)]; for (const n of [...(r0 > 1e-3 ? [0, 1, 2] : []), ...(r1 > 1e-3 ? [0, 2, 3] : [])]) put(q[n][0], q[n][1], c, 0, 0, k) } }
  }
  const onion = (R: number, y: number, h: number): [number, number][] => [[R * 0.8, y], [R * 0.98, y + h * 0.14], [R, y + h * 0.28], [R * 0.86, y + h * 0.48], [R * 0.5, y + h * 0.68], [R * 0.16, y + h * 0.84], [0, y + h]]
  const cap = (x: number, z: number, R: number, y: number, k = ACCENT) => spun(x, z, onion(R, y, R * 2.1), WHITE, k, 10)
  const tower = (x: number, z: number, R: number, h: number, rings: number[], k = ACCENT) => { spun(x, z, [[R, 0], [R * 0.72, h]], WHITE, PLAIN, 10); for (const y of rings) spun(x, z, [[R * 0.8, y - 0.3], [R * 1.4, y], [R * 1.4, y + 0.35], [0, y + 0.35]], WHITE, k, 10); cap(x, z, R * 0.95, h, k) }
  /** An open archway: a dark shape laid just in front of a wall. */
  const arch = (x: number, y0: number, w: number, h: number, z: number, c = DARK, side = 0) => { const R = w / 2, y1 = y0 + h - R * 1.15, at = (a: number, y: number): V => (side ? [z * side, y, x - a * side] : [x + a, y, z]); quad([at(-R, y0), at(R, y0), at(R, y1), at(-R, y1)], c); for (let i = 0; i < 6; i++) { const p = (q: number) => at(R * Math.cos((q / 6) * Math.PI), y1 + R * 1.15 * Math.sin((q / 6) * Math.PI)); tri([at(0, y1), p(i), p(i + 1)], c) } }
  const beam = (p: V, q: V, t: number, k = PLAIN) => { const d = unit(add(q, p, -1)), s = unit(cross(d, [0, 0, 1])), h: V = times(s, t / 2), f: V = [0, 0, t / 2], g = (o: V, a: number, c: number) => add(add(o, h, a), f, c); quad([g(p, -1, 1), g(p, 1, 1), g(q, 1, 1), g(q, -1, 1)].reverse(), WHITE, k); quad([g(p, 1, 1), g(p, 1, -1), g(q, 1, -1), g(q, 1, 1)].reverse(), WHITE, k); quad([g(p, -1, -1), g(p, -1, 1), g(q, -1, 1), g(q, -1, -1)].reverse(), WHITE, k) }
  /** A temple tower that bows in towards the top. */
  const spire = (x: number, z: number, w: number, y: number, h: number, k = PLAIN) => { const at = (t: number) => w * (1 - 0.74 * t ** 2.1); for (let i = 0; i < 8; i++) { const a = at(i / 8), c = at((i + 1) / 8); block(x, z, a, a, y + (h * i) / 8, y + (h * (i + 1)) / 8 - 0.1, i % 2 ? PALE : WHITE, k, c * 1.02, c * 1.02) } spun(x, z, [[w * 0.2, y + h - 0.1], [w * 0.3, y + h + 0.25], [w * 0.2, y + h + 0.6], [0, y + h + 0.6]], WHITE, ACCENT, 10); cap(x, z, w * 0.11, y + h + 0.6) }

  /** A roof with its ridge running east to west. */
  const gable = (x: number, z: number, w: number, d: number, y: number, h: number, c: V, end = WHITE) => { const a = w / 2, e = d / 2; quad([[x - a, y, z + e], [x + a, y, z + e], [x + a, y + h, z], [x - a, y + h, z]], c); quad([[x + a, y, z - e], [x - a, y, z - e], [x - a, y + h, z], [x + a, y + h, z]], c); tri([[x + a, y, z + e], [x + a, y, z - e], [x + a, y + h, z]], end); tri([[x - a, y, z - e], [x - a, y, z + e], [x - a, y + h, z]], end) }
  /** One tooth of a factory roof: a window to the west, a slope to the east. */
  const tooth = (x0: number, x1: number, z0: number, z1: number, y: number, h: number, c: V) => { quad([[x0, y, z0], [x0, y, z1], [x0, y + h, z1], [x0, y + h, z0]], WHITE, GLASS, 4, 1); quad([[x0, y + h, z1], [x1, y, z1], [x1, y, z0], [x0, y + h, z0]], c); tri([[x0, y, z1], [x1, y, z1], [x0, y + h, z1]], WHITE); tri([[x1, y, z0], [x0, y, z0], [x0, y + h, z0]], WHITE) }

  const at = (i: number) => stand(CITIES[i].p, i)
  // Mumbai, the yard: the Gateway of India.
  at(0); block(0, 0, 14.5, 5.4, 0, 0.7, STONE); block(0, 0, 12.6, 4, 0.7, 7.6); block(0, 0, 13.1, 4.5, 7.6, 8.2, WHITE, ACCENT); block(0, 0, 5.4, 4.3, 8.2, 9, PALE); arch(0, 0.7, 3.8, 6.1, 2.03); for (const x of [-4.4, 4.4]) arch(x, 0.7, 1.9, 4, 2.03); for (const x of [-2.6, 2.6]) for (const z of [-1.5, 1.5]) { spun(x, z, [[0.6, 0.7], [0.5, 10]], WHITE, PLAIN, 8); cap(x, z, 0.62, 10) }
  // Delhi: the Qutub Minar, with a corner of the old arches.
  at(1); block(0, 0, 13, 7, 0, 0.5, STONE); let y = 0.5, R = 2.1; for (const h of [5.4, 4, 3.1, 2.4, 1.9]) { spun(0, 0, [[R, y], [R * 0.86, y + h]], WHITE, PLAIN, 18); y += h; spun(0, 0, [[R * 0.84, y - 0.45], [R * 1.12, y - 0.1], [R * 1.12, y + 0.25], [0, y + 0.25]], WHITE, ACCENT, 18); R *= 0.8 } cap(0, 0, 0.55, y + 0.2); block(-4.7, -1.6, 3, 0.9, 0.5, 4.6, PALE); arch(-4.7, 0.5, 1.6, 3.2, -1.12); block(4.5, 0.6, 2.6, 2.6, 0.5, 2.2, PALE); cap(4.5, 0.6, 1.1, 2.2, PLAIN)
  // Agra: the Taj Mahal.
  at(2); block(0, 0, 17.5, 9.5, 0, 0.9, STONE); block(0, 0, 8.4, 6.4, 0.9, 5.4); block(0, 0, 3.3, 6.8, 0.9, 6.1); arch(0, 0.9, 2.3, 4.6, 3.43); for (const x of [-2.9, 2.9]) for (const h of [0.9, 3]) arch(x, h, 1.1, 1.9, 3.23, STONE); spun(0, 0, [[2, 5.4], [2, 6.8]], WHITE, PLAIN, 20); spun(0, 0, onion(2.45, 6.6, 5.6), WHITE, ACCENT, 20); for (const x of [-2.9, 2.9]) for (const z of [-1.9, 1.9]) { spun(x, z, [[0.75, 5.4], [0.7, 6.2]], WHITE, PLAIN, 8); cap(x, z, 0.85, 6.1) } for (const x of [-7.6, 7.6]) for (const z of [-3.6, 3.6]) tower(x, z, 0.62, 8.4, [3.4, 6.2], PLAIN)
  // Jaipur: the Hawa Mahal, a wall of little windows.
  at(3); block(0, 0, 16.5, 4.6, 0, 0.5, STONE); [[15.4, 2.6], [15.4, 2.4], [10.8, 2.1], [6.8, 1.9], [3.4, 1.8]].reduce((h, [w, t], i) => { block(0, -0.2 * i, w, 3.2 - i * 0.3, h, h + t, i % 2 ? PALE : WHITE, GLASS); block(0, -0.2 * i, w + 0.35, 3.5 - i * 0.3, h + t - 0.22, h + t, WHITE, ACCENT); const n = [0, 6, 4, 2, 1][i]; for (let k = 0; k < n; k++) cap(n > 1 ? -w / 2 + 0.8 + ((w - 1.6) * k) / (n - 1) : 0, 0.7 - 0.2 * i, 0.55, h + t); return h + t }, 0.5); arch(0, 0.5, 1.8, 2.2, 1.63)
  // Ahmedabad: the shaking minarets.
  at(4); block(0, 0, 14, 5.4, 0, 0.6, STONE); block(0, 0, 12, 4, 0.6, 5); block(0, 0.1, 4.6, 4.3, 0.6, 6.6); arch(0, 0.6, 2.9, 5.2, 2.28); for (const x of [-4.3, 4.3]) arch(x, 0.6, 1.6, 3.2, 2.03); for (const x of [-3.4, 3.4]) tower(x, 1.3, 1, 12.2, [5.4, 8.2, 11]); for (const x of [-1.5, 1.5, 4.6, -4.6]) cap(x, -0.4, 0.95, 5, PLAIN)
  // Varanasi: temple towers above the steps down to the river.
  at(5); for (let i = 0; i < 4; i++) block(0, 2.7 - i * 0.9, 16 - i * 0.6, 5.4, 0, 0.55 * (i + 1), i % 2 ? PALE : STONE); block(0, -1.6, 13, 3.4, 2.2, 4, WHITE, GLASS); spire(-0.4, -1.4, 3.6, 4, 7.4); spire(4.3, -1.2, 2.5, 4, 4.8); spire(-4.9, -1.2, 2.7, 4, 5.4); for (const x of [-2.6, 2.1]) { spun(x, 1.9, [[1, 3.4], [0, 4.1]], WHITE, ACCENT, 10); spun(x, 1.9, [[0.07, 1.6], [0.07, 3.6]], DARK, PLAIN, 5) }
  // Kolkata: the Howrah Bridge.
  at(6); block(0, 0, 21, 2.6, 1.9, 2.35, PALE); for (const x of [-5.4, 5.4]) for (const z of [-1.2, 1.2]) { beam([x - 0.75, 0, z], [x, 9.6, z], 0.5, ACCENT); beam([x + 0.75, 0, z], [x, 9.6, z], 0.5, ACCENT) } { const top = (x: number) => { const a = Math.abs(x); return a > 5.4 ? 9.6 - ((a - 5.4) / 5.1) ** 0.75 * 7 : 4.9 + (a / 5.4) ** 2.2 * 4.7 }; for (const z of [-1.2, 1.2]) for (let i = -10; i < 10; i++) { const a = i * 1.05, c = a + 1.05; beam([a, top(a), z], [c, top(c), z], 0.42); beam([a, 2.2, z], [a, top(a), z], 0.2); beam(i % 2 ? [a, 2.2, z] : [a, top(a), z], i % 2 ? [c, top(c), z] : [c, 2.2, z], 0.2) } }
  // Bhubaneswar: the Lingaraj temple.
  at(7); block(0, 0, 14.5, 7, 0, 0.6, STONE); spire(2.7, -0.2, 5.2, 0.6, 12.4); arch(2.7, 0.6, 1.4, 2.6, 2.43); for (const [x, w, h] of [[-1.8, 3.8, 3], [-5, 3, 2.3]]) { block(x, 0, w, w, 0.6, 0.6 + h); for (let i = 0; i < 4; i++) block(x, 0, w * (1.08 - i * 0.25), w * (1.08 - i * 0.25), 0.6 + h + i * 0.6, 1.14 + h + i * 0.6, i % 2 ? PALE : WHITE, i === 3 ? ACCENT : PLAIN, w * (0.94 - i * 0.25), w * (0.94 - i * 0.25)) }
  // Hyderabad: the Charminar.
  at(8); block(0, 0, 11.5, 9, 0, 0.5, STONE); block(0, 0, 7.6, 7.6, 0.5, 7.2); arch(0, 0.5, 4.2, 5.8, 3.83); arch(0, 0.5, 4.2, 5.8, 3.83, DARK, 1); arch(0, 0.5, 4.2, 5.8, 3.83, DARK, -1); block(0, 0, 8.1, 8.1, 7.2, 7.6, WHITE, ACCENT); block(0, 0, 7.4, 7.4, 7.6, 8.9, PALE, GLASS); for (const x of [-3.8, 3.8]) for (const z of [-3.8, 3.8]) tower(x, z, 0.95, 12.6, [4.6, 7.5, 10.3])
  // Chennai: the gate tower of the Kapaleeshwarar temple.
  at(9); block(0, 0, 13.5, 7, 0, 0.5, STONE); block(0, 0, 10, 5.6, 0.5, 3.8); arch(0, 0.5, 1.9, 2.9, 2.83); for (let i = 0; i < 8; i++) { const w = 9.2 - i * 0.78, d = 5 - i * 0.42; block(0, 0, w, d, 3.8 + i * 1.25, 5.05 + i * 1.25, i % 2 ? PALE : WHITE, i % 2 ? ACCENT : GLASS, w - 0.55, d - 0.3) } for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI, c = ((i + 1) / 5) * Math.PI; quad([[-1.7, 13.8 + Math.sin(a) * 1.3, Math.cos(a) * 0.9], [1.7, 13.8 + Math.sin(a) * 1.3, Math.cos(a) * 0.9], [1.7, 13.8 + Math.sin(c) * 1.3, Math.cos(c) * 0.9], [-1.7, 13.8 + Math.sin(c) * 1.3, Math.cos(c) * 0.9]], WHITE, ACCENT) } for (const x of [-1.2, 0, 1.2]) cap(x, 0, 0.26, 15, ACCENT); for (const x of [-5.9, 5.9]) block(x, 0, 2, 2.4, 0.5, 2.6, PALE)
  // Bengaluru: the Vidhana Soudha.
  at(10); block(0, 0, 21, 6.4, 0, 0.6, STONE); block(0, -0.4, 19, 4, 0.6, 5.2, WHITE, GLASS); block(0, -0.4, 19.5, 4.4, 5.2, 5.6, PALE); block(0, 0.4, 7.4, 4.8, 0.6, 5.9); block(0, 0.4, 7.9, 5.3, 5.9, 6.4, WHITE, ACCENT); for (let i = 0; i < 6; i++) spun(-3 + i * 1.2, 3.1, [[0.3, 0.6], [0.26, 5.9]], WHITE, PLAIN, 8); block(0, 1.6, 7.2, 3.6, 0.6, 1.1, PALE); spun(0, 0.2, [[1.9, 6.4], [1.9, 7.9]], WHITE, PLAIN, 16); spun(0, 0.2, onion(2.15, 7.8, 3.9), WHITE, ACCENT, 16); for (const x of [-8.4, 8.4]) { block(x, -0.2, 2.6, 4.8, 0.6, 6.2, WHITE, GLASS); cap(x, -0.2, 1, 6.2) }
  // Nagpur: the dome of Deekshabhoomi.
  at(11); block(0, 0, 17, 9, 0, 0.5, STONE); spun(0, 0, [[6.4, 0.5], [6.4, 2.2]], PALE, PLAIN, 26); spun(0, 0, [[6.7, 2.2], [6.7, 2.7], [6.1, 2.7]], WHITE, ACCENT, 26); spun(0, 0, Array.from({ length: 9 }, (_, i): [number, number] => [6.1 * Math.cos((i / 8) * Math.PI * 0.5), 2.7 + 5.6 * Math.sin((i / 8) * Math.PI * 0.5)]), WHITE, PLAIN, 26); block(0, 0, 1.8, 1.8, 8, 9); for (const [q, h] of [[1.3, 9.2], [0.95, 9.9], [0.6, 10.6]]) spun(0, 0, [[q, h], [q, h + 0.25], [0, h + 0.4]], WHITE, ACCENT, 12); arch(0, 0.5, 1.6, 2.6, 6.45); for (const x of [-7.4, 7.4]) { block(x, 1.6, 1.7, 1.7, 0.5, 3, PALE); cap(x, 1.6, 0.85, 3, PLAIN) }

  // Trees, inside the country and away from the roads.
  const ball = (x: number, y: number, z: number, w: number, h: number, c: V) => { const N = 7, M = 5, pt = (i: number, j: number): V => { const t = (j / M) * Math.PI, a = (i / N) * Math.PI * 2; return [Math.sin(t) * Math.cos(a), Math.cos(t), -Math.sin(t) * Math.sin(a)] }; for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const q = [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)]; for (const n of [...(j ? [0, 2, 1] : []), ...(j < M - 1 ? [0, 3, 2] : [])]) { const v = q[n]; put([x + v[0] * w, y + v[1] * h, z + v[2] * w], v, times(c, 0.84 + 0.16 * (v[1] * 0.5 + 0.5))) } } }
  const range: [number, number][] = [[73.6, 35.2], [75.6, 34.7], [77.6, 33], [79.4, 31.4], [81.2, 30.3], [83, 29.3], [85, 28.5], [87, 28.1], [89, 28.2], [91.5, 28.3], [94, 29.1], [96, 29.5]]
  /** Too close to the foot of the mountains to build on. */
  const steep = (p: V) => { const lon = (Math.atan2(p[0], p[2]) * 180) / Math.PI, lat = (Math.asin(p[1]) * 180) / Math.PI, i = Math.max(0, range.findIndex((q) => q[0] > lon) - 1), [a, c] = [range[i], range[i + 1]]; return lat > a[1] + ((c[1] - a[1]) * (lon - a[0])) / (c[0] - a[0]) - 2.3 }
  const homes: V[] = [], roads = ROADS.flatMap((v) => v.line.filter((_, i) => i % 4 === 0)), clear = (p: V, near: number) => roads.every((q) => Math.abs(q[0] - p[0]) > near * S || gapOf(p, q) > near * S)
  const CRATE = [rgb('#c9b592'), rgb('#b9a27c')], ROOF = [rgb('#c4ccd0'), rgb('#b6bfc4'), rgb('#cfc6b8')], WALL = [rgb('#f3f1ec'), rgb('#e9e4da'), rgb('#e4e9eb'), rgb('#ece5d8'), rgb('#f6f6f4')], TILE = [rgb('#c8a88f'), rgb('#b99a86'), rgb('#a9b3b9'), rgb('#cdbba6')]
  // The streets around it: homes, shops, offices and other people's sheds, wherever there is dry land clear of the roads.
  for (let i = 0; i <= PICK; i++) {
    const c = CITIES[i].p, n = north(c), taken: [V, number][] = []
    for (let tries = 0, k = 0; tries < 3000 && k < 40; tries++) {
      const a = rnd() * Math.PI * 2, far = 30 + 38 * rnd() ** 0.8, p = walk(c, turn(n, c, a), S * far), kind = tries % 5, big = kind === 0 ? 7.5 : kind === 1 ? 5.5 : 4.4
      if (steep(p) || !ashore(p) || [0, 1, 2, 3].some((q) => !ashore(walk(p, turn(north(p), p, q * 1.571), S * big))) || !clear(p, big + 5.2) || taken.some(([q, w]) => gapOf(p, q) < (big + w) * 0.92 * S) || CITIES.some((q, m) => m !== i && gapOf(p, q.p) < 30 * S)) continue
      k++; taken.push([p, big]); homes.push(p); stand(p, STREET + i, r(-0.1, 0.1)); const wall = WALL[(rnd() * 5) | 0], roof = TILE[(rnd() * 4) | 0]
      if (kind === 0) { const w = r(10, 13); block(0, 0, w, 7, 0, 4.4, wall); gable(0, 0, w + 0.6, 7.6, 4.4, 1.7, ROOF[(rnd() * 3) | 0], wall); for (const x of [-w / 4, w / 4]) quad([[x - 1.6, 0, 3.53], [x + 1.6, 0, 3.53], [x + 1.6, 3.2, 3.53], [x - 1.6, 3.2, 3.53]], STONE) }
      else if (kind === 1) { const h = r(8, 14.5), w = r(4.6, 6); block(0, 0, w + 1.6, w + 1.4, 0, 1.6, PALE); block(0, 0, w, w, 1.6, h, wall, GLASS); block(0, 0, w + 0.3, w + 0.3, h, h + 0.4, WHITE); block(0.6, -0.5, 1.8, 1.6, h + 0.4, h + 1.6, STONE) }
      else if (kind === 2) for (const x of [-2.3, 2.3]) { const h = r(2.8, 4); block(x, 0, 3.7, 4.6, 0, h, wall, GLASS); gable(x, 0, 4.2, 5.2, h, 1.9, roof, wall) }
      else if (kind === 3) { const h = r(4.5, 7); block(0, 0, 6.6, 4.4, 0, h, wall, GLASS); block(0, 0, 6.9, 4.7, h, h + 0.35, WHITE); block(0, 2.7, 6.2, 1.2, 1.8, 2.05, roof); spun(1.8, -0.6, [[0.8, h + 0.35], [0.8, h + 1.7], [0, h + 1.9]], DARK, PLAIN, 10) }
      else { block(-1, 0, 4.6, 4, 0, 3, wall, GLASS); gable(-1, 0, 5.2, 4.6, 3, 1.7, roof, wall); ball(3, 2.4, 0.8, 1.2, 1.5, LEAF[0]); block(3, 0.8, 0.3, 0.3, 0, 1.1, DARK) }
    }
  }
  for (let i = 0, n = 0; i < 6000 && n < 120; i++) { const p = place(r(69, 92), r(8.5, 31)); if (!ashore(p) || !clear(p, 9) || homes.some((q) => gapOf(p, q) < 11 * S) || CITIES.some((c, k) => gapOf(p, c.p) < (k <= PICK ? 30 : 8) * S)) continue; stand(p, TREE); n++; const c = LEAF[(rnd() * 3) | 0], many = 2 + ((rnd() * 3) | 0); for (let k = 0; k < many; k++) { const s = r(0.8, 1.35); const tx = k ? r(-4, 4) : 0, tz = k ? r(-3.2, 3.2) : 0; ball(tx, 2.5 * s, tz, 1.4 * s, 1.75 * s, c); block(tx, tz, 0.34 * s, 0.34 * s, 0, 1.1 * s, DARK) } }
  // Where the truck unloads: a warehouse with three doors, facing the yard. It wears the colour of its stop.
  for (let i = 0; i <= PICK; i++) {
    stand(CITIES[i].p, DEPOT + i); block(0, 0.4, 23, 11.6, 0, 0.35, STONE); block(0, -0.4, 21, 9, 0.35, 7); block(0, -0.4, 21.3, 9.3, 6.2, 7, WHITE, ACCENT)
    if (i % 3 === 0) for (let k = 0; k < 4; k++) tooth(-10.5 + k * 5.25, -5.25 + k * 5.25, -4.9, 4.1, 7, 1.9, ROOF[0])
    else if (i % 3 === 1) { gable(0, -0.4, 21.8, 9.8, 7, 2.4, ROOF[1]); for (const x of [-6, 0, 6]) block(x, -0.4, 1.8, 1.8, 8.8, 10, PALE) }
    else { block(0, -0.4, 21.3, 9.3, 7, 7.5, PALE); block(0, -0.4, 20.3, 8.3, 7.5, 7.52, ROOF[0]); for (const x of [-7, -2.4]) { block(x, -1, 3, 3, 7.5, 9, PALE); spun(x, -1, [[1.1, 9], [1.1, 9.25], [0, 9.25]], DARK) } block(5.6, -1.2, 6.4, 3.6, 7.5, 9.6, WHITE, GLASS) }
    for (const x of [-6.6, 0, 6.6]) { quad([[x - 2.5, 0.35, 4.13], [x + 2.5, 0.35, 4.13], [x + 2.5, GATE, 4.13], [x - 2.5, GATE, 4.13]], DARK); if (x) quad([[x - 2.5, 0.35, 4.16], [x + 2.5, 0.35, 4.16], [x + 2.5, GATE, 4.16], [x - 2.5, GATE, 4.16]], STONE); else quad([[x - 2.5, 0.35, 4.16], [x + 2.5, 0.35, 4.16], [x + 2.5, GATE, 4.16], [x - 2.5, GATE, 4.16]], STONE, SHUTTER, 1, 9); block(x, 4.9, 5.8, 1.6, GATE + 0.1, GATE + 0.35, WHITE, ACCENT); for (const e of [-2.8, 2.8]) block(x + e, 4.5, 0.3, 0.8, 0.35, 1.5, DARK) }
    for (const [x, z, h] of [[-9.8, 5.2, 1.5], [-9.8, 5.2, 0], [-8.3, 5.4, 0], [9.6, 5.2, 0]]) { block(x, z, 1.35, 1.35, 0.35 + h, 1.7 + h, CRATE[h ? 0 : 1]) }
  }
  // A few ships off the coast, near the big ports.
  for (const [lon, lat, spin] of [[70.9, 17.6, 0.5], [71.6, 14.2, 1.3], [82.4, 14.4, 0.9], [85.6, 17.2, 0.6], [88.6, 18.9, 1.5], [77.6, 5.6, 0.1], [68.6, 20.1, 2.2]]) {
    stand(place(lon, lat), TREE, spin); block(0, 0, 11, 2.8, 0, 1.3, DARK, PLAIN, 12.4, 3.3); block(4.6, 0, 1.8, 2.6, 1.3, 4, WHITE, GLASS); for (let k = 0; k < 5; k++) block(-4.6 + k * 1.7, 0, 1.5, 2.5, 1.3, 2.4 + (k % 3) * 0.55, [CRATE[0], ROOF[1], TILE[1], WALL[2], TILE[0]][k])
  }
  // The Himalaya, from the Indus to the Brahmaputra.
  for (let i = 0; i < 118; i++) { const t = (i / 118) * (range.length - 1), k = Math.floor(t), f = t - k, a = range[k], c = range[k + 1], row = i % 3, h = r(6.5, 10) + (row === 1 ? 5 : 0), w = h * r(0.62, 0.78), N = 6, off = rnd() * 6.28; stand(place(a[0] + (c[0] - a[0]) * f + r(-0.3, 0.3), a[1] + (c[1] - a[1]) * f + (row - 1) * 0.85 + r(-0.25, 0.25)), PEAK)
    const ring = (q: number, y: number, R: number): V => { const g = off + (q / N) * Math.PI * 2, j = 1 + 0.16 * Math.sin(q * 2.4 + i); return [Math.sin(g) * R * j, y, Math.cos(g) * R * j] }; for (let q = 0; q < N; q++) { const m = q % N, o = (q + 1) % N; quad([ring(m, 0, w), ring(o, 0, w), ring(o, h * 0.62, w * 0.36), ring(m, h * 0.62, w * 0.36)], STONE); tri([ring(m, h * 0.62, w * 0.36), ring(o, h * 0.62, w * 0.36), [0, h, 0]], rgb('#ffffff')) } }
  return new Float32Array(out)
}
