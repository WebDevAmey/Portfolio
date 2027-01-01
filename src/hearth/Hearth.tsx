import { useEffect, useRef, useState } from 'react'
import { createLoader, type Kind, type Loader } from './loader'
import { play } from './sound'

export type HearthProps = {
  /** Progress, 0 to 100. */
  value: number
  kind?: Kind
  /** Called when the ending has played, a moment after 100. Swap the loader for the page then, not at 100. */
  onDone?: () => void
  label?: string
  /** What the label becomes at the end. */
  ready?: string
  /** What the hidden button on the animal is called. */
  hello?: string
}
/** <Hearth kind="purl" value={progress} onDone={show} /> */
export function Hearth({ value, kind = 'long', onDone, label = 'Loading', ready = 'Ready', hello = 'Say hello' }: HearthProps) {
  const box = useRef<HTMLDivElement>(null), loader = useRef<Loader | null>(null), latest = useRef({ value, onDone }), [done, setDone] = useState(false), [plain, setPlain] = useState(false), [still] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches), [ends, setEnds] = useState<[number, number, number]>([4, 4, 0])
  latest.current = { value, onDone }
  /** Where on the picture that is, -1 to 1 across and up. */
  const spot = (e: { clientX: number; clientY: number }): [number, number] | null => { const r = box.current?.getBoundingClientRect(); return r?.width ? [Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1)), Math.max(-1, Math.min(1, 1 - ((e.clientY - r.top) / r.height) * 2))] : null }
  useEffect(() => {
    const l = createLoader(box.current!, kind, { still, onCue: play, onDone: () => { setDone(true); latest.current.onDone?.() } })
    loader.current = l; setPlain(!l); if (!l) return
    if (import.meta.env.DEV) Object.assign(window, { hearth: l })
    const [a, b] = l.scene.bar.map((x) => l.stage.place([x, -0.72, 0])); setEnds([a[0] * 100, (1 - b[0]) * 100, a[1] * 100]); l.set(latest.current.value)
    const move = (e: PointerEvent) => { if (e.pointerType !== 'mouse') return; l.look(spot(e)) }, leave = () => l.look(null)
    addEventListener('pointermove', move, { passive: true }); document.documentElement.addEventListener('pointerleave', leave)
    return () => { removeEventListener('pointermove', move); document.documentElement.removeEventListener('pointerleave', leave); l.destroy(); loader.current = null }
  }, [kind])
  useEffect(() => { if (value < 100) setDone(false); loader.current?.set(value); if (plain && value >= 100) { setDone(true); latest.current.onDone?.() } }, [value, plain])
  const shown = done ? 100 : Math.min(99, Math.floor(value))
  return (
    <div className="hearth">
      <div className="hearth-stage" ref={box}>{plain && <div className="hearth-plain"><i style={{ scale: `${value / 100} 1` }} /></div>}</div>
      {!plain && !still && <button type="button" className="hearth-hello" aria-label={hello} onPointerDown={(e) => loader.current?.press(true, spot(e))} onPointerUp={() => loader.current?.press(false, null)} onPointerLeave={() => loader.current?.press(false, null)} onPointerCancel={() => loader.current?.press(false, null)} onClick={(e) => loader.current?.poke(e.detail ? spot(e) : null)} />}
      <div className="hearth-words" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={shown} aria-valuetext={done ? ready : `${shown}%`} style={{ paddingLeft: `${ends[0]}%`, paddingRight: `${ends[1]}%`, top: plain ? '70%' : `${ends[2]}%` }}>
        <span className="hearth-say"><b data-on={!done}>{label}</b><b data-on={done}>{ready}</b></span><span className="hearth-n">{[...String(shown)].map((d, i, all) => <i key={all.length - i}>{d}</i>)}%</span>
      </div>
      <span className="hearth-told" role="status">{done ? ready : ''}</span>
    </div>
  )
}
