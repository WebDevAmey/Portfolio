import { Motion } from '../../lib/motion'
import { calm, Pill, type Verb } from '../pill'

/** The letters put themselves in order, one honest swap at a time. */
export function sort(host: HTMLElement): Verb {
  const m: Motion = new Motion(() => pill.draw((g) => ({ r: g.hop ? turn(g) : 0 }))), pill = new Pill(m, host, 'white', 'Sort', 40)
  const turn = (g: { hop?: { at: number; ms: number; up: number } }) => { const t = Math.min(1, (m.t - g.hop!.at) / g.hop!.ms); return Math.sin(t * Math.PI * 2) * -.1 * Math.sign(g.hop!.up) }
  let state = 0, run: (() => void)[] = []
  const at = (ms: number, f: () => void) => run.push(m.after(calm.matches ? 0 : ms, f))
  /** One swap: the named letters jump while the rest slide along underneath. */
  const swap = (to: string, up: Record<string, number>, ms = 300) => { for (const g of pill.word.glyphs) { g.x.feel(.3, .06); if (up[g.ch] && !calm.matches) pill.word.hop(g, up[g.ch], ms) } pill.word.set(to, { cross: true }) }
  const settle = () => { for (const g of pill.word.glyphs) g.x.feel(.42, .12) }
  pill.on('click', () => {
    run.forEach((f) => f()); run = []; state = state === 1 ? 2 : state === 2 ? 0 : 1; pill.tell(['Not sorted', 'Sorted A to Z', 'Sorted Z to A'][state])
    if (state === 1) {
      pill.name('Sort, A to Z'); if (pill.word.text !== 'Sort') { settle(); pill.say('A to Z', { cross: true, aria: 'Sort, A to Z' }); return }
      swap('oSrt', { S: 17 }); at(250, () => swap('orSt', { S: 17 })); at(860, () => { settle(); pill.say('A to Z', { aria: 'Sort, A to Z' }) })
    } else if (state === 2) { settle(); swap('Z to A', { A: 19, Z: -17 }, 400); pill.say('Z to A', { aria: 'Sort, Z to A' }) } else { settle(); pill.say('Sort') }
  })
  pill.draw(); return { m, stop() { m.stop(); pill.stop() } }
}
