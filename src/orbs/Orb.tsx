import { useEffect, useRef, type CSSProperties } from 'react'
import { SPAN, theStage, type Kind, type Orb as Live } from './engine'

/** A loader. `<Orb kind="saturn" size={24} />` beside a label, or larger on its own. `label` is read out; leave it empty when text next to it already says so. */
export function Orb({ kind, size = 24, label = '', delay = 0, className = '' }: { kind: Kind; size?: number | string; label?: string; delay?: number; className?: string }) {
  const at = useRef<HTMLSpanElement>(null), pic = useRef<HTMLCanvasElement>(null), live = useRef<Live>(null), first = useRef({ kind, delay })
  useEffect(() => { const o = theStage().add(pic.current!, first.current.kind, first.current.delay); live.current = o; return () => o.remove() }, [])
  useEffect(() => { if (live.current && live.current.kind !== kind) { live.current.kind = kind; live.current.wait = delay * 0.7; theStage().wake() } }, [kind, delay])
  const where = (e: React.PointerEvent) => { const r = at.current!.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: ((e.clientY - r.top) / r.height) * 2 - 1 } }
  const move = (e: React.PointerEvent) => { if (e.pointerType !== 'touch' && live.current) live.current.hand = where(e) }
  const down = (e: React.PointerEvent) => { const p = where(e); live.current?.tap(p.x, p.y) }
  const d = typeof size === 'number' ? `${size}px` : size
  return (
    <span ref={at} className={`orb ${className}`} style={{ '--d': d } as CSSProperties} onPointerMove={move} onPointerDown={down} onPointerLeave={() => live.current && (live.current.hand = null)} {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>
      <canvas ref={pic} style={{ width: `calc(var(--d) * ${SPAN})`, height: `calc(var(--d) * ${SPAN})` }} />
    </span>
  )
}
