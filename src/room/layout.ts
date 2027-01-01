import type { Wall } from './game'
import { dots, type Group, type Item } from './model'
/** Where every dot goes. Pure sums, no drawing. */
export type Box = number[] // eight corners, x then y
export type Layout = { at: Map<string, Float32Array>; gap: Map<string, number>; quiet: Set<string>; boxes: Map<string, Box>; labels: { id: string; x: number; text: string }[]; edge: number; hit(x: number, y: number): string | null }
export type Size = { w: number; h: number; cols: number; rows: number }
const rect = (x0: number, y0: number, x1: number, y1: number): Box => [x0, y0, x1, y0, x1, y0, x1, y0, x1, y1, x0, y1, x0, y1, x0, y1]
/** Eight corners whose rounded path is a circle. */
const round = (cx: number, cy: number, r: number): Box => Array.from({ length: 16 }, (_, i) => { const a = -2.7489 + (i >> 1) * 0.7854; return i % 2 ? cy + (r / 0.924) * Math.sin(a) : cx + (r / 0.924) * Math.cos(a) })
const inside = (b: Box, x: number, y: number) => { const xs = b.filter((_, i) => i % 2 === 0), ys = b.filter((_, i) => i % 2); return x >= Math.min(...xs) && x <= Math.max(...xs) && y >= Math.min(...ys) && y <= Math.max(...ys) }

/** One block of storage, filled column by column. What is leaving waits past the handle. */
function block(gs: Group[], picked: string[], s: Size): Layout {
  const p = s.w / s.cols, R = s.rows, at = new Map<string, Float32Array>(), gap = new Map<string, number>(), boxes = new Map<string, Box>(), spans: [number, number, string][] = []
  let q = 0
  const put = (i: Item) => { const n = dots(i), a = new Float32Array(n * 2); for (let k = 0; k < n; k++, q++) { a[k * 2] = (Math.floor(q / R) + 0.5) * p; a[k * 2 + 1] = ((q % R) + 0.5) * p } at.set(i.id, a); gap.set(i.id, p) }
  const span = (id: string, s0: number, e: number) => {
    if (e <= s0) return; spans.push([s0, e, id]); if (boxes.has(id)) return
    const c0 = Math.floor(s0 / R), r0 = s0 % R, c1 = Math.floor((e - 1) / R), r1 = ((e - 1) % R) + 1
    boxes.set(id, (c0 === c1 ? rect(c0, r0, c0 + 1, r1) : [c0, r0, c0 + 1, r0, c0 + 1, 0, c1 + 1, 0, c1 + 1, r1, c1, r1, c1, R, c0, R]).map((v) => v * p))
  }
  for (const g of gs) { const from = q; g.items.filter((i) => !picked.includes(i.id)).forEach(put); span(g.id, from, q) }
  const col = Math.ceil(q / R); q = (col + 1) * R
  const all = gs.flatMap((g) => g.items.map((i) => ({ i, g })))
  for (const id of [...picked].reverse()) { const f = all.find((v) => v.i.id === id); if (!f) continue; const from = q; put(f.i); span(f.g.id, from, q) }
  return { at, gap, boxes, quiet: new Set(), edge: (col + 0.5) * p, labels: [0, 128, 256, 384, 512].map((v) => ({ id: 'gb' + v, x: (v / 512) * s.w, text: v ? `${v}` : '0 GB' })),
    hit: (x, y) => { const k = Math.floor(x / p) * R + Math.min(R - 1, Math.floor(y / p)); return spans.find(([a, b]) => k >= a && k < b)?.[2] ?? null } }
}

/** A stack for each age, oldest on the right. */
function stacks(gs: Group[], s: Size): Layout {
  const p = s.w / s.cols, at = new Map<string, Float32Array>(), gap = new Map<string, number>(), boxes = new Map<string, Box>(), each = Math.floor(s.cols / gs.length), wide = each - 1, labels: Layout['labels'] = []
  gs.forEach((g, n) => {
    const total = g.items.reduce((a, i) => a + dots(i), 0), high = Math.max(1, Math.ceil(total / wide)), x0 = n * each * p + p / 2, py = Math.min(p, s.h / high); let q = 0
    for (const i of [...g.items].sort((a, b) => a.cat.localeCompare(b.cat))) { const c = dots(i), a = new Float32Array(c * 2); for (let k = 0; k < c; k++, q++) { a[k * 2] = x0 + ((q % wide) + 0.5) * p; a[k * 2 + 1] = s.h - (Math.floor(q / wide) + 0.5) * py } at.set(i.id, a); gap.set(i.id, py) }
    if (total) boxes.set(g.id, rect(x0, s.h - high * py, x0 + wide * p, s.h)); labels.push({ id: g.id, x: x0 + (wide * p) / 2, text: g.name })
  })
  return { at, gap, boxes, labels, quiet: new Set(), edge: 0, hit: (x, y) => [...boxes].find(([, b]) => inside(b, x, y))?.[0] ?? null }
}

/** Each thing is a disc as big as it really is. Everything else dims in the block behind. */
function discs(gs: Group[], rest: Group[], s: Size): Layout {
  const back = block(rest, [], s), p = s.w / s.cols, rows = s.w < 480 && gs.length > 4 ? 2 : 1, per = Math.ceil(gs.length / rows), at = new Map(back.at), gap = new Map(back.gap), boxes = new Map<string, Box>(), labels: Layout['labels'] = [], quiet = new Set(back.at.keys())
  const rad = (n: number) => 0.6 * Math.sqrt(n) + 0.35, row = (r: number) => gs.slice(r * per, (r + 1) * per), hr = s.h / rows
  let k = Math.min(p, 12); for (let r = 0; r < rows; r++) { const l = row(r).map((g) => rad(dots(g.items[0]))); if (l.length) k = Math.min(k, (s.w - 14 * l.length) / (2 * l.reduce((a, b) => a + b, 0)), (hr - 10) / (2 * Math.max(...l))) }
  for (let r = 0; r < rows; r++) {
    const l = row(r), used = l.reduce((a, g) => a + 2 * rad(dots(g.items[0])) * k, 0), space = Math.min(56, (s.w - used) / Math.max(1, l.length)); let x = (s.w - used - space * (l.length - 1)) / 2
    for (const g of l) { const i = g.items[0], n = dots(i), R = rad(n) * k, cx = x + R, cy = hr * (r + 0.5), a = new Float32Array(n * 2); for (let j = 0; j < n; j++) { const d = 0.56 * k * Math.sqrt(j + 0.5), t = j * 2.399963; a[j * 2] = cx + d * Math.cos(t); a[j * 2 + 1] = cy + d * Math.sin(t) } at.set(i.id, a); gap.set(i.id, k); quiet.delete(i.id); boxes.set(g.id, round(cx, cy, R + 3)); if (rows === 1) labels.push({ id: g.id, x: cx, text: gs.length > 4 ? `${i.gb} GB` : g.name }); x += 2 * R + space }
  }
  return { at, gap, boxes, labels, quiet, edge: 0, hit: (x, y) => [...boxes].find(([, b]) => inside(b, x, y))?.[0] ?? null }
}
export const place = (kind: 'block' | 'stacks' | 'discs', gs: Group[], rest: Group[], picked: string[], s: Size) => (kind === 'block' ? block(gs, picked, s) : kind === 'stacks' ? stacks(gs, s) : discs(gs, rest, s))
/** The game's wall, turned on its side when the tank is narrow so the bat sits at the bottom. */
export function stage(w: Wall, s: Size): Layout {
  const p = s.w / s.cols, tall = w.cols !== s.cols, at = new Map<string, Float32Array>(), gap = new Map<string, number>()
  for (const [id, a] of w.at) { const o = new Float32Array(a.length); for (let k = 0; k < a.length; k += 2) { const u = (a[k] + 0.5) * p, v = (a[k + 1] + 0.5) * p; o[k] = tall ? v : u; o[k + 1] = tall ? u : v } at.set(id, o); gap.set(id, p) }
  return { at, gap, boxes: new Map(), quiet: new Set(), labels: [], edge: 0, hit: () => null }
}
