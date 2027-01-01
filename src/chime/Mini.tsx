import { memo, useEffect, useRef } from 'react'
import { NOTES, Sand } from './plate'
import type { Ring } from './apps'
const TINT = { glass: ['#f6c263', '#c98f2e'], brass: ['#231a1c', '#3a2c2a'], wood: ['#f7ecd6', '#cdbfa4'] }
/** A small plate with its own sand. It shakes into a new figure when its tone changes, and trembles when its alert rings. */
export const Mini = memo(({ ring, shake = 0, size = 32 }: { ring: Ring; shake?: number; size?: number }) => {
  const el = useRef<HTMLCanvasElement>(null), m = useRef({ sand: null as null | Sand, loud: 0, frame: 0, then: 0, kind: '' }).current
  useEffect(() => {
    const c = el.current!, g = c.getContext('2d')!, d = Math.min(3, devicePixelRatio || 1), first = !m.sand, calm = matchMedia('(prefers-reduced-motion: reduce)').matches; const px = Math.round(size * d); if (c.width !== px) c.width = c.height = px
    const s = (m.sand ??= new Sand(size > 40 ? 900 : 420)), n = NOTES[ring.note]; s.shape(n, n, 0, ring.mix, 0)
    const draw = () => { g.clearRect(0, 0, c.width, c.height); const w = size * d, p = Math.max(1, d * 0.62); for (let k = 0; k < s.at.length; k += 4) { g.fillStyle = TINT[ring.kind][s.at[k + 3] > 0.6 ? 1 : 0]; g.fillRect((0.05 + s.at[k] * 0.9) * w - p / 2, (0.05 + s.at[k + 1] * 0.9) * w - p / 2, p, p) } }
    if (first || m.kind !== ring.kind) { s.sprinkle(true); draw() }
    m.kind = ring.kind
    if (first || calm) { for (let i = 0; i < 160; i++) s.step(1 / 60, 1); draw(); return }
    m.loud = 1; m.then = 0
    const tick = (t: number) => { const dt = Math.min(0.034, (t - (m.then || t - 16)) / 1000); m.then = t; s.step(dt, m.loud, m.loud > 0.7 ? 0.5 : 0.1); m.loud *= Math.exp(-dt * 2.4); draw(); m.frame = m.loud > 0.03 ? requestAnimationFrame(tick) : 0 }
    cancelAnimationFrame(m.frame); m.frame = requestAnimationFrame(tick); return () => cancelAnimationFrame(m.frame)
  }, [m, ring, shake, size])
  return <span className="ch-mini" data-kind={ring.kind} style={{ width: size, height: size }} aria-hidden="true"><canvas ref={el} /></span>
})
