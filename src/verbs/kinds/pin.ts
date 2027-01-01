import { clamp, lerp, Motion } from '../../lib/motion'
import { calm, Pill, type Verb } from '../pill'

const DOT = -13.2, RISE = 72 / 2 + DOT, TILT = 5.2
/** The dot of the i is the pin. Pressed in, the button hangs from it and swings. */
export function pin(host: HTMLElement): Verb {
  const m: Motion = new Motion(() => draw()), pill = new Pill(m, host, 'white', 'Pin', 40, (ch, el) => { if (ch === 'i') el.textContent = 'ı' }, { i: 1.6 })
  const dot = document.createElement('i'); dot.className = 'head'; host.append(dot)
  const lift = m.spring(0, .3, .25), head = m.spring(1, .3, .3), swing = m.spring(0, 1.15, .72), drop = m.spring(0, .4, .3)
  let on = false, over = false, x0 = 0
  const hover = () => lift.feel(.34, .3).set(on ? 0 : over ? 5 : 0)
  pill.on('pointerenter', (e) => { if (e.pointerType === 'touch') return; over = true; x0 = e.clientX; hover() })
  pill.on('pointerleave', () => { over = false; hover() })
  /* Once it hangs, brushing past sets it swinging. */
  pill.on('pointermove', (e) => { if (on && e.pointerType !== 'touch') swing.kick(clamp((x0 - e.clientX) * .9, -14, 14)); x0 = e.clientX })
  pill.on('pointerdown', () => { if (!on) lift.feel(.16).set(13) })
  pill.on('click', () => {
    on = !on; pill.el.setAttribute('aria-pressed', String(on))
    if (on) {
      lift.feel(.13).set(-1.5); head.feel(.36, .35).set(1.55); m.after(70, () => { if (!on) return; pill.press.kick(-1.6); swing.feel(1.15, .72).set(TILT); swing.kick(46) }); m.after(130, () => lift.feel(.3, .3).set(0)); pill.say('Pinned', { aria: 'Pin' })
    } else {
      lift.feel(.2).set(17); head.feel(.3).set(1); swing.feel(.42, .34).set(0); drop.kick(150); m.after(230, () => hover()); pill.say('Pin', { aria: 'Pin' })
    }
  })
  pill.el.setAttribute('aria-pressed', 'false')
  function draw() {
    const i = pill.word.glyphs[1], x = i.x.x, w = pill.w.x, a = calm.matches ? 0 : swing.x
    pill.el.style.transformOrigin = `${(w / 2 + x).toFixed(2)}px ${RISE}px`; pill.draw(undefined, `translateY(${drop.x.toFixed(2)}px) rotate(${a.toFixed(3)}deg)`)
    dot.style.transform = `translate(${x.toFixed(2)}px,${(DOT - lift.x + drop.x * clamp(1 - (head.x - 1))).toFixed(2)}px) scale(${head.x.toFixed(3)})`
    const up = clamp(lift.x / 13); dot.style.boxShadow = `inset 0 -1px 1px rgb(120 0 0/.18),0 ${lerp(.4, 5, up).toFixed(2)}px ${lerp(.8, 5, up).toFixed(2)}px rgb(90 10 10/${lerp(on ? .34 : 0, .26, up).toFixed(3)})`
  }
  draw(); return { m, stop() { m.stop(); pill.stop(); dot.remove() } }
}
