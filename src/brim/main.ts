import { tone } from '../touch/sound'
import { createStage } from './stage'
import { ARM, clamp, DROP, HALL, World } from './world'
import './brim.css'

const root = document.getElementById('root')!, page = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)')
root.innerHTML = '<canvas aria-hidden="true"></canvas><button type="button" role="switch" aria-label="Dark mode"></button>'
const canvas = root.querySelector('canvas')!, button = root.querySelector('button')!, world = new World()
let dark = false; try { dark = localStorage.getItem('brim-theme') === 'dark' } catch { /* private window */ }
function name() { page.dataset.theme = dark ? 'dark' : 'light'; button.setAttribute('aria-checked', String(dark)); document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#0a0d1c' : '#f4f1ea') }
name(); world.set(dark)

let stage = createStage(canvas), unit = 100, w = 0, h = 0, sharp = 1, soft = 1, slow = 0
if (!stage) page.classList.add('flat')
function fit() {
  w = innerWidth; h = innerHeight; sharp = Math.max(1, Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.2e6 / (w * h))) * soft); const wide = 2 * (ARM + HALL); unit = Math.max(24, Math.min(w * (w < 600 ? 0.78 : 0.5), h * 0.86, 960) / wide)
  button.style.width = `${wide * unit}px`; button.style.height = `${2 * HALL * unit}px`; stage?.size(w, h, unit, sharp)
}
/** The theme changes at once; the liquid acts it out. */
function flip(to: boolean) {
  if (to !== dark) { dark = to; name(); try { localStorage.setItem('brim-theme', dark ? 'dark' : 'light') } catch { /* private window */ } }
  world.goal = dark === world.night ? 0 : 1; if (!calm.matches || !stage) return
  canvas.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, easing: 'ease-out', fill: 'forwards' }).onfinish = () => { world.set(dark); canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out', fill: 'forwards' }) }
}

// ── the hand ──
/** How far along the slot the hand has pushed, 0 to 1. */
const push = (x: number) => ((x - hand.from + hand.off) * -Math.sign(world.home)) / (2 * ARM)
const at = (e: PointerEvent) => (e.clientX - w / 2) / unit, hand = { id: -1, from: 0, off: 0, x: 0, v: 0, t: 0, moved: false }, aim = { x: 0, y: 0 }
button.addEventListener('pointerdown', (e) => { if (hand.id !== -1 || e.button) return; const x = at(e); button.setPointerCapture(e.pointerId); Object.assign(hand, { id: e.pointerId, from: x, x, v: 0, t: e.timeStamp, moved: false }); world.press = 1; tone(210, 165, .11, .07) })
button.addEventListener('pointermove', (e) => {
  if (e.pointerId !== hand.id) return; const x = at(e), dt = Math.max(1, e.timeStamp - hand.t) / 1000
  if (!hand.moved) { if (Math.abs(x - hand.from) * unit < 4 || world.s > 0.02) return; hand.moved = true; hand.off = hand.from - x; world.held = true }
  hand.v += ((x - hand.x) / dt - hand.v) * 0.5; hand.x = x; hand.t = e.timeStamp; world.hold(push(x))
})
const drop = (e: PointerEvent, kept: boolean) => {
  if (e.pointerId !== hand.id) return; hand.id = -1; world.press = 0
  if (!hand.moved) { if (kept) flip(!dark); return }
  world.held = false; if (!kept) { world.goal = 0; return }
  const v = e.timeStamp - hand.t > 90 ? 0 : hand.v, out = -Math.sign(world.home); flip((Math.abs(v) > 2 ? v * out > 0 : push(hand.x) > 0.5) ? !world.night : world.night)
}
button.addEventListener('pointerup', (e) => drop(e, true)); button.addEventListener('pointercancel', (e) => drop(e, false)); button.addEventListener('lostpointercapture', (e) => drop(e, false))
button.addEventListener('click', (e) => { if (e.detail === 0 && hand.id === -1) flip(!dark) }) // Space, Enter, screen readers
button.addEventListener('keydown', (e) => { const to = { ArrowLeft: false, ArrowRight: true }[e.key]; if (to !== undefined) { e.preventDefault(); if (to !== dark) flip(to) } })
button.addEventListener('dragstart', (e) => e.preventDefault())
// the reflection leans with the pointer
addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; aim.x = clamp((at(e) - world.home) / (DROP * 4), -1, 1); aim.y = clamp(-(e.clientY - h / 2) / unit / (DROP * 4), -1, 1) })
page.addEventListener('pointerleave', () => { aim.x = aim.y = 0 })

// ── the clock ──
const look = { t: 0, x: 0, y: 0 }; let last = 0, pace = 16.7
function tick(now: number) {
  requestAnimationFrame(tick); const gap = last ? now - last : 16.7; last = now; if (!stage) return
  // even out the small jitter between frames so speed on screen stays constant; a hidden tab is not a slow machine
  if (gap < 60) pace += (gap - pace) * 0.25; const dt = Math.min(0.04, (gap < 60 ? pace : 16.7) / 1000), still = calm.matches, rest = !world.goal && !world.held && world.s < 0.001
  slow = gap > 24 && gap < 200 ? slow + 1 : Math.max(0, slow - 0.25)
  if (rest && slow > 10 && sharp > 1) { soft *= 0.85; sharp = Math.max(1, sharp * 0.85); slow = 0; stage.size(w, h, unit, sharp) } // never while something moves
  const e = 1 - Math.exp(-dt * 5); if (!still) look.t += dt; look.x += ((still ? 0 : aim.x) - look.x) * e; look.y += ((still ? 0 : aim.y) - look.y) * e
  const n = Math.ceil(dt * 240); for (let i = 0; i < n; i++) world.step(dt / n)
  if (world.news.spill) { tone(world.night ? 150 : 260, world.night ? 300 : 120, .8, .07); world.news.spill = false }
  if (world.news.landed) { (world.night ? [262, 392] : [330, 494]).forEach((k, i) => tone(k, k, 1.4, .025, i * .08)); world.news.landed = false }
  stage.draw(world, look)
}
let wait = 0; addEventListener('resize', () => { cancelAnimationFrame(wait); wait = requestAnimationFrame(fit) })
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stage = null }); canvas.addEventListener('webglcontextrestored', () => { stage = createStage(canvas); fit() })
fit(); requestAnimationFrame(tick)
