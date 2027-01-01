import { useEffect, useRef, useState } from 'react'
import { Dawdle } from './Dawdle'
import type { Kind } from './loader'
import { setSound } from './sound'

const SET: { kind: Kind; name: string; tint: string; ink: string; soft: string; tip: string; hello: string }[] = [
  { kind: 'sardines', name: 'Sardines', tint: '#cfe1e2', ink: '#12313b', soft: '#3d5f68', tip: 'Stop halfway and they nod off. Tap one to wake it.', hello: 'Poke a sardine' },
  { kind: 'crayon', name: 'Crayon', tint: '#f3ead9', ink: '#33231a', soft: '#6f5b4b', tip: 'Stop halfway and he draws something else. Pull it back and he takes the wax back up.', hello: 'Poke the crayon' },
]
/** A load that behaves like a real one: quick, slow, a stall, then a long wait at 99. [seconds, progress] */
const PACE: [number, number][] = [[0, 0], [0.7, 0], [2, 21], [2.8, 27], [4, 49], [7.4, 50], [8.6, 78], [9, 83], [10.2, 99], [13.6, 99], [13.65, 100]]
const at = (t: number) => { for (let i = 1; i < PACE.length; i++) if (t < PACE[i][0]) { const [a, p] = PACE[i - 1], [b, q] = PACE[i]; return p + ((q - p) * (t - a)) / (b - a) } return 100 }

export function Page() {
  const [i, setI] = useState(() => Math.max(0, SET.findIndex((s) => s.kind === location.hash.slice(1)))), [value, setValue] = useState(0), [run, setRun] = useState(1), [auto, setAuto] = useState(true), [loud, setLoud] = useState(false), again = useRef(0), it = SET[i]
  useEffect(() => { const r = document.documentElement.style; r.setProperty('--tint', it.tint); r.setProperty('--ink', it.ink); r.setProperty('--soft', it.soft); document.querySelector('meta[name=theme-color]')?.setAttribute('content', it.tint) }, [it])
  useEffect(() => {
    if (!auto) return
    let raf = 0, t = 0, was = performance.now()
    const go = (n: number) => { t += Math.min(0.05, (n - was) / 1000); was = n; const v = at(t); setValue(v); if (v < 100) raf = requestAnimationFrame(go) }
    raf = requestAnimationFrame(go); return () => cancelAnimationFrame(raf)
  }, [auto, run, i])
  useEffect(() => () => clearTimeout(again.current), [])
  const restart = () => { clearTimeout(again.current); setValue(0); setAuto(true); setRun((r) => r + 1) }
  return (
    <main>
      <h1 className="sr">Dawdle, two loading bars with a story</h1>
      <fieldset className="names"><legend className="sr">Loader</legend>{SET.map((s, k) => <label key={s.kind}><input type="radio" name="kind" checked={k === i} onChange={() => { setI(k); history.replaceState(null, '', `#${s.kind}`); restart() }} />{s.name}</label>)}</fieldset>
      <div className="show"><Dawdle key={it.kind} kind={it.kind} value={value} hello={it.hello} /></div>
      <div className="desk">
        <div className="row">
          <input type="range" min={0} max={100} step={0.5} value={value} aria-label="Progress" aria-valuetext={`${Math.floor(value)}%`} style={{ '--p': `${value}%` } as React.CSSProperties} onPointerDown={() => setAuto(false)} onChange={(e) => { setAuto(false); setValue(+e.target.value) }} />
          <button type="button" onClick={restart}>Load again</button>
          <button type="button" className="sound" onClick={() => { setSound(!loud); setLoud(!loud) }}>{loud ? 'Sound on' : 'Sound off'}</button>
        </div>
        <p>{it.tip}</p>
      </div>
    </main>
  )
}
