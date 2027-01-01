import { useEffect, useRef } from 'react'
import { box, outline, strokes, tip, trace, written, type Pen } from './sign'
const calm = matchMedia('(prefers-reduced-motion: reduce)'), pens = new Map<number, Pen>()
const pen = (thick: number) => { let p = pens.get(thick); if (!p) pens.set(thick, (p = trace(strokes[0], thick))); return p }
/** Writes Amey's name with a pen that lands, follows every bend, and lifts away. Change `run` to write it again. A `run` of 0 waits. */
export function Signature({ run, thick = 5.4, ms = 2100, onStep, onDone }: { run: number; thick?: number; ms?: number; onStep?: (u: number) => void; onDone?: () => void }) {
  const svg = useRef<SVGSVGElement>(null), hooks = useRef({ onStep, onDone }); hooks.current = { onStep, onDone }
  useEffect(() => {
    if (!run) return
    const p = pen(thick), line = svg.current!.querySelector<SVGPathElement>('.line')!, nib = svg.current!.querySelector<SVGGElement>('.nib')!, LAND = 340, LIFT = 460
    const whole = () => { line.setAttribute('d', outline(p, p.L)); nib.style.opacity = '0' }
    if (calm.matches) { whole(); hooks.current.onStep?.(1); hooks.current.onDone?.(); return }
    let raf = 0, t0 = 0, done = false; line.setAttribute('d', '')
    const at = (x: number, y: number, lift: number, turn: number, o: number) => { nib.setAttribute('transform', `translate(${(x + lift * 0.7).toFixed(2)} ${(y - lift).toFixed(2)}) rotate(${turn.toFixed(2)})`); nib.style.opacity = String(o) }
    const tick = (now: number) => {
      t0 ||= now; const t = now - t0, u = Math.min(1, Math.max(0, (t - LAND) / ms)), e = u + (Math.sin(2 * Math.PI * u) / (2 * Math.PI)) * -0.35, L = written(p, Math.min(1, e)), q = tip(p, L)
      line.setAttribute('d', outline(p, L)); hooks.current.onStep?.(u)
      const lean = 34 + (q.y - 70) * 0.09
      if (t < LAND) { const k = 1 - (1 - t / LAND) ** 3; at(q.x, q.y, 34 * (1 - k), lean + 8 * (1 - k), Math.min(1, t / 180)) }
      else if (u < 1) at(q.x, q.y, 0, lean, 1)
      else { if (!done) { done = true; hooks.current.onDone?.() } const k = Math.min(1, (t - LAND - ms) / LIFT), s = 1 - (1 - k) ** 3; at(q.x + 18 * s, q.y, 40 * s, lean + 12 * s, 1 - k); if (k === 1) return }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick); return () => { cancelAnimationFrame(raf); if (!done) whole() }
  }, [run, thick, ms])
  return (
    <svg ref={svg} className="signature" viewBox={box.join(' ')} aria-hidden="true">
      <path className="line" />
      <g className="nib" style={{ opacity: 0 }}><path d="M0 0L-5.2 -21H5.2Z" className="steel" /><path d="M0 -4V-15" className="slit" /><path d="M-5.2 -21H5.2L6.6 -30H-6.6Z" className="band" /><path d="M-6.6 -30H6.6L7.4 -92Q7.4 -100 0 -100Q-7.4 -100 -7.4 -92Z" className="barrel" /></g>
    </svg>
  )
}
