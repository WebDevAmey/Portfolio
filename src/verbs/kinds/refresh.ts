import { clamp, lerp, Motion, smooth } from '../../lib/motion'
import { calm, Pill, type Verb } from '../pill'
import { lap, rim } from '../rope'

const RUN = 2100, SMALL = .5
/** The label leaves the middle, runs laps around the inside edge while it loads, and comes back as the answer. */
export function refresh(host: HTMLElement): Verb {
  const m: Motion = new Motion(() => draw()), pill = new Pill(m, host, 'blue', 'Refresh', 40), out = Array.from({ length: 7 }, () => m.spring(0, .5, .06)), fade = m.spring(1, .2, 0, true)
  let from = -1, busy = false, back = () => {}
  pill.on('click', () => {
    if (busy) return; busy = true; back(); if (pill.word.text !== 'Refresh') pill.say('Refresh'); pill.name('Refresh'); pill.tell('Refreshing'); from = m.t; pill.el.setAttribute('aria-busy', 'true')
    if (calm.matches) fade.set(.45); else out.forEach((s, i) => m.after((6 - i) * 38, () => s.feel(.5, .04).set(1)))
    m.keep(RUN + 900)
    m.after(RUN, () => out.forEach((s, i) => m.after((6 - i) * 30, () => s.feel(.46, .1).set(0))))
    m.after(RUN + 330, () => { busy = false; from = -1; fade.set(1); pill.el.removeAttribute('aria-busy'); pill.say('Up to date', { aria: 'Refresh' }); pill.tell('Up to date'); back = m.after(2600, () => { if (!busy) pill.say('Refresh') }) })
  })
  function draw() {
    const w = pill.w.x - 26, h = 72 - 26, all = lap(w, h), t = from < 0 ? 0 : clamp((m.t - from - 120) / (RUN + 120)), s = all * 2 * lerp(smooth(t), t, .35)
    pill.draw((g, i) => {
      const o = calm.matches ? 0 : out[i]?.x ?? 0; if (Math.abs(o) < .001) return { o: fade.x }
      const p = rim(s + g.home * SMALL * 1.12, w, h), a = p.a > Math.PI * 1.5 ? p.a - Math.PI * 2 : p.a, k = clamp(o)
      return { x: (p.x - g.x.x) * o, y: p.y * o - Math.sin(k * Math.PI) * 3, r: a * (o > .96 ? 1 : k), s: lerp(1, SMALL, k) }
    })
  }
  draw(); return { m, stop() { m.stop(); pill.stop() } }
}
