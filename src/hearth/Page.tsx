import { useEffect, useRef, useState } from 'react'
import { Hearth } from './Hearth'
import type { Kind } from './loader'
import { setSound } from './sound'

const SET: { kind: Kind; name: string; tint: string; tip: string; hello: string }[] = [
  { kind: 'long', name: 'Long', tint: '#efe5d6', tip: 'Stop halfway and he lies down.', hello: 'Pat the dog' },
  { kind: 'hatch', name: 'Hatch', tint: '#f1e8cd', tip: 'Stop halfway and she nods off. Tap her, an egg or a chick.', hello: 'Pat the hen' },
  { kind: 'purl', name: 'Purl', tint: '#dfe3d6', tip: 'Watch the ball of yarn near the end.', hello: 'Pat the cat' },
]
/** A load that behaves like a real one: quick, slow, a stall, then a long wait at 99. [seconds, progress] */
const PACE: [number, number][] = [[0, 0], [0.7, 0], [2, 21], [2.8, 27], [4, 49], [6.2, 52], [7.6, 78], [8.4, 83], [9.6, 99], [11, 99], [11.05, 100]]
const at = (t: number) => { for (let i = 1; i < PACE.length; i++) if (t < PACE[i][0]) { const [a, p] = PACE[i - 1], [b, q] = PACE[i]; return p + ((q - p) * (t - a)) / (b - a) } return 100 }

export function Page() {
  const [i, setI] = useState(() => Math.max(0, SET.findIndex((s) => s.kind === location.hash.slice(1)))), [value, setValue] = useState(0), [run, setRun] = useState(1), [auto, setAuto] = useState(true), [loud, setLoud] = useState(false), again = useRef(0), it = SET[i]
  useEffect(() => { document.documentElement.style.setProperty('--tint', it.tint); document.querySelector('meta[name=theme-color]')?.setAttribute('content', it.tint) }, [it])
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
      <h1 className="sr">Hearth, three loading bars with someone in them</h1>
      <fieldset className="names"><legend className="sr">Loader</legend>{SET.map((s, k) => <label key={s.kind}><input type="radio" name="kind" checked={k === i} onChange={() => { setI(k); history.replaceState(null, '', `#${s.kind}`); restart() }} />{s.name}</label>)}</fieldset>
      <div className="show"><Hearth key={it.kind} kind={it.kind} value={value} hello={it.hello} /></div>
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
