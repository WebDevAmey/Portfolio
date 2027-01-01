import { Check } from '@phosphor-icons/react'
import { motion } from 'motion/react'
import { useRef, useState } from 'react'
import { billsLeft, PAYDAY, useAccount, usd } from './account'
import { Action, Card, Num, Swap } from './parts'

const when = (day: number) => new Date(Date.now() + day * 864e5)
export function Bills() {
  const bills = useAccount((s) => s.bills), pay = useAccount((s) => s.payBill), undo = useAccount((s) => s.undo), [id, setId] = useState(1), [held, setHeld] = useState(false), tx = useRef(0)
  const b = bills.find((x) => x.id === id)!, left = billsLeft(bills), next = () => { setHeld(false); const n = useAccount.getState().bills.find((x) => !x.paid); if (n) setId(n.id) }
  return (
    <Card name="bills" title="Bills" meta={<Swap id={left ? 'l' : 'd'}>{left ? <><Num value={left} text={usd(left)} /> to go</> : 'All paid'}</Swap>}>
      <p className="big"><Num value={b.cents} text={usd(b.cents)} /></p>
      <p className="soft"><Swap id={`${id}${b.paid}`}>{b.name}, {b.paid ? 'paid' : `due ${when(b.day).toLocaleDateString('en-US', { weekday: 'long' })}`}</Swap></p>
      <div className="line" role="radiogroup" aria-label="Bills before payday"><u />
        {bills.map((x) => <button key={x.id} role="radio" aria-checked={x.id === id} aria-label={`${x.name}, ${usd(x.cents)}, ${x.paid ? 'paid' : `due in ${x.day} days`}`} disabled={held} data-paid={x.paid} style={{ left: `${(x.day / PAYDAY) * 100}%` }} onClick={() => setId(x.id)}><span>{x.id === id && <motion.i layoutId="due" transition={{ type: 'spring', visualDuration: 0.42, bounce: 0 }} />}<b>{when(x.day).getDate()}</b><Check weight="bold" /></span></button>)}
        <em>Today</em><em>Payday</em>
      </div>
      <Action label={b.paid ? 'Paid' : `Pay ${b.name.toLowerCase()}`} done={`${b.name} paid`} disabled={b.paid && !held} run={() => { tx.current = pay(id); setHeld(true) }} undo={() => { undo(tx.current); setHeld(false) }} after={next} />
    </Card>
  )
}
