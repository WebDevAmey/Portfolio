import { $, clamp, drag, lerp, Motion, smooth, Swap } from '../../lib/motion'
import { Btn, build, f, later, type Piece } from '../kit'
import { hex, limit, onWhite, rgb } from '../colour'

const H = 250, N = 64, HARD = 74
/** Bright colours cannot carry white text, so the picker has a wall there. It gives a little, and breaks if you insist. */
export function legible(host: HTMLElement): Piece {
  const { el, W, tell } = build(host, 'le', 440, 432, `
    <div class="well"><i class="hue"></i><svg class="wall" aria-hidden="true"><defs><pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V7" stroke="#fff" stroke-opacity=".5" stroke-width="1.600"/></pattern></defs><path class="veil"/><path class="lines" fill="url(#hatch)"/><path class="rim"/></svg>
      <button class="knob" type="button" role="slider" aria-label="Button colour" aria-valuemin="1" aria-valuemax="21"><i></i></button></div>
    <div class="rail"><button class="hand" type="button" role="slider" aria-label="Hue" aria-valuemin="0" aria-valuemax="359"><i></i></button></div>
    <div class="sum"><p class="ratio"><b><span></span><i>:1</i></b><span class="hint"></span></p><button class="copy btn" type="button"></button></div>`)
  const m: Motion = new Motion(draw), L = later(m), well = $(el, '.hue'), [veil, lines, edge] = [...el.querySelectorAll<SVGPathElement>('.wall path:not(defs path)')], knob = $(el, '.knob'), hand = $(el, '.hand'), ratio = $(el, '.ratio b span'), hint = new Swap(m, $(el, '.hint')), btn = new Btn(m, $(el, '.copy'), 'Copy #000000', 40)
  const x = m.spring(W * .74, .3), y = m.spring(H * .3, .3, .1), push = m.spring(0, .4, .5), hx = m.spring(0, .3), grow = m.spring(0, .24), crack = m.spring(0, .5, .4)
  let hue = 222, wall: number[] = [], through = false, near = N / 2, want = { x: W * .74, y: H * .3 }, sx = 0, sy = 0, copied = false, colour = ''

  const at = (px: number) => { const i = clamp(px / W, 0, 1) * N, a = Math.floor(i), b = Math.min(N, a + 1); return lerp(wall[a], wall[b], i - a) }
  function build_() { wall = Array.from({ length: N + 1 }, (_, i) => (1 - limit(hue, i / N)) * H); well.style.backgroundColor = hex(rgb(hue, 1, 1)); hx.jump(hue / 359 * W) }
  /** The nearest place on the wall to a point beyond it. */
  function closest(px: number, py: number) { let best = 1e9, k = 0; for (let i = 0; i <= N; i++) { const d = Math.hypot(i / N * W - px, wall[i] - py); if (d < best) { best = d; k = i } } return { i: k, d: best, x: k / N * W, y: wall[k] } }
  /** Where the handle goes for a finger at this spot. */
  function put(px: number, py: number, finger: boolean) {
    px = clamp(px, 0, W); py = clamp(py, 0, H); want = { x: px, y: py }; const safe = py >= at(px) - .5
    if (safe) { if (through) { through = false; crack.kick(5) } push.set(0); if (finger) push.jump(0); x.jump(px); y.jump(py); return }
    if (through) { x.jump(px); y.jump(py); return }
    const c = closest(px, py); near = c.i
    if (finger && c.d > HARD) { through = true; push.feel(.45, .62).set(0); crack.kick(14); x.feel(.16).set(px); y.feel(.16).set(py); tell('Past the readable edge.'); return }
    const give = finger ? 24 * (1 - Math.exp(-c.d / 34)) : 0; push.jump(give); const d = c.d || 1; x.jump(clamp(c.x + (px - c.x) / d * give, 0, W)); y.jump(clamp(c.y + (py - c.y) / d * give, 0, H))
  }
  function turn(h: number) { hue = clamp(h, 0, 359); build_(); if (!through) { x.set(want.x); y.feel(.12).set(Math.max(want.y, at(want.x))) } hand.setAttribute('aria-valuenow', String(Math.round(hue))) }
  function settle() { grow.set(0); if (!through && push.x > .1) { const c = closest(want.x, want.y); push.feel(.42, .6).set(0); x.feel(.34, .3).set(c.x); y.feel(.34, .3).set(c.y); want = { x: c.x, y: c.y } } }
  drag(knob, { start: () => { sx = x.x; sy = y.x; grow.set(1) }, move: (dx, dy) => put(sx + dx, sy + dy, true), end: settle })
  $(el, '.well').addEventListener('pointerdown', (e) => { if (e.button || (e.target as HTMLElement).closest('.knob')) return; const r = $(el, '.well').getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, safe = py >= at(px), c = closest(px, py); through = false; push.set(0); want = safe ? { x: px, y: py } : { x: c.x, y: c.y }; x.feel(.34, .1).set(want.x); y.feel(.34, .1).set(want.y); if (!safe) { near = c.i; L.in(130, () => push.kick(320)) } })
  drag(hand, { start: () => { sx = hue; through = false }, move: (dx) => turn(sx + dx / W * 359), end: () => { want.x = x.to; want.y = y.to } })
  $(el, '.rail').addEventListener('pointerdown', (e) => { if (e.button || (e.target as HTMLElement).closest('.hand')) return; const r = $(el, '.rail').getBoundingClientRect(); turn((e.clientX - r.left) / W * 359) })
  knob.addEventListener('keydown', (e) => { const d = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key]; if (!d) return; e.preventDefault(); const px = clamp(x.to + d[0], 0, W), py = clamp(y.to + d[1], 0, H); if (!through && py < at(px)) { const c = closest(px, py); near = c.i; push.kick(240); want = { x: d[0] ? px : x.to, y: at(d[0] ? px : x.to) } } else want = { x: px, y: py }; x.feel(.16).set(want.x); y.feel(.16).set(want.y) })
  hand.addEventListener('keydown', (e) => { const d = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[e.key]; if (d) { e.preventDefault(); turn(hue + d) } })
  btn.el.onclick = () => { void navigator.clipboard?.writeText(colour).catch(() => {}); copied = true; btn.set('Copied'); tell(`${colour} copied.`); L.clear(); L.in(1300, () => { copied = false; m.wake() }) }

  function draw() {
    const cx = clamp(x.x, 0, W), cy = clamp(y.x, 0, H), c = rgb(hue, cx / W, 1 - cy / H), r = onWhite(c), code = hex(c), ok = r >= 4.5
    if (code !== colour) { colour = code; btn.el.style.backgroundColor = code; (knob.firstElementChild as HTMLElement).style.backgroundColor = code; ratio.textContent = (Math.floor(r * 10) / 10).toFixed(1); knob.setAttribute('aria-valuenow', f(r, 1)); knob.setAttribute('aria-valuetext', `${code}, contrast ${f(r, 1)}, ${ok ? 'readable' : 'hard to read'}`) }
    if (!copied) btn.now(`Copy ${code}`)
    hint.set(!ok && through ? 'Hard to read' : push.x > 3 || !ok ? 'White text stops here' : r < 4.8 ? 'As bright as it gets' : 'Easy to read'); ratio.style.color = ok ? '' : '#c9321f'
    // The wall leans away from the finger, and rings when it breaks.
    let d = ''; for (let i = 0; i <= N; i++) { const g = Math.exp(-(((i - near) / N * W / 44) ** 2)), up = push.x * g + crack.x * Math.sin(i * .55) * g * 2; d += `${i ? 'L' : 'M'}${f(i / N * W, 1)} ${f(Math.max(-6, wall[i] - up), 1)}` }
    const fill = `${d}L${W} -8L0 -8Z`; veil.setAttribute('d', fill); lines.setAttribute('d', fill); edge.setAttribute('d', d); edge.style.strokeDasharray = through ? '3 7' : ''; veil.parentElement!.style.opacity = through ? '.55' : '1'
    knob.style.transform = `translate(${f(cx - 22)}px,${f(cy - 22)}px)`; (knob.firstElementChild as HTMLElement).style.transform = `scale(${f(lerp(1, 1.22, smooth(grow.x)), 3)})`
    hand.style.transform = `translateX(${f(hx.x - 22)}px)`; (hand.firstElementChild as HTMLElement).style.backgroundColor = hex(rgb(hue, 1, 1)); hint.draw(); btn.draw()
  }
  build_(); y.jump(Math.max(want.y, at(want.x))); draw(); return { m }
}
