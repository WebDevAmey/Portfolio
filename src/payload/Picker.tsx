import { motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { STOPS, type Route } from './load'
import { OUTLINE } from './outline'
import { CITIES, journey, PICK, shortest, way, YARD, type Towns, type V } from './world'

/** Give a stop another city. If somebody else already has it, the two change places. */
export const swapped = (towns: Towns, stop: number, city: number): Towns => towns.map((t, i) => (i === stop ? city : t === city ? towns[stop] : t))

// The map on paper: longitude is narrowed so the country keeps its shape.
const X0 = 67.6, Y0 = 37.4, SX = 0.93, W = 28.2, H = 30.4, flat = (lon: number, lat: number): [number, number] => [(lon - X0) * SX, Y0 - lat]
const LAND = `M${Array.from({ length: OUTLINE.length / 2 }, (_, i) => flat(OUTLINE[i * 2], OUTLINE[i * 2 + 1]).map((n) => n.toFixed(2)).join(' ')).join('L')}Z`
const trace = (line: V[]) => `M${line.filter((_, i) => i % 4 === 0 || i === line.length - 1).map((p) => flat((Math.atan2(p[0], p[2]) * 180) / Math.PI, (Math.asin(p[1]) * 180) / Math.PI).map((n) => n.toFixed(2)).join(' ')).join('L')}`
/** Names that sit left of their dot, and small nudges where two cities are close together. */
const LEFT = new Set(['Jaipur', 'Bengaluru']), NUDGE: Record<string, number> = { Delhi: -6, Agra: 6 }

/** Choose a city on a small map. Pointing at one shows the round it would make. */
export function Picker({ stop, towns, order, at, room, onPick, onClose }: { stop: number; towns: Towns; order: Route; at: number; room: number; onPick: (city: number) => void; onClose: (back: boolean) => void }) {
  const [over, setOver] = useState<number | null>(null), box = useRef<HTMLDivElement>(null), wide = Math.min(332, room), left = Math.max(0, Math.min(room - wide, at - wide / 2))
  const want = over === null ? towns : swapped(towns, stop, over), round = useMemo(() => { const route = shortest(want, order); return { route, ...journey(want, route) } }, [want.join(), order]), was = useMemo(() => journey(towns, order).km, [towns, order]), more = Math.round(round.km - was) // eslint-disable-line
  const close = useRef(onClose); close.current = onClose
  useEffect(() => {
    box.current!.querySelector<HTMLElement>('[aria-pressed=true]')?.focus({ preventScroll: true })
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close.current(true) } }, out = (e: PointerEvent) => { const t = e.target as HTMLElement; if (!box.current?.contains(t) && !t.closest(`#stop-${stop}`)) close.current(false) }
    addEventListener('keydown', key, true); addEventListener('pointerdown', out, true); return () => { removeEventListener('keydown', key, true); removeEventListener('pointerdown', out, true) }
  }, [stop])
  return (
    <motion.div ref={box} className="picker" role="dialog" aria-label={`Where does the order for ${STOPS[stop].who} go?`} style={{ left, width: wide, transformOrigin: `${at - left}px 100%` }} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1, transition: { type: 'spring', visualDuration: 0.24, bounce: 0 } }} exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.12, ease: [0.23, 1, 0.32, 1] } }}
      onBlur={(e) => { if (e.relatedTarget && !box.current!.contains(e.relatedTarget)) onClose(false) }}>
      <h2>{STOPS[stop].name}</h2><p aria-live="polite">{Math.round(round.km).toLocaleString('en-GB')} km round{over !== null && over !== towns[stop] && more ? `, ${Math.abs(more).toLocaleString('en-GB')} km ${more > 0 ? 'longer' : 'shorter'}` : ''}</p>
      <div className="map" style={{ aspectRatio: `${W} / ${H}` }}>
        <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true"><path className="land" d={LAND} />{round.legs.map((l, i) => <path key={i} className="leg" data-stop={i < 4 ? i : undefined} d={trace(l.line)} />)}</svg>
        {CITIES.slice(0, PICK + 1).map((c, i) => { const [x, y] = flat(c.lon, c.lat), n = round.route.findIndex((r) => want[r] === i), place = { left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`, marginTop: NUDGE[c.name] ?? 0 }; if (i === YARD) return <span key={i} className="town yardtown" style={place}><i /><b>{c.name}</b></span>; const km = Math.round(way(YARD, i).km).toLocaleString('en-GB'), held = towns.indexOf(i); return (
          <button key={i} className="town" data-left={LEFT.has(c.name)} data-stop={n < 0 ? undefined : n} aria-pressed={towns[stop] === i} aria-label={`${c.name}, ${km} km from Mumbai by road${held >= 0 && held !== stop ? `. Swaps with ${STOPS[held].who}` : ''}`} style={place} onClick={() => onPick(i)} onPointerEnter={(e) => e.pointerType === 'mouse' && setOver(i)} onPointerLeave={() => setOver((o) => (o === i ? null : o))} onFocus={(e) => e.currentTarget.matches(':focus-visible') && setOver(i)} onBlur={() => setOver((o) => (o === i ? null : o))}><i>{n < 0 ? '' : n + 1}</i><b>{c.name}</b></button>) })}
      </div>
    </motion.div>)
}
