import { noise, rub, tone } from '../touch/sound'
import { ARM, clamp, Cloth, HALL, Knob, seen, slot, turnFor } from './cloth'
import { createStage } from './stage'
import './sequin.css'

const root = document.getElementById('root')!, page = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)')
root.innerHTML = '<canvas aria-hidden="true"></canvas><button type="button" role="switch" aria-label="Dark mode"></button>'
const canvas = root.querySelector('canvas')!, button = root.querySelector('button')!
const cloth = new Cloth(), knob = new Knob()
let dark = false; try { dark = localStorage.getItem('sequin-theme') === 'dark' } catch { /* private window */ }
knob.goal = dark ? 1 : 0; knob.at = turnFor(dark ? 9 : -9)

function name() {
  page.dataset.theme = dark ? 'dark' : 'light'; button.setAttribute('aria-checked', String(dark))
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#0a0d1a' : '#e6d9c4')
}
name()

let stage = createStage(canvas), unit = 100, w = 0, h = 0, sharp = Math.min(devicePixelRatio || 1, 2), slow = 0
if (!stage) page.classList.add('flat')
function fit() {
  w = innerWidth; h = innerHeight; const wide = 2 * (ARM + HALL + 0.1); unit = Math.max(24, Math.min(w * 0.74, h * 0.74, 1100) / wide)
  button.style.width = `${wide * unit}px`; button.style.height = `${2 * (HALL + 0.1) * unit}px`
  if (!stage) return
  stage.size(w, h, unit, sharp); cloth.lay(w / 2 / unit + 0.3, h / 2 / unit + 0.3, Math.max(0.155, 11 / unit), dark ? 1 : 0); stage.sew(cloth)
}

/** While linked, the cloth beside the slot moves with the big sequin. */
let linked = false
function link(to: boolean) { cloth.settle(); cloth.to = to ? 1 : 0; linked = true }

/** The switch is thrown: the state changes now, the cloth catches up. */
function flip(to: boolean) {
  if (to !== dark) { dark = to; name(); if (!calm.matches && cloth.to !== (dark ? 1 : 0) || !linked) link(dark); try { localStorage.setItem('sequin-theme', dark ? 'dark' : 'light') } catch { /* private window */ } }
  knob.goal = dark ? 1 : 0
  if (!calm.matches || !stage) return
  canvas.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, easing: 'ease-out', fill: 'forwards' }).onfinish = () => { knob.at = turnFor(dark ? 9 : -9); knob.v = 0; cloth.snap(dark ? 1 : 0); linked = false; canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out', fill: 'forwards' }) }
}

// ── the hand ──
const at = (e: PointerEvent) => ({ x: (e.clientX - w / 2) / unit, y: -(e.clientY - h / 2) / unit })
const hand = { id: -1, from: 0, off: 0, x: 0, v: 0, t: 0, moved: false, px: 0, py: 0, seen: false, rub: -1 }
const aim = { x: -0.45, y: 0.55 }
button.addEventListener('pointerdown', (e) => {
  if (hand.id !== -1 || e.button) return
  const p = at(e); button.setPointerCapture(e.pointerId); Object.assign(hand, { id: e.pointerId, from: p.x, off: seen(knob.at) - p.x, x: p.x, v: 0, t: e.timeStamp, moved: false }); knob.press = 1; tone(240, 150, .07, .05); noise(1800, .8, .05, .05)
})
button.addEventListener('pointermove', (e) => {
  if (e.pointerId !== hand.id) return
  const p = at(e), dt = Math.max(1, e.timeStamp - hand.t) / 1000
  if (!hand.moved && Math.abs(p.x - hand.from) * unit < 4) return
  if (!hand.moved) { hand.moved = true; hand.off = seen(knob.at) - p.x; knob.held = true; knob.press = 0; link(!dark) }
  hand.v += ((p.x - hand.x) / dt - hand.v) * 0.5; hand.x = p.x; hand.t = e.timeStamp
  knob.at = turnFor(p.x + hand.off); knob.v = 0
})
const drop = (e: PointerEvent, kept: boolean) => {
  if (e.pointerId !== hand.id) return
  hand.id = -1; knob.press = 0
  if (!hand.moved) { if (kept) flip(!dark); return }
  knob.held = false; if (!kept) { knob.goal = dark ? 1 : 0; return }
  const v = e.timeStamp - hand.t > 90 ? 0 : hand.v, to = Math.abs(v) > 2.2 ? v > 0 : knob.turn > 0.5
  knob.v = clamp(v / (ARM * Math.max(0.35, Math.sin(knob.at))), -15, 15); flip(to)
}
button.addEventListener('pointerup', (e) => drop(e, true)); button.addEventListener('pointercancel', (e) => drop(e, false)); button.addEventListener('lostpointercapture', (e) => drop(e, false))
button.addEventListener('click', (e) => { if (e.detail === 0 && hand.id === -1) flip(!dark) }) // Space, Enter, screen readers
button.addEventListener('keydown', (e) => { const to = { ArrowLeft: false, ArrowRight: true }[e.key]; if (to !== undefined) { e.preventDefault(); if (to !== dark) flip(to) } })
button.addEventListener('dragstart', (e) => e.preventDefault())
if (matchMedia('(hover:hover)').matches) { button.addEventListener('pointerenter', () => { knob.lift = calm.matches ? 0 : 1 }); button.addEventListener('pointerleave', () => { knob.lift = 0 }) }

// Brushing the cloth itself: the same move as the switch, right for night and left for day.
canvas.addEventListener('pointerdown', (e) => { if (e.button || hand.rub !== -1) return; hand.rub = e.pointerId; canvas.setPointerCapture(e.pointerId); const p = at(e); hand.px = p.x; hand.py = p.y; hand.seen = true })
const lift = (e: PointerEvent) => { if (e.pointerId === hand.rub) hand.rub = -1 }
canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift)
addEventListener('pointermove', (e) => {
  const p = at(e), dx = p.x - hand.px, dy = p.y - hand.py
  aim.x = (e.clientX / w) * 2 - 1; aim.y = 1 - (e.clientY / h) * 2
  if (hand.id === -1 && (hand.rub === -1 || hand.rub === e.pointerId)) {
    const press = hand.rub === e.pointerId, far = Math.hypot(dx, dy), n = Math.min(40, Math.ceil(far / 0.15))
    if (hand.seen && (press || !calm.matches) && far < 6) for (let i = 1; i <= n; i++) { const x = hand.px + (dx * i) / n, y = hand.py + (dy * i) / n; if (slot(x, y) > -0.4) cloth.brush(x, y, dx / n, dy / n, press) }
    hand.px = p.x; hand.py = p.y; hand.seen = true
  }
})
page.addEventListener('pointerleave', () => { hand.seen = false; aim.x = -0.45; aim.y = 0.55 })

// ── the clock ──
const look = { lx: -2.6, ly: 3.4, tx: 0, ty: 0.05, t: 0 }
let last = 0, idle = 0
function tick(now: number) {
  requestAnimationFrame(tick)
  const gap = last ? now - last : 0, dt = Math.min(0.05, gap / 1000); last = now; if (!stage) return
  // a machine that keeps missing frames gets a slightly softer picture instead of a slower one; a 30 fps battery saver or a tab in the background is not that
  slow = gap > 36 && gap < 200 ? slow + 1 : Math.max(0, slow - 0.5); if (slow > 14 && sharp > 1) { sharp = Math.max(1, sharp * 0.8); slow = 0; stage.size(w, h, unit, sharp) }
  look.t = calm.matches ? 0 : look.t + dt
  const ease = 1 - Math.exp(-dt * 5), sway = calm.matches ? 0 : Math.sin(look.t * 0.35), px = calm.matches ? -0.45 : aim.x, py = calm.matches ? 0.55 : aim.y
  look.lx += (-1.5 + px * 2.6 + sway * 0.35 - look.lx) * ease; look.ly += (2.3 + py * 1.9 - look.ly) * ease
  look.tx += ((knob.held ? 0 : -px * 0.05) - look.tx) * ease; look.ty += (0.05 - py * 0.05 - look.ty) * ease
  for (let left = dt; left > 1e-5; left -= 1 / 240) {
    const s = Math.min(left, 1 / 240); knob.step(s)
    if (linked) {
      // the cloth beside the slot has turned exactly as far as the big sequin; once that lands, the turn runs on alone
      const gone = cloth.to ? knob.turn : 1 - knob.turn, mine = cloth.to === (dark ? 1 : 0)
      if (!knob.held && mine && gone > 0.86) { cloth.release(cloth.to); linked = false }
      else if (!knob.held && !mine && gone < 0.03) { cloth.reach = -1; linked = false }
      else cloth.reach = gone * 1.15
    }
    if (knob.hit > 1.2) { const f = clamp(knob.hit / 8, 0, 1); if (!calm.matches) cloth.puff(f * 7); tone(170, 70, .13, .16 * f); noise(3400, 1.4, .05, .1 * f); tone(dark ? 1760 : 2093, dark ? 1745 : 2075, .5, .018 * f) }
    cloth.step(s)
    if (cloth.turned) idle += cloth.turned
  }
  if (idle > 0) { const n = idle; rub(() => { idle = 0; for (let i = 0; i < Math.min(4, 1 + n / 25); i++) noise(4200 + Math.random() * 4200, 2.4, .035, Math.min(.05, .012 + n * .0006), i * .011) }, 30) }
  stage.draw(cloth, knob, look)
}
let wait = 0
addEventListener('resize', () => { cancelAnimationFrame(wait); wait = requestAnimationFrame(fit) })
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stage = null })
canvas.addEventListener('webglcontextrestored', () => { stage = createStage(canvas); fit() })
fit(); requestAnimationFrame(tick)
