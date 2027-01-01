import { clamp, Motion, smooth } from '../../lib/motion'
import { calm, Pill, seen, svg, type Verb } from '../pill'
import { arrow, between, path, rope } from '../rope'

const TURN = 1000, DIP = 25
/** "Skip in 5", while the word skips rope. One jump is one second; then the rope folds into the arrow. */
export function skip(host: HTMLElement): Verb {
  const m: Motion = new Motion(() => draw()), pill = new Pill(m, host, 'ink', 'Skip in 5', 44)
  const back = svg(pill.el, 'rope back', '<path/>'), front = svg(pill.el, 'rope', '<path/><path class="bar"/>'), [line, bar] = front.querySelectorAll('path'), rear = back.querySelector('path')!
  const fold = m.spring(0, .5, .12), end = m.spring(0, .22, 0, true), dash = m.spring(0, .34), snag = m.spring(0, .42, .5), shown = m.spring(1, .2, 0, true)
  let left = 5, from = -1, state: 'idle' | 'count' | 'ready' | 'gone' = 'idle', hopped = false, told = false, sag = 0, stuck = 0, eye = false, wait = () => {}
  const ready = () => { state = 'ready'; pill.say('Skip', { extra: 26, aria: 'Skip' }); pill.el.removeAttribute('aria-disabled'); fold.set(1); m.after(160, () => { if (state === 'ready') end.set(1) }) }
  const count = () => { pill.word.set(`Skip in ${left}`); if (!left) ready() }
  const begin = () => { left = 5; state = 'count'; from = m.t; hopped = told = false; fold.set(0); end.jump(0); dash.jump(0); shown.set(1); pill.say('Skip in 5', { aria: 'Skip, ready in 5 seconds' }); pill.el.setAttribute('aria-disabled', 'true'); if (calm.matches) slow(); m.keep(TURN) }
  /** Without motion there is no rope, only the number. */
  const slow = () => { wait = m.after(1000, () => { if (state !== 'count') return; left--; left ? (count(), slow()) : ready() }) }
  const unsee = seen(host, (on) => { eye = on; if (on && state === 'idle') begin(); else if (on && state === 'count') { from = m.t; hopped = told = false; m.wake() } })
  pill.el.setAttribute('aria-disabled', 'true')
  pill.on('pointerenter', (e) => { if (state === 'ready' && e.pointerType !== 'touch') dash.feel(.3, .3).set(3) }); pill.on('pointerleave', () => { if (state === 'ready') dash.set(0) })
  pill.on('click', () => {
    if (state === 'ready') { state = 'gone'; dash.feel(.36).set(120); shown.set(0); pill.word.glyphs.forEach((g, i) => m.after((3 - i) * 34, () => { if (!calm.matches) pill.word.hop(g, 11, 300) })); m.after(170, () => pill.say('Skipped')); m.after(2600, () => { if (state === 'gone') eye ? begin() : (state = 'idle') }) }
    /* Too early: the rope catches on its feet and that jump starts again. */
    else if (state === 'count' && !stuck && !calm.matches) { stuck = m.t; snag.kick(26); m.keep(500) }
  })
  function draw() {
    let turn = 0, go = state === 'count' && !calm.matches && eye
    if (go) {
      if (stuck) { if (m.t - stuck > 460) { stuck = 0; from = m.t; hopped = told = false } }
      turn = stuck ? Math.min(.5, (stuck - from) / TURN) : (m.t - from) / TURN
      if (!stuck && turn > .31 && !hopped) { hopped = true; pill.word.glyphs.forEach((g, i) => m.after(i * 9, () => pill.word.hop(g, 9.5, 360))) }
      if (turn >= .7 && !told) { told = true; left--; count() }
      if (turn >= 1) { from += TURN; hopped = told = false; turn -= 1 }
      if (state === 'count') m.keep(60)
    }
    const a = (turn + .5) * Math.PI * 2, f = clamp(fold.x), half = pill.w.x / 2 - 15, dip = state === 'count' ? (sag = Math.cos(a) * DIP) : sag, near = Math.sin(a) >= 0
    const edge = pill.word.width / 2 - 13 + 26 + dash.x, p = between(rope(half, calm.matches ? 0 : dip * (1 - f)), arrow(edge - 6), smooth(f)), d = path(p)
    line.setAttribute('d', d); rear.setAttribute('d', d); const v = calm.matches ? f : 1
    line.style.opacity = String((state === 'count' && !near ? 0 : v) * clamp(shown.x)); rear.style.opacity = String(state === 'count' && !near && !calm.matches ? 1 : 0)
    bar.setAttribute('d', `M${(edge + 6.5).toFixed(2)} -7.5V7.5`); bar.style.opacity = String(clamp(end.x) * clamp(shown.x))
    const off = state === 'ready' ? -13 : 0
    slide.set(off); pill.draw((_, i) => ({ x: slide.x, y: snag.x * (i % 2 ? .7 : -.35), r: snag.x * .03 * (i % 2 ? 1 : -1) }), `translateX(${(snag.x * .4).toFixed(2)}px)`)
  }
  const slide = m.spring(0, .44, .14)
  draw(); return { m, stop() { wait(); unsee(); m.stop(); pill.stop() } }
}
