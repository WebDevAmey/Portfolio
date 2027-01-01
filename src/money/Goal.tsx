import { useRef, useState } from 'react'
import { GOAL, monthlyFor, monthsTo, useAccount, usd } from './account'
import { Card, Num, Slide, Swap } from './parts'

const HAVE = GOAL.past[GOAL.past.length - 1], y = (c: number) => 100 - (c / GOAL.target) * 100, WAS = [0, ...GOAL.past].map((c, i) => `${i * 10},${y(c)}`).join(' '), NOW = GOAL.past.length * 10
/** The plot is 18 months wide: six already saved, then up to twelve more. The handle covers months 2 to 12. */
export function Goal() {
  const monthly = useAccount((s) => s.monthly), set = useAccount((s) => s.set), [live, setLive] = useState(false), n = monthsTo(monthly), will = useRef<SVGLineElement>(null), under = useRef<SVGPathElement>(null)
  const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + n); const name = d.toLocaleDateString('en-US', { month: 'long' }), year = String(d.getFullYear()), month = `${name} ${year}`
  const draw = (p: number) => { const x = NOW + (2 + p * 10) * 10; will.current!.setAttribute('x2', String(x)); under.current!.setAttribute('d', `M${NOW} ${y(HAVE)}L${x} 0V100H${NOW}Z`) }
  return (
    <Card name="goal" title={GOAL.name} meta={`${usd(HAVE)} of ${usd(GOAL.target)}`}>
      <p className="big"><Num value={monthly} text={usd(monthly)} live={live} /><small>a month</small></p>
      <p className="soft">Ready in <Swap id={month} live={live}>{name} {year}</Swap></p>
      <div className="path">
        <svg viewBox="0 0 180 100" preserveAspectRatio="none" aria-hidden><path ref={under} className="under" /><line className="aim" x2="180" /><polyline className="was" points={WAS} /><line ref={will} className="will" x1={NOW} y1={y(HAVE)} /></svg>
        <i className="now" style={{ top: `calc((100% - 1.9em) * ${y(HAVE) / 100})` }} /><em style={{ opacity: n < 4 ? 0 : 1 }}>Today</em>
        <Slide label="Month to be ready" value={n} min={2} max={12} step={1} text={`${month}, ${usd(monthly)} a month`} onPaint={draw} onChange={(v) => set({ monthly: monthlyFor(v) })} onLive={setLive}><i className="drop" /><i className="grip" /><em>{d.toLocaleDateString('en-US', { month: 'short' })}</em></Slide>
      </div>
    </Card>
  )
}
