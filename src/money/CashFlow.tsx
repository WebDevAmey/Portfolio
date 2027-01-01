import { animate, useMotionValue } from 'motion/react'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { PAST, PAY, totals, useAccount, usd } from './account'
import { Card, clamp, glide, Num, Swap } from './parts'

const NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], TOP = 610000
export function CashFlow() {
  const tx = useAccount((s) => s.tx), out = useMemo(() => Object.values(totals(tx)).reduce((a, b) => a + b), [tx])
  const months = [...PAST.map(([a, b]) => [a * 100, b * 100]), [PAY, out]], [pick, setPick] = useState(11), [over, setOver] = useState<number | null>(null), el = useRef<HTMLDivElement>(null)
  const m = over ?? pick, [i, o] = months[m], kept = i - o, at = (e: React.PointerEvent) => { const r = el.current!.getBoundingClientRect(); return clamp(Math.floor(((e.clientX - r.left) / r.width) * 12), 0, 11) }
  const lit = useRef<HTMLDivElement>(null), lane = useMotionValue(m)
  useLayoutEffect(() => { const show = (v: number) => { lit.current!.style.clipPath = `inset(0 ${((11 - v) / 12) * 100}% 0 ${(v / 12) * 100}% round .8em)` }; show(lane.get()); return lane.on('change', show) }, [lane])
  useLayoutEffect(() => { animate(lane, m, glide(0.3)) }, [m, lane])
  const bars = months.map(([a, b], k) => <div key={k} data-over={b > a} style={{ '--k': k } as React.CSSProperties}><span><i className="kept" style={{ height: `${(Math.abs(a - b) / TOP) * 100}%` }} /><i className="out" style={{ height: `${(Math.min(a, b) / TOP) * 100}%` }} /></span><em>{NAMES[k][0]}</em></div>)
  return (
    <Card name="flow" className="wide" title="Cash flow" meta="2026">
      <div className="split">
        <div className="side">
          <p className="big"><Num value={kept} text={`${kept < 0 ? '−' : ''}${usd(Math.abs(kept))}`} /></p>
          <p className="soft key"><i data-over={kept < 0} /><Swap quick id={String(m)}>{kept < 0 ? 'overspent' : 'kept'} in {NAMES[m]}</Swap></p>
          <dl><div><dt>In</dt><dd><Num value={i} text={usd(i)} /></dd></div><div><dt><i />Out</dt><dd><Num value={o} text={usd(o)} /></dd></div></dl>
        </div>
        <div ref={el} className="months" role="slider" tabIndex={0} aria-label="Month" aria-valuemin={1} aria-valuemax={12} aria-valuenow={m + 1} aria-valuetext={`${NAMES[m]}, ${usd(i)} in, ${usd(o)} out`}
          onPointerMove={(e) => { if (e.pointerType === 'mouse' && !e.buttons) setOver(at(e)); else if (e.buttons) setPick(at(e)) }} onPointerLeave={() => setOver(null)} onPointerDown={(e) => { setPick(at(e)); setOver(null) }}
          onKeyDown={(e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); setOver(null); setPick(clamp(pick + d, 0, 11)) } }}>
          <div className="set">{bars}</div>
          {/* The same year in full colour, seen only through the lane. */}
          <div className="set lit" ref={lit} aria-hidden>{bars}</div>
        </div>
      </div>
    </Card>
  )
}
