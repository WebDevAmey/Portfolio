import { forwardRef, useImperativeHandle, useLayoutEffect, useRef } from 'react'
import { Swap } from '../money/parts'
import { Board as Lights, type Shape } from './lamps'

export type Row = { name: string; text: string; id?: string }
/** The board beside the Earth: where the truck is, where it is going and what it has dropped off. The lights are a picture; the same facts stand under them as text. */
export const Board = forwardRef<Lights, { on: boolean; shape: Shape; rows: Row[]; stop: number }>(function Board({ on, shape, rows, stop }, ref) {
  const canvas = useRef<HTMLCanvasElement>(null), lights = useRef<Lights>(null!)
  useLayoutEffect(() => { const b = (lights.current = new Lights(canvas.current!)); return () => b.stop() }, [])
  useImperativeHandle(ref, () => lights.current)
  useLayoutEffect(() => { lights.current.size(shape) }, [shape])
  return (
    <aside className="board" data-on={on} data-stop={stop} data-text={shape.text} aria-label="Where the truck is" inert={!on}>
      <canvas ref={canvas} aria-hidden="true" onPointerDown={(e) => { const r = e.currentTarget.getBoundingClientRect(); lights.current.press(e.clientX - r.left, e.clientY - r.top) }} />
      <dl>{rows.map((r) => <div key={r.name}><dt>{r.name}</dt><dd><Swap id={r.id ?? r.text} quick>{r.text}</Swap></dd></div>)}</dl>
    </aside>)
})
