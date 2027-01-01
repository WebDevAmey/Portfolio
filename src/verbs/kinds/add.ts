import { $, clamp, lerp, Motion, Roll } from '../../lib/motion'
import { calm, Pill, svg, type Verb } from '../pill'

const OPEN = 184, SIDE = OPEN / 2 - 36, MAX = 9
/** The plus splits in two: its crossbar slides across to become the minus, and the count appears in the gap. */
export function add(host: HTMLElement): Verb {
  const m: Motion = new Motion(() => draw()), pill = new Pill(m, host, 'orange', 'Add to bag', 36)
  const set = document.createElement('div'); set.className = 'steps'; set.setAttribute('role', 'group'); set.setAttribute('aria-label', 'Quantity'); set.innerHTML = '<button type="button" aria-label="One less"></button><span class="count"></span><button type="button" aria-label="One more"></button><span class="sr" role="status"></span>'; host.append(set)
  const [less, more] = set.querySelectorAll('button'), count = $(set, '.count'), said = $(set, '.sr'), roll = new Roll(m, count, [{ faces: '0123456789' }], .42)
  const art = svg(set, 'signs', '<path class="minus"/><path class="across"/><path class="down"/>'), [minus, across, down] = art.querySelectorAll('path')
  const open = m.spring(0, .46, .14), spin = m.spring(0, .5, .1), lean = m.spring(0, .34, .4), jab = [m.spring(1, .3, .4), m.spring(1, .3, .4)], num = m.spring(0, .26, 0, true), no = m.spring(0, .42, .6)
  const closed = pill.word.width + 36 * 2 + 34; let n = 0; pill.w.jump(closed)
  const show = () => { const on = n > 0; set.inert = !on; pill.el.inert = on; pill.el.style.pointerEvents = on ? 'none' : ''; host.classList.toggle('open', on) }
  const go = (to: number, side: number) => {
    if (to > MAX) { no.kick(170); said.textContent = 'Nine is the most'; return }
    const was = n; n = to; said.textContent = n ? `${n} in bag` : 'Removed from bag'; jab[side].x = calm.matches ? 1 : .82; m.wake()
    if (n) { roll.set([n], n >= was, !was); lean.kick(side ? 60 : -60) }
    if (!was) { pill.word.glyphs.forEach((g) => g.o.feel(.14).set(0)); open.set(1); spin.set(1); pill.w.set(OPEN); m.after(190, () => n && num.set(1)); show(); more.focus({ preventScroll: true }) }
    if (!n) { num.set(0); open.set(0); spin.set(0); pill.w.set(closed); m.after(130, () => { if (!n) pill.word.glyphs.forEach((g, i) => m.after(i * 12, () => !n && g.o.feel(.24).set(1))) }); show(); pill.el.focus({ preventScroll: true }) }
  }
  pill.on('click', () => go(1, 1)); pill.on('click', () => go(n + 1, 1), more); pill.on('click', () => go(n - 1, 0), less); show()
  for (const b of [less, more]) { pill.on('pointerdown', () => pill.press.feel(.14).set(.975), b); for (const t of ['pointerup', 'pointerleave', 'pointercancel']) pill.on(t, () => pill.press.feel(.34, .3).set(1), b) }
  function draw() {
    const k = open.x, x = lerp(pill.word.width / 2 + 17 - 9, SIDE, k), gap = clamp(k), move = `translateX(${(lean.x + no.x).toFixed(2)}px)`
    pill.draw(() => ({ x: -17 }), move); set.style.transform = `${move} scale(${pill.press.x.toFixed(4)})`; roll.draw()
    const plus = `translate(${x.toFixed(2)} 0) scale(${jab[1].x.toFixed(3)}) rotate(${(spin.x * 180).toFixed(2)})`
    across.setAttribute('transform', plus); down.setAttribute('transform', plus)
    minus.setAttribute('transform', `translate(${lerp(x, -SIDE, gap).toFixed(2)} 0) scale(${jab[0].x.toFixed(3)})`); minus.style.opacity = k > .01 ? '1' : '0'
    /* While it crosses, the bar stretches like a drop pulling away. */
    const long = 7.5 + Math.sin(gap * Math.PI) * 10; minus.setAttribute('d', `M${(-long).toFixed(2)} 0H7.5`)
    count.style.opacity = String(clamp(num.x)); count.style.transform = `translate(-50%,-50%) scale(${lerp(.86, 1, clamp(num.x)).toFixed(3)})`; count.style.filter = num.x < .98 ? `blur(${((1 - clamp(num.x)) * 3).toFixed(2)}px)` : ''
  }
  across.setAttribute('d', 'M-7.5 0H7.5'); down.setAttribute('d', 'M0 -7.5V7.5')
  draw(); return { m, stop() { m.stop(); pill.stop(); set.remove() } }
}
