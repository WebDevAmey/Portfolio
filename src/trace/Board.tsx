import { useImperativeHandle, useLayoutEffect, useRef, type Ref } from 'react'
import { calm } from '../money/parts'
import { Board as Lights } from './lamps'

/** The dot board: the route, the next place in lights, and the truck with the boxes that are really in it. The same facts stand under it as text. */
export function Board({ ref, full }: { ref: Ref<Lights>; full: boolean }) {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), lights = useRef<Lights>(null!), map = useRef(full); map.current = full
  const fit = () => lights.current.size({ cols: Math.min(110, Math.floor(box.current!.clientWidth / 3)), map: map.current })
  useLayoutEffect(() => { const b = (lights.current = new Lights(canvas.current!)); b.calm = calm(); fit(); const o = new ResizeObserver(fit); o.observe(box.current!); return () => { o.disconnect(); b.stop() } }, []) // eslint-disable-line
  useImperativeHandle(ref, () => lights.current)
  useLayoutEffect(fit, [full])
  return <div className="lights" ref={box}><canvas ref={canvas} aria-hidden="true" onPointerDown={(e) => { const r = e.currentTarget.getBoundingClientRect(); lights.current.press(e.clientX - r.left, e.clientY - r.top) }} /></div>
}
