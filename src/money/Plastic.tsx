import { useState } from 'react'
import { useAccount, usd } from './account'
import { Num, Slide } from './parts'

const MAX = 200000
/** The card is drawn twice, light and frozen. Freezing opens the dark one from the switch, so every word is crisp on both sides of the edge. */
export function Plastic() {
  const limit = useAccount((s) => s.limit), used = useAccount((s) => s.used), frozen = useAccount((s) => s.frozen), set = useAccount((s) => s.set), [live, setLive] = useState(false), left = limit - used
  const face = (dark: boolean) => <>
    <header><h2>Card <span>4821</span></h2><label className="soft">Freeze<button className="switch" role="switch" aria-checked={frozen} aria-label="Freeze card" onClick={() => set({ frozen: !frozen })}><i /></button></label></header>
    <p className="big"><Num value={left} text={usd(left)} live={live} /></p>
    <p className="soft">{dark ? 'Frozen. No payments go through' : 'left to spend this month'}</p>
    <div className="row end"><span>Spent <b><Num value={used} text={usd(used)} /></b></span><span>Limit <b><Num value={limit} text={usd(limit)} live={live} /></b></span></div>
    <Slide label="Monthly limit" value={limit} min={0} max={MAX} step={5000} floor={used} text={usd(limit)} disabled={frozen} onChange={(v) => set({ limit: v })} onLive={setLive} className="bar"><i className="left" /><i className="used" /><i className="thumb" data-low={left < MAX * 0.06} /></Slide>
  </>
  return (
    <section className="card plastic" aria-label="Card" data-frozen={frozen}>
      {face(false)}<div className="dark" aria-hidden inert>{face(true)}</div><p className="sr" role="status">{frozen ? 'Card frozen. No payments go through' : ''}</p>
    </section>
  )
}
