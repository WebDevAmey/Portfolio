import { useState } from 'react'
import { billsLeft, daily, free, GOAL, PAYDAY, useAccount, usd } from './account'
import { Card, Num, Slide, Swap } from './parts'

export function Safe() {
  const left = useAccount(free), bills = useAccount((s) => billsLeft(s.bills)), balance = useAccount((s) => s.balance), monthly = useAccount((s) => s.monthly), [spend, setSpend] = useState(0), [live, setLive] = useState(false)
  const max = Math.max(1000, Math.floor(left / 1000) * 1000), what = Math.min(spend, max), day = daily(left - what), mood = day >= 4500 ? 'ok' : day >= 2000 ? 'tight' : 'no'
  return (
    <Card name="safe" title="Safe to spend" meta={`${PAYDAY} days to payday`}>
      <p className="big"><Num value={day} text={usd(day)} live={live} /><small>a day</small></p>
      <p className="soft"><Swap id={what ? mood : 'none'}>{!what ? 'Drag to try a purchase' : mood === 'ok' ? <>{usd(what)} is fine</> : mood === 'tight' ? <>{usd(what)} fits, but it gets tight</> : <>{usd(what)} is better after payday</>}</Swap></p>
      <dl><div><dt>Balance</dt><dd><Num value={balance} text={usd(balance)} /></dd></div><div><dt>Bills</dt><dd><Num value={-bills} text={`${bills ? '−' : ''}${usd(bills)}`} /></dd></div><div><dt>{GOAL.name}</dt><dd><Num value={-monthly} text={`−${usd(monthly)}`} /></dd></div></dl>
      <Slide className="strip" flip label="Try a purchase" value={what} min={0} max={max} step={1000} text={what ? `${usd(what)}, leaves ${usd(day)} a day` : 'No purchase'} onChange={setSpend} onLive={setLive}>
        <span className="buy"><span style={{ opacity: what / max > 0.17 ? 1 : 0 }}><Num value={what} text={usd(what)} live={live} /></span></span>
        <span className="money" data-mood={what ? mood : 'ok'} style={{ '--cut': what ? 1 : 0 } as React.CSSProperties}><span style={{ opacity: what / max > 0.62 ? 0 : 1 }}><Num value={left - what} text={usd(Math.max(0, left - what))} live={live} />&nbsp;free</span><i className="thumb" /></span>
      </Slide>
    </Card>
  )
}
