import { useImperativeHandle, useRef, type Ref } from 'react'
import { calm } from '../money/parts'

export type Dial = { set: (v: number) => void }
const TEN = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0]
/** A speed that turns like the wheels of a counter: the last digit runs on, and pulls the one before it round as it passes nine. It always comes to rest on a whole number. */
export function Speed({ ref }: { ref: Ref<Dial> }) {
  const tens = useRef<HTMLSpanElement>(null), units = useRef<HTMLSpanElement>(null), box = useRef<HTMLElement>(null), said = useRef<HTMLSpanElement>(null), s = useRef({ v: 0, to: 0, raf: 0, last: 0 })
  const paint = () => { const v = Math.max(0, s.current.v), u = v % 10, t = Math.floor(v / 10) + Math.max(0, u - 9), wide = Math.max(0, Math.min(1, v - 9)); units.current!.style.transform = `translateY(${(-u * 100) / 11}%)`; tens.current!.style.transform = `translateY(${(-(t % 10) * 100) / 11}%)`; box.current!.style.width = `${wide * 0.62}em`; box.current!.style.opacity = String(wide) }
  useImperativeHandle(ref, () => ({ set(v) {
    const c = s.current; v = Math.round(v); if (v === c.to) return; c.to = v; if (said.current) said.current.textContent = String(v); if (calm()) { c.v = v; return paint() } if (c.raf) return; c.last = performance.now()
    const go = (now: number) => { const dt = Math.min(0.04, (now - c.last) / 1000); c.last = now; c.v += (c.to - c.v) * (1 - Math.exp(-dt * 8)); if (Math.abs(c.to - c.v) < 0.01) { c.v = c.to; c.raf = 0 } else c.raf = requestAnimationFrame(go); paint() }; c.raf = requestAnimationFrame(go)
  } }))
  const wheel = (r: Ref<HTMLSpanElement>) => <span className="wheel"><span ref={r}>{TEN.map((n, i) => <i key={i}>{n}</i>)}</span></span>
  return <div className="speed"><span className="sr" ref={said}>0</span><span className="wheels" aria-hidden="true"><b ref={box}>{wheel(tens)}</b>{wheel(units)}</span><em>km/h</em></div>
}
