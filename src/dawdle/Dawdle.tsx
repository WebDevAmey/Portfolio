import { useEffect, useRef, useState } from 'react'
import { createLoader, type Kind, type Loader } from './loader'
import { play } from './sound'

export type DawdleProps = {
  /** Progress, 0 to 100. */
  value: number
  kind?: Kind
  /** Called when the ending has played, about three seconds after 100. Swap the loader for the page then. */
  onDone?: () => void
  /** Called sooner, when the bar is full and the number says 100. */
  onFull?: () => void
  label?: string
  /** What the label becomes at the end. */
  ready?: string
  /** What the hidden button on the characters is called. */
  hello?: string
}
/** <Dawdle kind="crayon" value={progress} onDone={show} /> */
export function Dawdle({ value, kind = 'sardines', onDone, onFull, label = 'Loading', ready = 'Ready', hello = 'Give them a poke' }: DawdleProps) {
  const box = useRef<HTMLDivElement>(null), num = useRef<HTMLSpanElement>(null), loader = useRef<Loader | null>(null), latest = useRef({ value, onDone, onFull })
  const [full, setFull] = useState(false), [done, setDone] = useState(false), [plain, setPlain] = useState(false), [still] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches), [ends, setEnds] = useState<[number, number, number]>([14, 14, 74])
  latest.current = { value, onDone, onFull }
  useEffect(() => {
    const l = createLoader(box.current!, kind, {
      still, onCue: play, onFull: () => { setFull(true); latest.current.onFull?.() }, onDone: () => { setDone(true); latest.current.onDone?.() },
      onNumber: ({ x, y, turn, size }) => { const n = num.current; if (!n) return; const to = Math.abs(y) + Math.abs(turn) + Math.abs(size - 1) > 0.002 ? `translate(${x.toFixed(3)}em,${y.toFixed(3)}em) rotate(${turn.toFixed(3)}rad) scale(${size.toFixed(3)})` : ''; if (n.style.transform !== to) n.style.transform = to },
    })
    loader.current = l; setPlain(!l); if (!l) return
    if (import.meta.env.DEV) { Object.assign(window, { dawdle: l }); void import('./sheet').then((m) => Object.assign(window, { sheet: m.sheet.bind(null, l) })) }
    const [from, to, front] = l.scene.bar, a = l.stage.place([from, front, 0]), b = l.stage.place([to, front, 0]); setEnds([a[0] * 100, (1 - b[0]) * 100, a[1] * 100]); l.set(latest.current.value)
    const wide = l.scene.view.wide
    const move = (e: PointerEvent) => { if (e.pointerType !== 'mouse') return; const r = box.current?.getBoundingClientRect(); if (r?.width) l.look([((e.clientX - r.left) / r.width - 0.5) * wide, 1 - ((e.clientY - r.top) / r.height) * 2]) }, leave = () => l.look(null)
    addEventListener('pointermove', move, { passive: true }); document.documentElement.addEventListener('pointerleave', leave)
    return () => { removeEventListener('pointermove', move); document.documentElement.removeEventListener('pointerleave', leave); l.destroy(); loader.current = null }
  }, [kind, still])
  useEffect(() => { if (value < 99.5) { setFull(false); setDone(false) } loader.current?.set(value); if (plain && value >= 100) { setFull(true); setDone(true); latest.current.onFull?.(); latest.current.onDone?.() } }, [value, plain])
  const shown = full ? 100 : Math.min(99, Math.floor(value))
  const poke = (e: React.MouseEvent<HTMLButtonElement>) => { const l = loader.current, r = box.current?.getBoundingClientRect(); if (l && r) l.poke(e.detail ? ((e.clientX - r.left) / r.width - 0.5) * l.scene.view.wide : (Math.random() - 0.5) * 4) }
  return (
    <div className="dawdle" data-kind={kind}>
      <div className="dawdle-stage" ref={box}>{plain && <div className="dawdle-plain"><i style={{ scale: `${value / 100} 1` }} /></div>}</div>
      {!plain && !still && <button type="button" className="dawdle-hello" aria-label={hello} onClick={poke} />}
      <div className="dawdle-words" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={shown} aria-valuetext={done ? ready : `${shown}%`} style={{ paddingLeft: `${ends[0]}%`, paddingRight: `${ends[1]}%`, top: plain ? '62%' : `${ends[2]}%` }}>
        <span className="dawdle-say"><b data-on={!done}>{label}</b><b data-on={done}>{ready}</b></span><span className="dawdle-n" ref={num}>{[...String(shown)].map((d, i, all) => <i key={all.length - i}>{d}</i>)}%</span>
      </div>
      <span className="dawdle-told" role="status">{done ? ready : ''}</span>
    </div>
  )
}
