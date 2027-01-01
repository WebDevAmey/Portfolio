import './glance.css'
import { Blinds, Plant, Toast, Wind } from './home'
import { Card, clamp, H, make, W } from './kit'
import { Guitar, Lift, Metronome, Reps, Tyre } from './play'
const root = document.getElementById('root')!, board = make('div', 'board'), cards: Card[] = [new Wind(), new Toast(), new Guitar(), new Reps(), new Plant(), new Metronome(), new Tyre(), new Lift(), new Blinds()]
for (const c of cards) board.append(c.el); root.append(board)
let last = 0, held = false
function fit() { const d = Math.min(3, devicePixelRatio || 1); for (const c of cards) { const w = Math.round(c.el.clientWidth * d), h = Math.round((w * H) / W); if (c.canvas.width !== w || c.canvas.height !== h) { c.canvas.width = w; c.canvas.height = h } c.k = w / W } if (!held) for (const c of cards) c.frame(0.0001) }
const frame = (now: number) => { if (held) return; const dt = clamp((now - last) / 1000, 0.0001, 0.05); last = now; for (const c of cards) if (c.seen) c.frame(dt); requestAnimationFrame(frame) }
new ResizeObserver(fit).observe(board); fit(); requestAnimationFrame((t) => { last = t; requestAnimationFrame(frame) })
const watch = new IntersectionObserver((es) => { for (const e of es) cards.find((c) => c.el === e.target)!.seen = e.isIntersecting }, { rootMargin: '60px' }); for (const c of cards) watch.observe(c.el)
if (import.meta.env.DEV) Object.assign(window, { glance: { cards, /** Stops the clock and moves it by hand. */ step(ms: number) { held = true; for (let t = 0; t < ms; t += 16) for (const c of cards) c.frame(0.016) }, go() { if (held) { held = false; last = performance.now(); requestAnimationFrame(frame) } } } })
