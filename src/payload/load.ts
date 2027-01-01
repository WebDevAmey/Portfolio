/** The truck's load space seen from the side: 15 x 6 squares of 40 cm. x counts back from the cab, y up from the floor. */
export const COLS = 15, ROWS = 6, CELL = 0.4
/** Metres from the front axle to the headboard, and between the axles. */
export const HEAD = 1.02, BASE = 4.6
export type Box = { id: string; stop: number; name: string; w: number; h: number; kg: number; dock: Spot }
export type Spot = { x: number; y: number }
export type Load = Record<string, Spot>

/** Four orders. `who` is how you would say it, `wide` is how much room its pile takes on the dock. */
export const STOPS = [
  { name: 'Café', who: 'the café', wide: 4 },
  { name: 'Hardware shop', who: 'the hardware shop', wide: 5 },
  { name: 'School', who: 'the school', wide: 5 },
  { name: 'Tile shop', who: 'the tile shop', wide: 5 },
]
/** Which order is dropped off first, second and so on. */
export type Route = number[]
export const USUAL: Route = [0, 1, 2, 3]
const b = (id: string, stop: number, name: string, w: number, h: number, kg: number, x: number, y: number): Box => ({ id, stop, name, w, h, kg, dock: { x, y } })
export const BOXES: Box[] = [
  b('beans', 0, 'Coffee', 2, 2, 240, 0, 0), b('machine', 0, 'Fridge', 2, 2, 110, 2, 0), b('milk', 0, 'Oat milk', 3, 1, 260, 0, 2), b('cups', 0, 'Cups', 2, 1, 40, 0, 3),
  b('timber', 1, 'Timber', 5, 1, 380, 0, 0), b('cement', 1, 'Cement', 3, 1, 760, 0, 1), b('tools', 1, 'Tool chest', 2, 2, 190, 3, 1), b('paint', 1, 'Paint', 3, 1, 420, 0, 2),
  b('desks', 2, 'Desks', 3, 2, 300, 0, 0), b('chairs', 2, 'Chairs', 2, 3, 120, 3, 0), b('books', 2, 'Textbooks', 3, 1, 460, 0, 2),
  b('tiles', 3, 'Floor tiles', 3, 1, 980, 0, 0), b('grout', 3, 'Grout', 2, 1, 480, 3, 0), b('bath', 3, 'Bathtub', 4, 2, 150, 0, 1), b('basin', 3, 'Basins', 2, 1, 70, 0, 3),
]
const BY = new Map(BOXES.map((v) => [v.id, v]))
export const by = (id: string) => BY.get(id)!

const across = (a: Spot & { w: number }, c: Spot & { w: number }) => a.x < c.x + c.w && c.x < a.x + a.w
const all = (load: Load) => Object.entries(load).map(([id, s]) => ({ ...by(id), ...s }))

/** Where a box comes to rest if it is let go above column x. Null when it hits the roof or would tip off what is under it. */
export function rest(load: Load, box: Box, x: number): Spot | null {
  if (x < 0 || x + box.w > COLS) return null
  const under = all(load).filter((v) => v.id !== box.id && across(v, { x, y: 0, w: box.w })), y = Math.max(0, ...under.map((v) => v.y + v.h))
  if (y + box.h > ROWS) return null
  if (y) {
    const held = Array.from({ length: box.w }, (_, i) => under.some((v) => v.y + v.h === y && v.x <= x + i && v.x + v.w > x + i)), first = held.indexOf(true), last = held.lastIndexOf(true)
    if (first > (box.w - 1) / 2 || last < (box.w - 1) / 2) return null
  }
  return { x, y }
}
/** The nearest place it can rest to where it is being held. */
export function near(load: Load, box: Box, x: number): Spot | null {
  let best: Spot | null = null
  for (let i = 0; i <= COLS - box.w; i++) { const s = rest(load, box, i); if (s && (!best || Math.abs(i - x) < Math.abs(best.x - x))) best = s }
  return best
}
/** After a box is taken out, whatever stood on it comes down. */
export function settle(load: Load): Load {
  const out: Load = {}
  for (const v of all(load).sort((p, q) => p.y - q.y)) out[v.id] = { x: v.x, y: Math.max(0, ...all(out).filter((q) => across(v, q)).map((q) => q.y + q.h)) }
  return out
}
export const without = (load: Load, id: string) => { const { [id]: _, ...left } = load; return settle(left) }

export const AXLES = { front: { empty: 2900, max: 4400 }, rear: { empty: 2300, max: 7200 } }
export function weigh(load: Load) {
  let front = AXLES.front.empty, rear = AXLES.rear.empty
  for (const v of all(load)) { const back = (HEAD + (v.x + v.w / 2) * CELL) / BASE; rear += v.kg * back; front += v.kg * (1 - back) }
  return { front, rear }
}

/** Boxes for later drops that have to come off first so the boxes for this stop can get out of the back. */
export function blocking(load: Load, n: number, route: Route = USUAL): string[] { return stuck(all(load), n, route) }
function stuck(boxes: ReturnType<typeof all>, n: number, route: Route): string[] {
  const stop = route[n], here = boxes.filter((v) => route.indexOf(v.stop) >= n), out = new Set(here.filter((v) => v.stop === stop).map((v) => v.id))
  for (let grew = true; grew;) {
    grew = false
    for (const v of here) if (!out.has(v.id) && here.some((a) => out.has(a.id) && ((v.x >= a.x + a.w && v.y < a.y + a.h && a.y < v.y + v.h) || (across(v, a) && v.y >= a.y + a.h)))) { out.add(v.id); grew = true }
  }
  return here.filter((v) => v.stop !== stop && out.has(v.id)).map((v) => v.id)
}
/** What has to be lifted out and put back at each stop, because it was loaded in front of something that comes off sooner. */
export function round(load: Load, route: Route = USUAL) {
  let left = load; const stops = route.map((c, n) => { const moved = blocking(left, n, route); left = settle(Object.fromEntries(Object.entries(left).filter(([id]) => by(id).stop !== c))); return { stop: c, moved } })
  return { stops, shifts: stops.reduce((n, s) => n + s.moved.length, 0) }
}
export const tonnes = (kg: number) => (Math.round(kg / 100) / 10).toFixed(1)

export function trouble(load: Load) {
  const w = weigh(load), over = { front: w.front - AXLES.front.max, rear: w.rear - AXLES.rear.max }
  return { over, light: w.front < 0.25 * (w.front + w.rear), left: BOXES.filter((v) => !load[v.id]).length }
}
const cost = (load: Load, route: Route) => { const t = trouble(load); return round(load, route).shifts * 400 + Math.max(0, t.over.front) + Math.max(0, t.over.rear) + (t.light ? 900 : 0) }

/** A good place for one box, given what is already in. */
export function suggest(load: Load, box: Box, route: Route = USUAL): Spot | null {
  let best: Spot | null = null, low = Infinity
  for (let x = 0; x <= COLS - box.w; x++) { const s = rest(load, box, x); if (!s) continue; const c = cost({ ...load, [box.id]: s }, route) + s.x * 6 + s.y * 5; if (c < low) { low = c; best = s } }
  return best
}
/** Empty squares with something over them or on both sides. A tidy load has few. */
function holes(load: Load) {
  const top = Array<number>(COLS).fill(0), full = Array<number>(COLS).fill(0)
  for (const v of all(load)) for (let i = v.x; i < v.x + v.w; i++) { top[i] = Math.max(top[i], v.y + v.h); full[i] += v.h }
  return top.reduce((n, t, i) => n + t - full[i], 0) + top.slice(1).reduce((n, t, i) => n + Math.abs(t - top[i]) * 0.5, 0) + top.slice(0, top.findLastIndex((t) => t > 0) + 1).filter((t) => !t).length * 4
}
/** The order to carry them in: from the cab back, and never a box before the one it stands on. */
export function sequence(load: Load) {
  const wait = all(load), out: Box[] = []
  while (wait.length) { const free = wait.filter((v) => !wait.some((q) => q !== v && across(v, q) && q.y < v.y)).sort((p, q) => p.x - q.x || p.y - q.y)[0]; out.push(free); wait.splice(wait.indexOf(free as (typeof wait)[number]), 1) }
  return out
}
/** Load the whole truck: last drop first, heavy before light, and keep trying small shuffles until it is legal and in order. */
export function plan(tries = 500, route: Route = USUAL): Step[] { const g = planning(tries, route); for (;;) { const n = g.next(); if (n.done) return n.value } }
export type Step = { id: string; spot: Spot }
/** The same, one try at a time, so a screen can think between frames. */
export function* planning(tries: number, route: Route): Generator<void, Step[]> {
  let best: Step[] = [], low = Infinity, seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let n = 0; n < tries; n++) {
    if (n) yield
    const back = n % 4 * 0.5, wild = Math.min(1, n / 60), order = BOXES.map((v) => ({ v, k: route.indexOf(v.stop) * -1e4 - v.kg * (1 - 0.8 * wild * rnd()) - v.w * v.h * 60 * rnd() * wild })).sort((p, q) => p.k - q.k).map((o) => o.v)
    let load: Load = {}; const steps: Step[] = []
    for (const box of order) {
      let at: Spot | null = null, c0 = Infinity; const inside = all(load)
      for (let x = 0; x <= COLS - box.w; x++) { const s = rest(load, box, x); if (!s) continue; const next = [...inside, { ...box, ...s }], c = route.reduce((q, _, i) => q + stuck(next, i, route).length, 0) * 100 + Math.abs(s.x - back) + s.y * 0.7 + rnd() * 3 * wild; if (c < c0) { c0 = c; at = s } }
      if (!at) break; load = { ...load, [box.id]: at }; steps.push({ id: box.id, spot: at })
    }
    const t = trouble(load), c = cost(load, route) + (Math.max(0, t.over.front) + Math.max(0, t.over.rear)) * 30 + holes(load) * 14 + (BOXES.length - steps.length) * 1e4; if (c < low) { low = c; best = steps }
  }
  return best
}
