import { useEffect, useRef } from 'react'
import type { Piece } from './kit'
import { battery } from './pieces/battery'
import { fit } from './pieces/fit'
import { legible } from './pieces/legible'
import { shorter } from './pieces/shorter'
import { string } from './pieces/string'
import { unsend } from './pieces/unsend'

const all: [string, string, (host: HTMLElement) => Piece][] = [['battery', 'Make the battery last until you are home', battery], ['string', 'Unsubscribe', string], ['shorter', 'Make an email shorter', shorter], ['unsend', 'Take a message back', unsend], ['legible', 'Pick a readable colour', legible], ['fit', 'Numbers that fit their column', fit]]
const running = new Map<string, Piece>()
/** `/knack.html#battery` shows one piece on its own. */
const only = all.filter(([id]) => location.hash === `#${id}`), shown = only.length ? only : all

function Cell({ id, name, make }: { id: string; name: string; make: (host: HTMLElement) => Piece }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const host = ref.current!; let w = host.clientWidth, live = make(host); running.set(id, live)
    const stop = () => { live.m.stop(); live.stop?.(); host.replaceChildren(); running.delete(id) }
    const o = new ResizeObserver(() => { if (Math.abs(host.clientWidth - w) < 2) return; w = host.clientWidth; stop(); live = make(host); running.set(id, live) }); o.observe(host)
    return () => { o.disconnect(); stop() }
  }, [id, make])
  return <section className={`cell ${id}`} aria-label={name}><div className="host" ref={ref} /></section>
}
export function Knack() {
  useEffect(() => { if (import.meta.env.DEV) Object.assign(window, { motion: { hold: () => running.forEach((v) => v.m.hold()), go: () => running.forEach((v) => v.m.go()), step: (ms: number) => [...running.values()].map((v) => v.m.step(ms)).some(Boolean) } }) }, [])
  return <main className={only.length ? 'knack one' : 'knack'}><h1 className="sr">Knack</h1>{shown.map(([id, name, make]) => <Cell key={id} id={id} name={name} make={make} />)}</main>
}
