import '@fontsource-variable/mona-sans/wdth.css'
import gsap from 'gsap'
import { MotionConfig } from 'motion/react'
import { useEffect, useLayoutEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { useAccount, type Cat } from './account'
import { Activity } from './Activity'
import { Bills } from './Bills'
import { CashFlow } from './CashFlow'
import { Goal } from './Goal'
import './money.css'
import { calm } from './parts'
import { Plastic } from './Plastic'
import { Safe } from './Safe'
import { Send } from './Send'

/** Card payments that arrive on their own, the way they would in a real account. */
const COMING: [seconds: number, name: string, cat: Cat, cents: number][] = [[9, 'Blue Bottle', 'Food', 675], [21, 'City Bikes', 'Travel', 450], [36, 'Green Apple Books', 'Shopping', 2895]]
function Money() {
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    if (calm()) return
    const t = gsap.from(ref.current!.querySelectorAll('.card'), { y: 22, opacity: 0, duration: 1, ease: 'expo.out', stagger: { amount: 0.3, ease: 'power1.in' }, clearProps: 'transform,opacity' }); return () => { t.revert() }
  }, [])
  useEffect(() => { if (location.search === '?quiet') return; const t = COMING.map(([s, n, c, a]) => setTimeout(() => useAccount.getState().buy(n, c, a), s * 1000)); return () => t.forEach(clearTimeout) }, [])
  return <main ref={ref}><h1 className="sr">Money</h1><CashFlow /><Safe /><Send /><Bills /><Goal /><Plastic /><Activity /></main>
}
createRoot(document.getElementById('root')!).render(<MotionConfig reducedMotion="user"><Money /></MotionConfig>)
