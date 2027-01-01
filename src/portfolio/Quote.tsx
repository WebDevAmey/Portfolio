import { useEffect, useState } from 'react'
import { quotes, today } from './quotes'

/** Holds room for the longest quote, so nothing below moves when the words change. */
const longest = quotes.reduce((a, b) => (b.text.length > a.text.length ? b : a)).text
/** Half of the symbol. The other half is the same shape turned round. */
const half = <><path d="M2.700 9.700A9.550 9.550 0 0 1 18.900 5.400" fill="none" stroke="currentColor" strokeWidth="3.100" strokeLinecap="round" /><path d="M22.400 3.400v6.500L16.200 8.800Z" fill="currentColor" stroke="currentColor" strokeWidth="1.300" strokeLinejoin="round" /></>
/** One quote a day, and as many more as you like. */
export function Quote() {
  const [day] = useState(today), [n, setN] = useState(day), [turns, setTurns] = useState(0), [shown, setShown] = useState(day), { text, by, from } = quotes[shown], leaving = n !== shown
  // The old words clear first. Pressing quickly skips ahead without playing every change.
  useEffect(() => { if (n === shown) return; const t = setTimeout(() => setShown(n), 140); return () => clearTimeout(t) }, [n, shown])
  return (
    <section className="quote" aria-labelledby="quote-h">
      <div className="pick">
        <h2 id="quote-h">{shown === day ? 'Quote of the day' : 'Quote'}</h2>
        <button onClick={() => { setN((n + 1) % quotes.length); setTurns(turns + 1) }} aria-label="Next quote" title="Next quote"><span style={{ transform: `rotate(${turns * 180}deg)` }}><svg viewBox="0 0 24 24" aria-hidden="true">{half}<g transform="rotate(180 12 12)">{half}</g></svg></span></button>
      </div>
      <figure data-leaving={leaving || undefined} data-fresh={n !== day || shown !== day || undefined}>
        <div className="longest" aria-hidden="true"><p>{longest}</p><p>Name</p></div>
        <div>
          <blockquote><p key={shown} aria-hidden="true">{text.split(' ').map((w, i) => <span key={i} style={{ '--i': i } as React.CSSProperties}>{w} </span>)}</p></blockquote>
          <figcaption key={shown}><b>{by}</b><small>{from}</small></figcaption>
        </div>
      </figure>
      <p className="hush" aria-live="polite">{text} {by}, {from}</p>
    </section>
  )
}
