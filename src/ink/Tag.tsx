import { animate, motion, useMotionValue, useTransform } from 'motion/react'
import { useEffect, useRef, type PointerEvent } from 'react'
import { still, useLoop } from './lib'
import { tick } from './sound'
import type { Room } from './Stay'

const W = 260, H = 348, R = 26, IN = 13, STRING = 150
const seam = `M${W / 2} ${IN}H${W - IN - R}Q${W - IN} ${IN} ${W - IN} ${IN + R}V${H - IN - 16}Q${W - IN} ${H - IN} ${W - IN - 16} ${H - IN}H${IN + 16}Q${IN} ${H - IN} ${IN} ${H - IN - 16}V${IN + R}Q${IN} ${IN} ${IN + R} ${IN}Z`

/** The booking, sewn onto a room tag that hangs from its own thread. */
export function Tag({ room, dates, nights, total }: { room: Room; dates: string; nights: string; total: string }) {
  const swing = useRef<HTMLDivElement>(null), s = useRef({ a: still() ? 0 : 0.34, v: 0, hold: null as null | { off: number; x: number; y: number; moved: boolean }, want: 0 })
  const sewn = useMotionValue(still() ? 1 : 0), turn = useMotionValue(0), side = useRef(0)
  const at = useTransform(sewn, (v) => `${v * 100}%`), needle = useTransform(sewn, [0, 0.02, 0.97, 1], [0, 1, 1, 0])
  const wake = useLoop((dt) => {
    const q = s.current
    for (let i = 0; i < 4; i++) { const h = dt / 4; q.v += (q.hold ? (q.want - q.a) * 260 - q.v * 26 : -q.a * 21 - q.v * 0.95) * h; q.a += q.v * h }
    if (swing.current) swing.current.style.transform = `rotate(${q.a}rad)`
    return !!q.hold || Math.abs(q.a) > 0.0006 || Math.abs(q.v) > 0.0006
  })
  useEffect(() => {
    wake(); const a = animate(sewn, 1, { duration: still() ? 0 : 2.1, delay: still() ? 0 : 0.35, ease: [0.45, 0, 0.25, 1] })
    let last = 0; const off = sewn.on('change', (v) => { if (v - last > 0.045) { last = v; tick(2400, 0.02, 0.01) } })
    return () => { a.stop(); off() }
  }, [wake, sewn])
  const angle = (e: PointerEvent) => { const r = swing.current!.parentElement!.getBoundingClientRect(); return -Math.atan2(e.clientX - r.left - r.width / 2, Math.max(60, e.clientY - r.top + STRING)) }
  const down = (e: PointerEvent) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); s.current.hold = { off: s.current.a - angle(e), x: e.clientX, y: e.clientY, moved: false }; s.current.want = s.current.a; wake() }
  const move = (e: PointerEvent) => { const h = s.current.hold; if (h) { if (Math.hypot(e.clientX - h.x, e.clientY - h.y) > 5) h.moved = true; s.current.want = Math.max(-0.7, Math.min(0.7, angle(e) + h.off)) } else if (e.pointerType === 'mouse') { s.current.v += Math.max(-0.02, Math.min(0.02, -e.movementX * 0.0012)); wake() } }
  const flip = () => { side.current += 180; animate(turn, side.current, { type: 'spring', duration: still() ? 0 : 0.85, bounce: 0.18 }); s.current.v += 0.25; wake(); tick(620, 0.06, 0.03) }
  const up = () => { const h = s.current.hold; if (!h) return; s.current.hold = null; if (!h.moved) flip(); wake() }

  return (
    <div className="tg" style={{ width: W, height: H }}>
      <div className="tg-swing" ref={swing} style={{ transformOrigin: `50% ${-STRING}px` }}>
        <svg className="tg-string" width="60" height={STRING + 700} viewBox={`0 ${-STRING - 640} 60 ${STRING + 700}`} aria-hidden="true"><path d={`M30 ${-STRING - 640}V-24Q30-10 24 6T30 34Q38 22 34 6T31-24`} fill="none" stroke="var(--th)" strokeWidth="2.4" strokeLinecap="round" /></svg>
        <motion.button className="tg-card" style={{ rotateY: turn, transformPerspective: 1100 }} aria-label={`${room.name} room, ${nights}, ${dates}, ${total}. Turn over`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { s.current.hold = null }} onClick={(e) => { if (e.detail === 0) flip() }}>
          <span className="tg-face">
            <b>{room.name}</b><i>{dates}</i><em>{nights}<strong>{total}</strong></em>
          </span>
          <span className="tg-face tg-back"><b>Arriving</b><i>From 3 in the afternoon</i><b>Leaving</b><i>By 11 in the morning</i><b>Breakfast</b><i>{room.meal}</i></span>
          <svg className="tg-seam" width={W} height={H} aria-hidden="true"><mask id="tg-m"><motion.path d={seam} fill="none" stroke="#fff" strokeWidth="8" style={{ pathLength: sewn }} /></mask><path d={seam} fill="none" stroke="rgb(0 0 0/.35)" strokeWidth="2.6" strokeLinecap="round" strokeDasharray="8 6.5" mask="url(#tg-m)" transform="translate(0 1.4)" /><path d={seam} fill="none" stroke="var(--pale)" strokeWidth="2.6" strokeLinecap="round" strokeDasharray="8 6.5" mask="url(#tg-m)" /></svg>
          <motion.span className="tg-needle" style={{ offsetPath: `path("${seam}")`, offsetDistance: at, opacity: needle }}><svg width="50" height="8" viewBox="-48 -4 50 8"><path d="M0 0C-12-1.4-30-2.6-46-2.6a2.6 2.6 0 0 0 0 5.2C-30 2.6-12 1.4 0 0Z" fill="url(#st-steel)" stroke="#5b6065" strokeWidth=".4" /></svg></motion.span>
        </motion.button>
      </div>
    </div>
  )
}
