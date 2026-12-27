import { CELL, COLS, H, ROWS, W, type Block } from './share'
/** Pictures made once and then only moved. K is their sharpness, B the room around a piece for its shadow. */
export const K = 3, B = 34, DEEP = 9
export type Bite = { x: number; y: number; r: number; a: number }
export const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return [c, c.getContext('2d')!] as const }
const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
const noise = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b }
const sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t)

function relief(w: number, h: number, k: number, height: (x: number, y: number) => number, paint: (nx: number, ny: number, nz: number, x: number, y: number, z: number) => number[]) {
  const cw = Math.round(w * k), ch = Math.round(h * k), [c, ctx] = canvas(cw, ch), im = ctx.createImageData(cw, ch), z = new Float32Array((cw + 1) * (ch + 1))
  for (let j = 0; j <= ch; j++) for (let i = 0; i <= cw; i++) z[j * (cw + 1) + i] = height(i / k, j / k)
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
    const o = j * (cw + 1) + i, dx = (z[o + 1] - z[o]) * k, dy = (z[o + cw + 1] - z[o]) * k, l = 1 / Math.hypot(dx, dy, 1), p = paint(-dx * l, -dy * l, l, i / k, j / k, z[o]), q = (j * cw + i) * 4
    im.data[q] = p[0]; im.data[q + 1] = p[1]; im.data[q + 2] = p[2]; im.data[q + 3] = 255
  }
  ctx.putImageData(im, 0, 0); return c
}
/** Dark chocolate: pillowed squares, each stamped with a cocoa pod. */
export const chocolate = () => relief(W, H, 2.5, (x, y) => {
  const u = (x % CELL) - CELL / 2, v = (y % CELL) - CELL / 2, e = Math.min(CELL / 2 - Math.abs(u), CELL / 2 - Math.abs(v)), q = Math.hypot(Math.max(0, Math.abs(u) - 26), Math.max(0, Math.abs(v) - 26)); let z = 9 * sm(1, 13, Math.min(e, 14 - q + 2)) + 1.1 * (1 - (u * u + v * v) / 3200)
  const f = Math.max(Math.abs(u), Math.abs(v)); z -= 0.9 * sm(1.6, 0, Math.abs(f - 23.5)) * sm(24, 20, Math.min(Math.abs(u), Math.abs(v)) * 0.6 + 6)
  const a = 0.72, s = u * Math.cos(a) + v * Math.sin(a), t = -u * Math.sin(a) + v * Math.cos(a), r = Math.hypot(s / 17, t / 9.4); z += 2.6 * Math.sqrt(Math.max(0, 1 - r * r)) - (r < 1 ? 0.75 * sm(1.5, 0, Math.abs(Math.abs(t) - 3.1 * Math.sqrt(Math.max(0, 1 - (s / 17) ** 2)))) : 0)
  return z + noise(x * 0.09, y * 0.09) * 0.7 + noise(x * 0.9, y * 0.9) * 0.05
}, (nx, ny, nz, x, y, z) => {
  const d = Math.max(0, nx * -0.42 + ny * -0.6 + nz * 0.68), hz = nx * -0.23 + ny * -0.33 + nz * 0.915, sp = Math.pow(Math.max(0, hz), 38), g = noise(x * 1.7, y * 1.7) - 0.5
  let c = mix([22, 8, 4], [104, 54, 33], sm(0.05, 1.02, d)); c = mix(c, [214, 158, 122], sp * 0.5); const o = 0.45 + 0.55 * sm(0, 7, z); return c.map((v) => v * o + g * 5)
})
/** Flat facets that meet in sharp folds. */
const crease = (x: number, y: number, size: number, a: number) => { const p = (x * Math.cos(a) + y * Math.sin(a)) / size, q = (y * Math.cos(a) - x * Math.sin(a)) / size + p * 0.5, i = Math.floor(p), j = Math.floor(q), u = p - i, v = q - j, b = hash(i + 1, j), c = hash(i, j + 1); return u + v < 1 ? hash(i, j) * (1 - u - v) + b * u + c * v : hash(i + 1, j + 1) * (u + v - 1) + b * (1 - v) + c * (1 - u) }
/** Crumpled gold foil. `back` is the silver side. */
export const foil = (w: number, h: number, back: boolean) => { const o = back ? 40 : 0; return relief(w, h, 1.6, (x, y) => { const q = x + (noise(x * 0.012 + o, y * 0.012) - 0.5) * 60, r = y + (noise(x * 0.012, y * 0.012 + 9 + o) - 0.5) * 60; return crease(q, r, 74, 0.5 + o) * 21 + crease(q, r, 33, 1.9 + o) * 9 + crease(q, r, 14, 2.7 + o) * 2.6 }, (nx, ny, nz) => {
  const s = Math.max(0, nx * -0.5 + ny * -0.55 + nz * 0.67), b = 0.5 + 0.5 * Math.sin(nx * 7 + ny * 5), hi = Math.pow(s, 9); const [lo, md, up] = back ? [[104, 104, 110], [196, 196, 202], [250, 250, 252]] : [[104, 62, 18], [208, 154, 72], [255, 238, 190]]
  return mix(mix(lo, md, sm(0.15, 0.95, s * 0.75 + b * 0.25)), up, hi * 0.85) }) }

const jag = (g: number, t: number) => (noise(g * 9.7, t * 0.085) - 0.5) * 9 + (noise(g * 3.1 + 50, t * 0.4) - 0.5) * 3
/** The outline of a block. Broken sides are ragged and always match the side they broke from. */
export function outline(b: Block): [number, number][] {
  const x0 = b.c0 * CELL, x1 = b.c1 * CELL, y0 = b.r0 * CELL, y1 = b.r1 * CELL, L = b.c0 > 0, R = b.c1 < COLS, T = b.r0 > 0, D = b.r1 < ROWS, p: [number, number][] = [], q = 9, S = 3
  const vx = (c: number, y: number) => c * CELL + jag(c + 20, y), hy = (r: number, x: number) => r * CELL + jag(r + 40, x), arc = (cx: number, cy: number, a: number) => { for (let i = 0; i <= 6; i++) p.push([cx + Math.cos(a + (i * Math.PI) / 12) * q, cy + Math.sin(a + (i * Math.PI) / 12) * q]) }
  const top = (x: number) => (T ? hy(b.r0, x) : y0), low = (x: number) => (D ? hy(b.r1, x) : y1), lef = (y: number) => (L ? vx(b.c0, y) : x0), rig = (y: number) => (R ? vx(b.c1, y) : x1)
  if (!L && !T) arc(x0 + q, y0 + q, Math.PI); for (let x = x0 + (L || T ? 2 : q); x < x1 - (R || T ? 2 : q); x += S) p.push([x, top(x)])
  if (!R && !T) arc(x1 - q, y0 + q, -Math.PI / 2); for (let y = y0 + (R || T ? 2 : q); y < y1 - (R || D ? 2 : q); y += S) p.push([rig(y), y])
  if (!R && !D) arc(x1 - q, y1 - q, 0); for (let x = x1 - (R || D ? 2 : q); x > x0 + (L || D ? 2 : q); x -= S) p.push([x, low(x)])
  if (!L && !D) arc(x0 + q, y1 - q, Math.PI / 2); for (let y = y1 - (L || D ? 2 : q); y > y0 + (L || T ? 2 : q); y -= S) p.push([lef(y), y])
  return p
}
const teeth = (c: CanvasRenderingContext2D, b: Bite, grow: number) => { c.beginPath(); c.arc(b.x, b.y, b.r * 0.86 + grow, 0, 7); for (let i = 0; i < 11; i++) { const a = b.a + (i * 6.283) / 11, x = b.x + Math.cos(a) * b.r * 0.8, y = b.y + Math.sin(a) * b.r * 0.8; c.moveTo(x + b.r * 0.25, y); c.arc(x, y, b.r * 0.25 + grow, 0, 7) } c.fill() }
/** One piece, with its thickness, its broken edges, its bites and its shadow. */
export function sprite(bar: HTMLCanvasElement, b: Block, bites: Bite[]) {
  const w = (b.c1 - b.c0) * CELL + B * 2, h = (b.r1 - b.r0) * CELL + B * 2, ox = B - b.c0 * CELL, oy = B - b.r0 * CELL, layer = () => { const r = canvas(w * K, h * K); r[1].setTransform(K, 0, 0, K, ox * K, oy * K); return r }
  const [top, t] = layer(), pts = outline(b), path = () => { t.beginPath(); pts.forEach(([x, y]) => t.lineTo(x, y)); t.closePath() }
  t.save(); path(); t.clip(); t.drawImage(bar, 0, 0, W, H); t.restore(); t.globalCompositeOperation = 'source-atop'
  t.lineJoin = 'round'; for (const [lw, c] of [[7, 'rgb(92 50 32/.55)'], [3.4, 'rgb(134 82 56/.8)']] as const) { t.strokeStyle = c; t.lineWidth = lw; t.beginPath(); let pen = false; pts.forEach(([x, y]) => { const rim = (x > 4 && x < W - 4) && (y > 4 && y < H - 4); if (rim) { if (pen) t.lineTo(x, y); else t.moveTo(x, y) } pen = rim }); t.stroke() }
  for (const [g, c] of [[5, 'rgb(92 50 32/.75)'], [2.2, '#8d5a3d']] as const) for (const q of bites) { t.fillStyle = c; teeth(t, q, g) }
  t.globalCompositeOperation = 'destination-out'; t.fillStyle = '#000'; for (const q of bites) teeth(t, q, 0)
  const [side, s] = canvas(w * K, h * K); s.drawImage(top, 0, 0); s.globalCompositeOperation = 'source-in'; const g = s.createLinearGradient(0, 0, w * K, 0); g.addColorStop(0, '#2c130a'); g.addColorStop(0.4, '#3d1c10'); g.addColorStop(1, '#1b0a05'); s.fillStyle = g; s.fillRect(0, 0, w * K, h * K)
  const [out, o] = canvas(w * K, h * K); o.shadowColor = 'rgb(40 16 6/.42)'; o.shadowBlur = 15 * K; o.shadowOffsetY = 15 * K; o.drawImage(side, 0, 0); o.shadowColor = 'transparent'
  for (let i = DEEP; i > 0; i--) o.drawImage(side, 0, i * K); o.drawImage(top, 0, 0); return out
}
/** The paper band round the foil, printed with the bill. */
export function band(ctx: CanvasRenderingContext2D, w: number, h: number, place: string, date: string, total: string) {
  const x0 = w * 0.23, x1 = w * 0.77, m = w / 2, g = ctx.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, '#4a0d1c'); g.addColorStop(0.3, '#6d1529'); g.addColorStop(1, '#430a18'); ctx.save(); ctx.shadowColor = 'rgb(30 8 0/.5)'; ctx.shadowBlur = 14; ctx.fillStyle = g; ctx.fillRect(x0, 0, x1 - x0, h); ctx.restore()
  ctx.strokeStyle = '#d9b066'; ctx.lineWidth = 1; for (const o of [7, 10]) ctx.strokeRect(x0 + o, -4, x1 - x0 - o * 2, h + 8)
  ctx.textAlign = 'center'; ctx.fillStyle = '#ecd4a0'; ctx.font = "400 31px ui-serif,'Iowan Old Style',Georgia,serif"; ctx.fillText(place, m, h * 0.36); ctx.font = "500 13px 'Mona Sans Variable',sans-serif"; ctx.fillText(date, m, h * 0.36 + 27)
  ctx.fillRect(m - 14, h * 0.55, 28, 1); ctx.font = "550 27px 'Mona Sans Variable',sans-serif"; ctx.fillText(total, m, h * 0.72)
}
