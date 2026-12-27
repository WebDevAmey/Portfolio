import { CheckIcon, CopySimpleIcon, PenNibIcon } from '@phosphor-icons/react'
import { useEffect, useRef, useState } from 'react'
import { email } from './content'
import { box, ink, strokes } from './ink'

type Step = 'blank' | 'signing' | 'mine' | 'both'
/** A small agreement that signs itself for Amey when you reach it. Copying the address is your half. After kshvbgde's signing card. */
export function Agreement({ onSigned }: { onSigned: () => void }) {
  const svg = useRef<SVGSVGElement>(null), done = useRef(onSigned), [step, setStep] = useState<Step>('blank'), [run, setRun] = useState(0), [failed, setFailed] = useState(false); done.current = onSigned
  useEffect(() => {
    const el = svg.current!, pens = [...el.querySelectorAll<SVGPathElement>('mask path')], whole = el.querySelector<SVGPathElement>('.whole')!, fill = document.querySelector<HTMLElement>('.halves i')!
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { whole.style.opacity = '1'; setStep((s) => (s === 'both' ? s : 'mine')); return }
    let all: Animation[] = [], gone = false; whole.style.opacity = '0'
    const lens = pens.map((p) => p.getTotalLength()); pens.forEach((p, i) => { p.style.strokeDasharray = `${lens[i] + 2} ${lens[i] + 60}`; p.style.strokeDashoffset = String(lens[i] + 30) })
    const sign = () => {
      setStep((s) => (s === 'both' ? s : 'signing')); let at = 480
      // A pen covers long strokes faster than short ones, and lifts for a moment in between.
      all = pens.map((p, i) => { const ms = 70 + lens[i] ** 0.72 * 5.2, a = p.animate([{ strokeDashoffset: lens[i] + 30 }, { strokeDashoffset: 0 }], { delay: at, duration: ms, easing: i === pens.length - 1 ? 'cubic-bezier(.45,.05,.4,1)' : 'cubic-bezier(.4,.1,.5,.95)', fill: 'both' }); at += ms + ([3, 5, 6].includes(i) ? 80 : 20); return a })
      all.push(fill.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { delay: 480, duration: at - 480, easing: 'linear', fill: 'both' }))
      void Promise.all(all.map((a) => a.finished)).then(() => { if (gone) return; whole.style.opacity = '1'; setStep((s) => (s === 'both' ? s : 'mine')); done.current() }).catch(() => {})
    }
    if (run) sign(); else { const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); sign() } }, { threshold: 0.8 }); io.observe(el.closest('.deal')!); return () => { gone = true; io.disconnect(); all.forEach((a) => a.cancel()) } }
    return () => { gone = true; all.forEach((a) => a.cancel()) }
  }, [run])
  const mine = step === 'mine' || step === 'both', copy = async () => { try { await navigator.clipboard.writeText(email); setStep('both'); setFailed(false) } catch { setFailed(true) } }
  const face = step === 'both' ? 2 : mine ? 1 : 0
  return (
    <div className="deal" data-step={step}>
      <button className="paper" onClick={() => setRun((n) => n + 1)} aria-label="Agreement signed by Amey. Press to watch it signed again">
        <span className="sheet">
          <b>The deal</b><span>Make it useful.</span><span>Make it move well.</span><span>Keep it simple.</span>
          <svg ref={svg} viewBox={box} aria-hidden="true">
            <mask id="pen" maskUnits="userSpaceOnUse" x="-20" y="-20" width="624" height="408">{strokes.map((d) => <path key={d} d={d} fill="none" stroke="#fff" strokeWidth="19" strokeLinecap="round" strokeLinejoin="round" />)}</mask>
            <path d={ink} mask="url(#pen)" fillRule="evenodd" /><path className="whole" d={ink} fillRule="evenodd" />
          </svg><i />
        </span>
      </button>
      <div className="terms">
        <div className="who" aria-hidden="true"><span data-in={mine || undefined}>AT<CheckIcon weight="bold" /></span><span data-in={step === 'both' || undefined}>You<CheckIcon weight="bold" /></span></div>
        <h3>Let’s work together</h3><p>Amey Tarmale and you</p>
        <div className="halves"><span><i /></span><span data-in={step === 'both' || undefined}><i /></span><small>{step === 'both' ? 2 : mine ? 1 : 0} of 2</small></div>
        <button className="act" onClick={() => { if (mine) void copy() }} aria-disabled={!mine} data-face={face}>
          <span aria-hidden={face !== 0}><PenNibIcon />Signing</span><span aria-hidden={face !== 1}><CopySimpleIcon />Copy my email</span><span aria-hidden={face !== 2}><CheckIcon weight="bold" />Copied</span>
        </button>
      </div>
      <p className="hush" role="status">{failed ? `Your browser blocked copying. The address is ${email}` : step === 'both' ? 'Email address copied' : ''}</p>
    </div>
  )
}
