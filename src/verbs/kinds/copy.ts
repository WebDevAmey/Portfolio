import { clamp, Motion, type Spring } from '../../lib/motion'
import { calm, Pill, type Verb } from '../pill'

const AWAY = 80, SAID = ['Copied', 'Copied again', 'You have it']
/** It makes a copy of itself, compares the two for a moment, and takes the copy back in. */
export function copy(host: HTMLElement): Verb {
  const m: Motion = new Motion(() => draw()), pill = new Pill(m, host, 'white', 'Copy', 40), twins: { el: HTMLElement; d: Spring; home: boolean }[] = [], lead = m.spring(0, .38, .16), hit = m.spring(1, .32, .4)
  let times = 0, reset = () => {}
  pill.on('click', () => {
    void navigator.clipboard?.writeText(location.href).catch(() => {}); reset(); const text = SAID[Math.min(times++, 2)]
    pill.tell(text); if (calm.matches) pill.say(text, { aria: 'Copy' })
    else {
      const el = pill.el.cloneNode(true) as HTMLElement, box = document.createElement('div'); box.className = 'pill white twin'; box.setAttribute('aria-hidden', 'true'); box.append(...el.childNodes); box.style.width = `${pill.w.x}px`; host.prepend(box)
      const t = { el: box, d: m.spring(0, .38, .16), home: false }; twins.push(t); t.d.set(1); lead.feel(.38, .16).set(1)
      m.after(430, () => { t.home = true; t.d.feel(.26).set(0); if (!twins.some((o) => !o.home)) lead.feel(.26).set(0); m.after(150, () => { hit.kick(1.5); pill.say(text, { aria: 'Copy' }) }) })
    }
    reset = m.after(3000, () => { times = 0; pill.tell(''); pill.say('Copy') })
  })
  function draw() {
    const y = -lead.x * AWAY / 2; pill.draw(undefined, `translateY(${y.toFixed(2)}px) scale(${hit.x.toFixed(4)})`)
    for (const t of [...twins]) { if (t.home && t.d.x < .02) { t.el.remove(); m.drop(t.d); twins.splice(twins.indexOf(t), 1); continue } t.el.style.transform = `translateY(${(y + t.d.x * AWAY).toFixed(2)}px) scale(${(.96 + .04 * clamp(t.d.x * 2)).toFixed(4)})` }
  }
  draw(); return { m, stop() { m.stop(); pill.stop(); twins.forEach((t) => t.el.remove()) } }
}
