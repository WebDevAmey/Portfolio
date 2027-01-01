import { OUTLINE } from './outline'
import { HIGHWAYS, TOWNS } from './roads'

/** The Earth, with real cities and the real highways between them. Radius 1, so distances are angles. */
export type V = [number, number, number]
export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
export const times = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k]
export const unit = (a: V): V => times(a, 1 / (Math.hypot(...a) || 1))
export const gapOf = (a: V, b: V) => Math.acos(Math.max(-1, Math.min(1, dot(a, b))))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const ease = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** The direction at a that leads to b, along the ground. */
export const toward = (a: V, b: V): V => unit(add(b, a, -dot(a, b)))
/** Walk from p in direction t. */
export const walk = (p: V, t: V, d: number): V => add(times(p, Math.cos(d)), t, Math.sin(d))
export const turn = (v: V, about: V, r: number): V => { const c = Math.cos(r), s = Math.sin(r), x = cross(about, v), d = dot(about, v) * (1 - c); return [v[0] * c + x[0] * s + about[0] * d, v[1] * c + x[1] * s + about[1] * d, v[2] * c + x[2] * s + about[2] * d] }
/** How far one ground direction has to turn to reach another. */
export const angle = (from: V, to: V, up: V) => { const a = unit(add(from, up, -dot(from, up))), b = unit(add(to, up, -dot(to, up))); return Math.atan2(dot(up, cross(a, b)), dot(a, b)) }
/** Rotate one ground direction into another around "up", by t. Given the turn it set out to make, it keeps to that side even when the two point almost opposite ways. */
export const swing = (from: V, to: V, up: V, t: number, meant = 0): V => { const r = angle(from, to, up); return turn(unit(add(from, up, -dot(from, up))), up, (r - Math.PI * 2 * Math.round((r - meant) / (Math.PI * 2))) * t) }

const D = Math.PI / 180
/** A place on Earth. y runs through the poles, and longitude 0 faces +z. */
export const place = (lon: number, lat: number): V => [Math.cos(lat * D) * Math.sin(lon * D), Math.sin(lat * D), Math.cos(lat * D) * Math.cos(lon * D)]
/** The direction along the ground that leads north. */
export const north = (p: V): V => unit(add([0, 1, 0], p, -p[1]))
/** One square of the load, as an angle on the Earth. At this size the truck is 160 km long. */
export const S = 0.0012

export type City = { name: string; lon: number; lat: number; p: V }
/** 0 is the yard, 1 to 11 can be picked, the rest are only passed through. */
export const CITIES: City[] = TOWNS.map(([name, lon, lat]) => ({ name, lon, lat, p: place(lon, lat) }))
export const YARD = 0, PICK = 11
/** Is this on the mainland of India? */
export function ashore(p: V) {
  const x = Math.atan2(p[0], p[2]) / D, y = Math.asin(p[1]) / D, n = OUTLINE.length; let is = false
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) { const [a, b, c, d] = [OUTLINE[i], OUTLINE[i + 1], OUTLINE[j], OUTLINE[j + 1]]; if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) is = !is } return is
}

/** Points an even distance apart. */
function even(line: V[], step: number): V[] {
  const sum = [0]; for (let i = 1; i < line.length; i++) sum.push(sum[i - 1] + gapOf(line[i - 1], line[i]))
  const n = Math.max(2, Math.round(sum.at(-1)! / step)), out: V[] = []; let k = 0
  for (let i = 0; i <= n; i++) { const d = (sum.at(-1)! * i) / n; while (k < sum.length - 2 && sum[k + 1] < d) k++; const t = (d - sum[k]) / (sum[k + 1] - sum[k] || 1); out.push(unit(add(times(line[k], 1 - t), line[k + 1], t))) }
  return out
}
const STEP = 0.0015
/** Sharp corners eased into bends a long truck can take. The two ends stay exactly where they are. */
function smooth(line: V[], wide = 9): V[] {
  let p = even(line, STEP)
  for (let r = 0; r < 2; r++) p = p.map((_, i) => { const w = Math.min(wide, i, p.length - 1 - i); let c: V = [0, 0, 0]; for (let k = -w; k <= w; k++) c = add(c, p[i + k], 1 + Math.cos((Math.PI * k) / (w + 1))); return unit(c) })
  return even(p, STEP)
}
export const ROADS = HIGHWAYS.map(([a, b, km, xs]) => { const raw = Array.from({ length: xs.length / 2 }, (_, i) => place(xs[i * 2], xs[i * 2 + 1])); raw[0] = CITIES[a].p; raw[raw.length - 1] = CITIES[b].p; return { a, b, km, raw, line: smooth(raw) } })

/** The way from one city to another: the shortest there is on these roads. */
export type Way = { a: number; b: number; km: number; len: number; via: number[]; line: V[] }
const known = new Map<string, Way>()
export function way(a: number, b: number): Way {
  const key = `${a}-${b}`, have = known.get(key); if (have) return have
  const far = CITIES.map(() => Infinity), from = CITIES.map(() => -1), left = new Set(CITIES.keys()); far[a] = 0
  while (left.size) { let u = -1; for (const v of left) if (u < 0 || far[v] < far[u]) u = v; if (u === b || far[u] === Infinity) break; left.delete(u); ROADS.forEach((r, i) => { const v = r.a === u ? r.b : r.b === u ? r.a : -1; if (v >= 0 && far[u] + r.km < far[v]) { far[v] = far[u] + r.km; from[v] = i } }) }
  const via = [b]; let line: V[] = [CITIES[b].p]; for (let v = b; v !== a;) { const r = ROADS[from[v]], back = r.a === v; line = [...(back ? [...r.raw].reverse() : r.raw), ...line.slice(1)]; v = back ? r.b : r.a; via.unshift(v) }
  line = smooth(line); const out = { a, b, km: far[b], len: (line.length - 1) * gapOf(line[0], line[1]), via, line }; known.set(key, out); return out
}
/** Where you are after going distance d along a way, and which way the road runs there. */
export function along(w: Way, d: number): { p: V; dir: V } {
  const at = (x: number): V => { const n = w.line.length - 1, k = Math.max(0, Math.min(n - 1e-6, (x / w.len) * n)), i = Math.floor(k); return unit(add(times(w.line[i], 1 - k + i), w.line[i + 1], k - i)) }
  const p = at(d), h = 0.006, a = at(d - h), b = at(d + h); return { p, dir: unit(add(add(b, a, -1), p, -dot(add(b, a, -1), p))) }
}

/** The cities a way runs through, and what part of the way is behind you there. */
export const through = (w: Way) => w.via.slice(1, -1).map((city) => { let best = 0, low = 9; w.line.forEach((q, i) => { const d = gapOf(q, CITIES[city].p); if (d < low) { low = d; best = i } }); return { city, part: best / (w.line.length - 1) } })

/** Which city each order goes to, in the order of STOPS. */
export type Towns = number[]
/** Delhi, Kolkata, Chennai, Bengaluru: with Mumbai, the corners of the Golden Quadrilateral. */
export const CORNERS: Towns = [1, 6, 9, 10]
/** What a truck covers in a working day. */
export const A_DAY = 450
export function journey(towns: Towns, route: number[]) {
  let a = YARD, km = 0; const legs: Way[] = [], stops = route.map((c) => { const w = way(a, towns[c]); legs.push(w); km += w.km; a = towns[c]; return { km, day: Math.floor(km / A_DAY) + 1 } }); legs.push(way(a, YARD)); km += legs.at(-1)!.km
  return { legs, stops, km, days: Math.floor(km / A_DAY) + 1 }
}
/** The shortest way round. A round is as long backwards as forwards, so it keeps to the direction it had if it can. */
export function shortest(towns: Towns, was: number[] = [0, 1, 2, 3]): number[] {
  let best = was, low = journey(towns, was).km; const go = (so: number[], rest: number[]): void => { if (!rest.length) { const d = journey(towns, so).km; if (d < low - 1) { low = d; best = so } } rest.forEach((c) => go([...so, c], rest.filter((q) => q !== c))) }
  go([], [0, 1, 2, 3]); return best
}
