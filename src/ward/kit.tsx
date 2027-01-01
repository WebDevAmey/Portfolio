import { useEffect, useRef, useState, type ReactNode } from 'react'
import { isOn, noise, tone } from '../touch/sound'
export { Act, Goo, Num, Spring, Swap, Tick, bayer, blend, buzz, calm, clamp, css, mix, rgb, smooth, useCanvas, useLoop, type RGB } from '../blocks/kit'
export { isOn, setOn } from '../touch/sound'
import { calm, rgb } from '../blocks/kit'
let paused = false
export const setPaused = (v: boolean) => { paused = v }
/** True when nothing should move by itself: the visitor paused the page, or their system asks for less motion. */
export const still = () => paused || calm()
export const held = () => paused

export const SAFE = rgb('#2438ea'), RISK = rgb('#f2431b'), INK = rgb('#0d1018'), REST = rgb('#cfd4df'), WELL = rgb('#eceef4'), WHITE = rgb('#ffffff')
/** Short dry sounds, all from one small box of parts. */
export const snd = {
  tick: (p = 1) => tone(1500 * p, 1100 * p, .035, .05),
  key: () => { noise(2600, 1.2, .03, .1); tone(240, 170, .05, .1) },
  thock: () => { tone(190, 90, .12, .34); noise(900, .8, .05, .16) },
  slam: () => { tone(130, 52, .2, .5); noise(420, .7, .09, .3) },
  snip: () => { noise(5200, 2.4, .035, .26); noise(3400, 2, .05, .22, .045) },
  /** A handful of sand let go in the wind. */
  dust: () => { noise(2600, .5, .55, .13); noise(900, .6, .3, .1, .05); tone(210, 90, .3, .1) },
  found: () => { tone(420, 330, .13, .16, 0, 'triangle'); tone(420, 300, .16, .12, .11, 'triangle') },
  good: () => { tone(660, 662, .22, .11); tone(990, 992, .34, .1, .07); tone(1320, 1322, .5, .07, .14) },
  bad: () => { tone(200, 150, .12, .22, 0, 'triangle'); tone(170, 120, .18, .2, .1, 'triangle') },
  hum: () => { tone(110, 320, .5, .1); noise(700, .6, .5, .05) },
  down: () => { tone(320, 100, .4, .12) },
}
export { isOn as soundOn }
export const silent = () => !isOn()

export function Card({ name, title, meta, children, ...rest }: { name: string; title: string; meta?: ReactNode; children: ReactNode } & Omit<React.HTMLAttributes<HTMLElement>, 'title'>) {
  return <section className={`card ${name}`} aria-label={title} {...rest}><header><h2>{title}</h2>{meta !== undefined && <div className="soft">{meta}</div>}</header>{children}</section>
}
/** Pointer position over an element, kept in a ref so that moving never renders. */
export const spot = (e: { clientX: number; clientY: number; currentTarget: EventTarget }) => { const b = (e.currentTarget as Element).getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top, w: b.width, h: b.height } }
export function useAfter() {
  const all = useRef(new Set<ReturnType<typeof setTimeout>>())
  useEffect(() => { const a = all.current; return () => { a.forEach(clearTimeout); a.clear() } }, [])
  return (ms: number, fn: () => void) => { const t = setTimeout(() => { all.current.delete(t); fn() }, ms); all.current.add(t); return t }
}
export function useSeen(ref: React.RefObject<Element | null>) { const [seen, set] = useState(false); useEffect(() => { const o = new IntersectionObserver(([e]) => set(e.isIntersecting)); o.observe(ref.current!); return () => o.disconnect() }, [ref]); return seen }
/** A number that changes many times a second: no rolling, and every digit keeps its own place so nothing shakes. */
export const Live = ({ text, unit }: { text: string; unit?: string }) => <span className="live"><span className="sr">{text} {unit}</span><span aria-hidden>{[...text].map((c, i) => <i key={text.length - i} data-sep={c === ','}>{c}</i>)}{unit && <small>{unit}</small>}</span></span>
