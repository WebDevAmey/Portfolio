import { Check } from '@phosphor-icons/react'
import { motion } from 'motion/react'
import { useEffect, useRef } from 'react'
import { BOXES, STOPS } from './load'

/** Proof of delivery for one stop: what arrived, when, and the road it came by. It keeps clear of the board on its left. */
export function Slip({ stop, city, at, km, via, x, room, clear, onClose }: { stop: number; city: string; at: string; km: string; via: string; x: number; room: number; clear: number; onClose: (back: boolean) => void }) {
  const box = useRef<HTMLDivElement>(null), wide = Math.min(300, room), left = Math.max(clear, Math.min(room - wide, x - 40)), mine = BOXES.filter((b) => b.stop === stop), close = useRef(onClose); close.current = onClose
  useEffect(() => {
    box.current!.focus({ preventScroll: true })
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close.current(true) } }, out = (e: PointerEvent) => { const t = e.target as HTMLElement; if (!box.current?.contains(t) && !t.closest('.route')) close.current(false) }
    addEventListener('keydown', key, true); addEventListener('pointerdown', out, true); return () => { removeEventListener('keydown', key, true); removeEventListener('pointerdown', out, true) }
  }, [])
  return (
    <motion.div ref={box} tabIndex={-1} className="picker slip" role="dialog" aria-label={`Delivery slip, ${city}`} style={{ left, width: wide, transformOrigin: `${x - left}px 100%` }} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1, transition: { type: 'spring', visualDuration: 0.24, bounce: 0 } }} exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.12, ease: [0.23, 1, 0.32, 1] } }}>
      <h2>{STOPS[stop].name}, {city}</h2><p>Delivered {at}</p>
      <ul>{mine.map((b) => <li key={b.id}><Check size={13} weight="bold" aria-hidden="true" /><span>{b.name}</span><b>{b.kg} kg</b></li>)}</ul>
      <p className="by">{km} km from Mumbai{via && `, by way of ${via}`}</p>
    </motion.div>)
}
