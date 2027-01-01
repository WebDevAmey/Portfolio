import { clamp, lerp, Motion } from '../../lib/motion'
import { calm, Pill, seen, type Verb } from '../pill'
import { voice } from '../rope'

/** The word is the level meter. Mute it and the letters are pressed flat; keep talking and it tells you. */
export function mute(host: HTMLElement): Verb {
  const m: Motion = new Motion(() => draw()), pill = new Pill(m, host, 'white', 'Mute', 40)
  const loud = m.spring(1, .3), flat = Array.from({ length: 4 }, () => m.spring(1, .22)), no = m.spring(0, .5, .62), level = Array.from({ length: 16 }, () => 0)
  let on = false, eye = false, run: (() => void)[] = []
  const at = (ms: number, f: () => void) => run.push(m.after(ms, f))
  const unsee = seen(host, (v) => { eye = v; m.wake() })
  pill.on('click', () => {
    run.forEach((f) => f()); run = []; on = !on; pill.el.setAttribute('aria-pressed', String(on))
    if (on) {
      loud.feel(.16).set(0); if (!calm.matches) flat.forEach((s, i) => at(i * 34, () => s.feel(.17).set(.09))); at(calm.matches ? 0 : 400, () => { flat.forEach((s, i) => at(i * 26, () => s.feel(.36, .22).set(1))); pill.tone('quiet'); pill.say('Muted', { aria: 'Mute' }) })
      at(3000, () => { pill.say('You’re on mute', { aria: 'Mute' }); no.kick(150) }); at(5400, () => { pill.say('Unmute', { aria: 'Mute' }) })
    } else { flat.forEach((s) => s.feel(.3, .3).set(1)); pill.tone('white'); pill.say('Mute', { aria: 'Mute' }); at(180, () => loud.feel(.4, .2).set(1)) }
  })
  pill.el.setAttribute('aria-pressed', 'false')
  function draw() {
    const live = !on && eye && !calm.matches; if (live) m.keep(60)
    pill.draw((_, i) => {
      const to = live ? voice(m.t, i) * loud.x : 0; level[i] += (to - level[i]) * (to > level[i] ? .3 : .13)
      return { sy: lerp(1, 1.62, clamp(level[i])) * Math.max(.07, flat[Math.min(3, i)].x) }
    }, `translateX(${no.x.toFixed(2)}px)`)
  }
  draw(); return { m, stop() { unsee(); m.stop(); pill.stop() } }
}
