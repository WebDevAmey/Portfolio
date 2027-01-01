import { noise, rub, tone } from '../touch/sound'
import { createStage } from './stage'
import { ARM, HALL, World } from './world'
import './swish.css'

const root = document.getElementById('root')!, page = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)')
root.innerHTML = '<canvas aria-hidden="true"></canvas><button type="button" role="switch" aria-label="Dark mode"></button><output aria-hidden="true"></output>'
const canvas = root.querySelector('canvas')!, button = root.querySelector('button')!, angle = root.querySelector('output')!, world = new World(), MID = 1.3
let dark = false; try { dark = localStorage.getItem('swish-theme') === 'dark' } catch { /* private window */ }
function name() { page.dataset.theme = dark ? 'dark' : 'light'; button.setAttribute('aria-checked', String(dark)); document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#0b0f1f' : '#efe9df') }
name()

let stage = createStage(canvas), unit = 100, w = 0, h = 0, sharp = 1, soft = 1, slow = 0, fresh = true, tried = 0
if (!stage) page.classList.add('flat')
function fit() {
  fresh = true
  w = innerWidth; h = innerHeight; sharp = Math.max(1, Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.6e6 / (w * h))) * soft); const wide = 2 * (ARM + HALL); unit = Math.max(20, Math.min((w * (w < 600 ? 0.8 : 0.5)) / wide, h / 6.8, 220))
  button.style.width = `${wide * unit}px`; button.style.height = `${2 * HALL * unit}px`; button.style.top = `${h / 2 + MID * unit}px`; stage?.size(w, h, unit, sharp, MID); world.fit(w / 2 / unit, h / 2 / unit, MID)
}
const keep = () => { name(); try { localStorage.setItem('swish-theme', dark ? 'dark' : 'light') } catch { /* private window */ } }
let want: boolean | null = null // asked for while the ball was still busy
/** Tap, Space or an arrow key: the switch takes the shot for you. */
function flip(to: boolean) {
  if (to === dark) { want = null; return }
  if (calm.matches || !stage) { dark = to; keep(); if (stage) canvas.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, easing: 'ease-out', fill: 'forwards' }).onfinish = () => { world.set(dark); fresh = true; canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out', fill: 'forwards' }) }; else world.set(dark); return }
  if (!world.shoot()) want = to; else button.setAttribute('aria-checked', String(to))
}

// ── the hand ──
const at = (e: PointerEvent) => [(e.clientX - w / 2) / unit, MID - (e.clientY - h / 2) / unit], hand = { id: -1, x: 0, y: 0, bx: 0, by: 0, dx: 0, dy: 0, moved: false, held: false }, near = (x: number, y: number) => Math.hypot(x - world.p[0], y - world.p[1]) < 0.75
// The ball can be taken from its slot or out of the air, at any moment, and pulled any way at all.
let later: [number, number] | null = null // a pull that was let go before the ball was free
const take = () => { hand.held = true; want = null; later = null; if (world.phase === 'fly') noise(700, 1.4, .05, .08); world.hold(hand.dx, hand.dy) }
root.addEventListener('pointerdown', (e) => {
  if (hand.id !== -1 || e.button) return; const [x, y] = at(e), ball = near(x, y); if (e.target !== button && !ball) return
  const [bx, by] = ball && world.free ? [world.p[0] - world.home, world.p[1]] : [0, 0] // where on its way the ball was caught
  button.setPointerCapture(e.pointerId); Object.assign(hand, { id: e.pointerId, x, y, bx, by, dx: bx, dy: by, moved: false, held: false })
  if (calm.matches || !stage) return; if (ball && world.phase === 'fly') { hand.moved = true; take() } else tone(190, 150, .07, .06)
})
button.addEventListener('pointermove', (e) => {
  if (e.pointerId !== hand.id || calm.matches || !stage) return; const [x, y] = at(e); if (!hand.moved && Math.hypot(x - hand.x, y - hand.y) * unit < 4) return
  hand.moved = true; hand.dx = x - hand.x + hand.bx; hand.dy = y - hand.y + hand.by; if (!hand.held) { if (world.free) take(); return }
  const was = Math.hypot(...world.pull), locked = world.locked; world.hold(hand.dx, hand.dy); const now = Math.hypot(...world.pull)
  if (Math.abs(now - was) > .012) rub(() => noise(500 + now * 900, 4, .02, .022), 40); if (world.locked && !locked) tone(880, 880, .05, .035)
})
const drop = (e: PointerEvent, kept: boolean) => {
  if (e.pointerId !== hand.id) return; hand.id = -1; if (!hand.moved) { if (kept) flip(!dark); return }
  if (!hand.held) { if (kept) later = [hand.dx, hand.dy]; return }
  hand.held = false; if (!kept) world.pull = [0, 0]; world.release()
}
button.addEventListener('pointerup', (e) => drop(e, true)); button.addEventListener('pointercancel', (e) => drop(e, false)); button.addEventListener('lostpointercapture', (e) => drop(e, false))
button.addEventListener('click', (e) => { if (e.detail === 0 && hand.id === -1) flip(!dark) }) // Space, Enter, screen readers
button.addEventListener('keydown', (e) => { const to = { ArrowLeft: false, ArrowRight: true }[e.key]; if (to !== undefined) { e.preventDefault(); flip(to) } })
button.addEventListener('dragstart', (e) => e.preventDefault())
let px = 0; addEventListener('pointermove', (e) => {
  const [x, y] = at(e); if (hand.id === -1 && !calm.matches) world.brush(x, y, x - px); px = x; if (e.pointerType !== 'touch') { world.hover = near(x, y) ? 1 : 0; root.style.cursor = world.hover ? 'grab' : '' }
})
page.addEventListener('pointerleave', () => { world.hover = 0 })

// ── the clock ──
const look = { t: 0, dots: [] as [number, number][] }; let last = 0, pace = 16.7
function tick(now: number) {
  requestAnimationFrame(tick); const gap = last ? now - last : 16.7; last = now; if (!stage) return
  if (gap < 60) pace += (gap - pace) * 0.25; const dt = Math.min(0.1, (gap < 60 ? pace : gap < 250 ? gap : 16.7) / 1000), rest = world.ready && hand.id === -1 // evens out the jitter between frames
  slow = gap > 24 && gap < 200 ? slow + 1 : Math.max(0, slow - 0.25); if (rest && slow > 20 && tried < 2) { soft = tried ? 1 : 0.8; tried++; slow = 0; fit() } // try one softer picture, only at rest; if that is no faster, the drawing was never the problem, so go back to sharp
  if (world.still && !fresh && hand.id === -1 && want === null && !later) return // asleep until something is touched
  fresh = false; const n = Math.max(1, Math.round(dt * 240)); for (let i = 0; i < n; i++) world.step(dt / n)
  const s = world.news
  if (s.twang) { tone(150, 330, .10, .10 * s.twang); noise(900, 2, .06, .07 * s.twang); s.twang = 0 }
  if (s.clank) { tone(520, 505, .32, .07 * s.clank); tone(1370, 1350, .2, .035 * s.clank); s.clank = 0 }
  if (s.swish) { noise(3400, .9, .16, .16 * s.swish); noise(5200, 1.2, .22, .08 * s.swish, .05); s.swish = 0 }
  if (s.thud) { tone(118, 74, .12, .22 * s.thud); noise(320, 1.5, .04, .09 * s.thud); s.thud = 0 }
  if (s.scored) { dark = world.night; keep(); (dark ? [294, 440] : [392, 587]).forEach((k, i) => tone(k, k, 1.4, .026, .12 + i * .08)); s.scored = false }
  if (world.free) { if (hand.id !== -1 && hand.moved && !hand.held) take(); else if (later && hand.id === -1) { world.fling(...later); later = null } }
  if (want !== null && world.ready && hand.id === -1) { const to = want; want = null; flip(to) }
  look.dots = world.aimed ? world.path(26, 0.042) : []
  const held = world.phase === 'held' && world.aimed; angle.classList.toggle('on', held)
  if (held) { const [x, y] = world.pull, a = Math.round((Math.atan2(-y, -x * world.way) * 180) / Math.PI); angle.textContent = `${a}°`; angle.style.transform = `translate(${w / 2 + (world.p[0] - world.way * 0.86) * unit}px,${h / 2 - (world.p[1] - MID) * unit}px) translate(-50%,-50%)` }
  stage.draw(world, look)
}
let wait = 0; addEventListener('resize', () => { cancelAnimationFrame(wait); wait = requestAnimationFrame(fit) })
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stage = null }); canvas.addEventListener('webglcontextrestored', () => { stage = createStage(canvas); fit() })
fit(); world.set(dark); requestAnimationFrame(tick)
