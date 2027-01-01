import { motion } from 'motion/react'
import { useRef, useState } from 'react'
import { useAccount, usd } from './account'
import { Action, Card, Num, Swap } from './parts'

const PEOPLE = ['Mira', 'Jonah', 'Priya', 'Leo'], QUICK = [20, 50, 100]
/** Widths of the characters, so the field is exactly as wide as the amount in it. */
const WIDE: Record<string, number> = { '.': 0.184, 0: 0.614, 1: 0.355, 2: 0.547, 3: 0.572, 4: 0.617, 5: 0.585, 6: 0.607, 7: 0.55, 8: 0.592, 9: 0.607 }
export function Send() {
  const balance = useAccount((s) => s.balance), send = useAccount((s) => s.send), undo = useAccount((s) => s.undo)
  const [to, setTo] = useState('Mira'), [amount, setAmount] = useState('50'), [sent, setSent] = useState(''), [typed, setTyped] = useState(false), id = useRef(0), box = useRef<HTMLInputElement>(null)
  const cents = Math.round(+amount * 100) || 0, over = cents > balance
  return (
    <Card name="send" title="Send" meta={<Num value={balance} text={usd(balance)} />}>
      <div className="people" role="radiogroup" aria-label="To">{PEOPLE.map((p, i) => (
        <button key={p} role="radio" aria-checked={p === to} tabIndex={p === to ? 0 : -1} disabled={!!sent} onClick={() => setTo(p)} onKeyDown={(e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); const n = (i + d + 4) % 4; setTo(PEOPLE[n]); (e.currentTarget.parentElement!.children[n] as HTMLElement).focus() } }}>
          <span>{p === to && <motion.i layoutId="who" transition={{ type: 'spring', visualDuration: 0.34, bounce: 0.12 }} />}<b>{p[0]}</b></span><em>{p}</em>
        </button>))}</div>
      <div className="amount">
        <label className="big" data-empty={!cents} data-over={over}><span>$</span>{!typed && <span className="shown" aria-hidden><Num value={cents} text={amount} /></span>}<input data-shown={typed} ref={box} aria-label="Amount in dollars" inputMode="decimal" autoComplete="off" value={amount} placeholder="0" disabled={!!sent} style={{ width: `${[...(amount || '0')].reduce((a, c) => a + WIDE[c] - 0.036, 0.2)}em` }} onFocus={(e) => { setTyped(true); e.target.select() }} onBlur={() => { if (!amount) setAmount('0'); setTyped(false) }} onChange={(e) => { const v = e.target.value.replace(',', '.'); if (/^\d{0,5}(\.\d{0,2})?$/.test(v)) setAmount(v.replace(/^0+(?=\d)/, '')) }} /></label>
        <div className="quick" data-off={amount.length > 4} inert={amount.length > 4}>{QUICK.map((q) => <button key={q} aria-pressed={amount === String(q)} disabled={!!sent} onClick={() => setAmount(String(q))}>{amount === String(q) && <motion.i layoutId="sum" transition={{ type: 'spring', visualDuration: 0.32, bounce: 0.12 }} />}<b>${q}</b></button>)}</div>
      </div>
      <p className="soft warn" role="status"><Swap id={String(over)}>{over ? `You have ${usd(balance)}` : ''}</Swap></p>
      <Action label={cents ? `Send to ${to}` : 'Enter an amount'} done={`Sent to ${sent || to}`} disabled={!cents || over} run={() => { id.current = send(to, cents); setSent(to) }} undo={() => { undo(id.current); setSent('') }} after={() => setSent('')} />
    </Card>
  )
}
