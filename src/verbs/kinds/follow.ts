import { clamp, lerp, Motion } from '../../lib/motion'
import { calm, Pill, type Verb } from '../pill'

/** The two o's are eyes. They glance at you when you come near; once you press Follow, they do. */
export function follow(host: HTMLElement): Verb {
  const m: Motion = new Motion(() => draw()), eyes: { lid: SVGGElement; pupil: SVGCircleElement }[] = []
  const pill = new Pill(m, host, 'ink', 'Follow', 34, (ch, el) => {
    if (ch !== 'o') return
    el.classList.add('eye'); el.innerHTML = 'o<svg viewBox="-12 -12 24 24"><g><circle r="8.8"/><circle class="pupil" r="4.2"/></g></svg>'
    if (eyes.length < 2) eyes.push({ lid: el.querySelector('g')!, pupil: el.querySelector('.pupil')! })
  }, { o: 2.6 })
  const gx = m.spring(0, .26, .1), gy = m.spring(0, .26, .1), lid = m.spring(1, .16), wide = m.spring(1, .4, .3), nod = m.spring(0, .5, .35)
  let on = false, near = false, far = 0, last = [0, 0], aim = [0, 0], sad = false, away = () => {}
  const blink = (ms = 70) => { lid.feel(.1).set(.08); m.after(ms, () => lid.feel(.24, .1).set(1)) }
  const look = () => { gx.feel(.26, .1).set(aim[0]); gy.feel(.26, .1).set(aim[1]) }
  const rest = () => { gx.feel(.5).set(0); gy.feel(.5).set(0) }
  pill.on('pointermove', (e) => {
    if (e.pointerType === 'touch') return; const r = pill.el.getBoundingClientRect(), dx = e.clientX - r.x - r.width / 2, dy = e.clientY - r.y - r.height / 2, d = Math.hypot(dx, dy)
    const was = near; near = d < 150
    if (!on && !near) { if (was) { rest(); wide.set(1) } return }
    if (near && !was && !on) { blink(50); wide.set(1.1) }
    const k = Math.min(1, d / 60) * 3.9 / (d || 1); aim = [dx * k, dy * k]; if (!sad) look()
    /* Eyes blink after a long look around, never on a timer. */
    far += Math.hypot(e.clientX - last[0], e.clientY - last[1]); last = [e.clientX, e.clientY]; if (far > 2600) { far = 0; blink() }
  }, window)
  pill.on('click', () => {
    on = !on; sad = !on; away(); pill.el.setAttribute('aria-pressed', String(on))
    if (on) {
      blink(190); wide.feel(.5, .45).set(1.28); nod.kick(-150); away = m.after(900, () => wide.set(1.06)); pill.tone('white'); pill.say('Following', { aria: 'Follow' })
    } else {
      /* Being unfollowed: eyes down, a slow blink, then back to normal. */
      wide.feel(.4).set(.86); gx.set(0); gy.feel(.4).set(4.6); pill.tone('ink'); pill.say('Follow', { aria: 'Follow' }); away = m.after(620, () => { blink(140); sad = false; near ? look() : rest(); wide.set(near ? 1.1 : 1) })
    }
  })
  pill.el.setAttribute('aria-pressed', 'false')
  function draw() {
    for (const { lid: g, pupil } of eyes) {
      g.setAttribute('transform', `translate(0 ${((1 - clamp(lid.x)) * 1.5).toFixed(2)}) scale(${lerp(1.1, 1, clamp(lid.x)).toFixed(3)} ${Math.max(.15, lid.x).toFixed(3)})`)
      pupil.setAttribute('r', (4.2 * wide.x).toFixed(2)); pupil.setAttribute('cx', gx.x.toFixed(2)); pupil.setAttribute('cy', gy.x.toFixed(2))
    }
    pill.draw((g, i) => ({ y: g.ch === 'o' && !calm.matches ? nod.x * 1.4 : nod.x * (1 - i * .06) }))
  }
  draw(); return { m, stop() { m.stop(); pill.stop() } }
}
