import '@fontsource-variable/mona-sans'
import './dew.css'
import { Painter, type Sheet } from './gl'
import { clamp, font, ramp, Spring, type Widget } from './kit'
import { all } from './widgets'

const root = document.getElementById('root')!, canvas = document.createElement('canvas'), board = document.createElement('div'); canvas.setAttribute('aria-hidden', 'true'); board.className = 'board'; root.append(canvas, board)
const calm = matchMedia('(prefers-reduced-motion: reduce)'), widgets = all(), begin = new Spring(0, 9, 1); begin.to = 1
type Cell = { x: number; y: number; ink: HTMLCanvasElement; fresh: boolean }
const cells = new Map<Widget, Cell>(widgets.map((w) => [w, { x: 0, y: 0, ink: document.createElement('canvas'), fresh: true }]))
for (const w of widgets) { w.el.setAttribute('aria-label', w.label); board.append(w.el); w.mount(); w.changed() }
let painter: Painter | null = null, raf = 0, last = 0, time = 0, k = 1, dpr = 1, res = 2, ox = 0, oy = 0, late = 0, sharp = 2, drawn = 0, seen = performance.now(), flow = 1, held = false, blind = false
const wake = () => { if (!raf && !held) { last = performance.now(); raf = requestAnimationFrame(frame) } }
for (const w of widgets) { w.wake = wake; w.point = (e, me) => { const r = board.getBoundingClientRect(), c = cells.get(me)!; return [(e.clientX - r.left) / k - c.x, (e.clientY - r.top) / k - c.y] } }

/** The lamp hangs over the pointer, a little behind it. */
const lx = new Spring(0, 90, 1), ly = new Spring(0, 90, 1), lit = new Spring(0, 40, 1)
addEventListener('pointermove', (e) => { if (e.pointerType === 'touch' || calm.matches) return; const r = root.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; if (lit.x < 0.02) { lx.set(x); ly.set(y) } lx.to = x; ly.to = y; lit.to = 1; for (const w of widgets) { const c = cells.get(w)!; w.look(clamp((x - ox - (c.x + w.w / 2) * k) / 420, -1, 1), clamp((y - oy - (c.y + w.h / 2) * k) / 320, -1, 1)) } }, { passive: true })
document.documentElement.addEventListener('pointerleave', () => { lit.to = 0; for (const w of widgets) w.look(0, 0); wake() })

/** Fills the grid in order, like a home screen: six across, four on a small screen, two on a phone. */
function layout() {
  const vw = document.documentElement.clientWidth, narrow = vw < 760, cols = narrow ? 2 : vw < 1120 ? 4 : 6, taken = new Set<string>(); let rows = 0
  for (const w of widgets) find: for (let y = 0; ; y++) for (let x = 0; x + w.cols <= cols; x++) {
    const spots = Array.from({ length: w.cols * w.rows }, (_, i) => `${x + (i % w.cols)},${y + Math.floor(i / w.cols)}`); if (spots.some((s) => taken.has(s))) continue
    spots.forEach((s) => taken.add(s)); rows = Math.max(rows, y + w.rows); Object.assign(cells.get(w)!, { x: x * 240, y: y * 240 }); break find
  }
  const W = cols * 240 - 20, H = rows * 240 - 20; k = narrow ? Math.min(1, (vw - 32) / W) : clamp(Math.min((vw - 96) / W, (innerHeight - 88) / H), Math.min(0.74, (vw - 48) / W), 1.35)
  board.style.cssText = `width:${W * k}px;height:${H * k}px`
  for (const w of widgets) { const c = cells.get(w)!; w.el.style.cssText = `left:${c.x * k}px;top:${c.y * k}px;width:${w.w}px;height:${w.h}px;transform:scale(${k})` }
  const a = root.getBoundingClientRect(), b = board.getBoundingClientRect(); dpr = Math.min(sharp, devicePixelRatio || 1); ox = b.left - a.left; oy = b.top - a.top; res = Math.min(2.4, k * dpr)
  painter?.size(Math.round(root.clientWidth * dpr), Math.round(root.clientHeight * dpr), dpr)
  for (const [w, c] of cells) { c.ink.width = Math.round(w.w * res); c.ink.height = Math.round(w.h * res) * 2; c.fresh = true } wake()
}
function draw(w: Widget, c: Cell) {
  const g = c.ink.getContext('2d')!; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.ink.width, c.ink.height)
  for (const top of [0, 1]) { g.save(); g.setTransform(res, 0, 0, res, 0, (top * c.ink.height) / 2); g.beginPath(); g.rect(0, 0, w.w, w.h); g.clip(); if (top) w.over(g); else w.paint(g); g.restore() }
  painter!.ink(w.id, c.ink); c.fresh = false
}
function frame(now: number) {
  raf = 0; const dt = clamp((now - last) / 1000, 0, 0.05); last = now; begin.step(dt)
  // The light behind the glass drifts while someone is here, then comes gently to rest.
  flow += ((calm.matches ? 0 : now - seen < 4000 || widgets.some((w) => w.lively) ? 1 : 0) - flow) * (1 - Math.exp(-dt * 1.6)); if (flow < 0.004) flow = 0; time += dt * flow
  for (const s of [lx, ly, lit]) s.step(dt)
  let on = begin.awake || lx.awake || ly.awake || lit.awake; for (const w of widgets) { const c = cells.get(w)!; if (w.step(dt)) { c.fresh = true; on = true } if (calm.matches) w.settle(); on ||= w.ripple.t < 2 && !calm.matches }
  // With nothing going on but the slow drift behind the glass, sixty pictures a second are plenty.
  const drift = !on; if (drift && !held && now - drawn < 14 && ![...cells.values()].some((c) => c.fresh)) { raf ||= flow ? requestAnimationFrame(frame) : 0; return }
  if (painter && !blind && (held || !painter.busy)) {
    drawn = now; late = Math.max(0, late - 0.2)
    for (const [w, c] of cells) if (c.fresh) draw(w, c)
    // At the start the glass simply comes into being: the light behind it begins to bend.
    const sheets: Sheet[] = widgets.map((w, i) => { const c = cells.get(w)!, a = i * 0.05, show = begin.awake ? ramp(a, a + 0.6, begin.x) : 1; return { id: w.id, x: (ox + c.x * k) * dpr, y: (oy + c.y * k) * dpr, w: w.w, h: w.h, hull: w.hull, tops: w.tops, melt: w.melt, meltTops: w.meltTops, fx: w.fx, lamp: [(lx.x - ox) / k - c.x, (ly.x - oy) / k - c.y, lit.x] as [number, number, number], ripple: w.ripple, show } }).filter((s) => { const y = s.y / dpr + root.offsetTop - scrollY; return y < innerHeight + 400 && y + s.h * k > -400 }) // nothing far off the screen is worth drawing
    painter.draw(sheets, k * dpr, time)
  } else if (!held && ++late > 24 && sharp > 1.5) { late = 0; sharp -= 0.25; layout() } // a slower machine gives up some sharpness before it gives up smoothness
  if (on || flow || [...cells.values()].some((c) => c.fresh)) raf ||= held ? 0 : requestAnimationFrame(frame)
}
if (calm.matches) begin.set(1)
for (const e of ['pointermove', 'pointerdown', 'keydown']) addEventListener(e, () => { if (calm.matches) return; seen = performance.now(); flow ||= 0.01; wake() }, { passive: true })
const start = () => { try { painter = new Painter(canvas) } catch (e) { console.error(e); painter = null; const p = document.createElement('p'); p.className = 'sorry'; p.textContent = 'This page draws its glass with WebGL 2, which this browser has turned off.'; root.append(p) } layout() }
addEventListener('scroll', wake, { passive: true }); canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); painter = null }); canvas.addEventListener('webglcontextrestored', start); calm.addEventListener('change', wake)
await Promise.all([500, 600, 700].map((n) => document.fonts.load(font(40, n)))).catch(() => {})
start(); new ResizeObserver(layout).observe(root)
if (import.meta.env.DEV) Object.assign(window, { dew: { widgets, get sharp() { return sharp }, get drawn() { return drawn }, /** Stops the clock and moves it by hand, for checking motion frame by frame. */ step(ms: number) { held = true; cancelAnimationFrame(raf); raf = 0; for (let t = 0; t < ms; t += 8) { blind = t + 8 < ms; last = performance.now() - Math.min(8, ms - t); frame(performance.now()) } } } })
