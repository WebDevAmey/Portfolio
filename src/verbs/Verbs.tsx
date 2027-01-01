import { useEffect, useRef } from 'react'
import type { Verb } from './pill'
import { add } from './kinds/add'
import { copy } from './kinds/copy'
import { follow } from './kinds/follow'
import { mute } from './kinds/mute'
import { pin } from './kinds/pin'
import { refresh } from './kinds/refresh'
import { skip } from './kinds/skip'
import { sort } from './kinds/sort'
import { style } from './kinds/style'

const all: [string, (host: HTMLElement) => Verb][] = [['follow', follow], ['sort', sort], ['refresh', refresh], ['copy', copy], ['skip', skip], ['pin', pin], ['add', add], ['mute', mute], ['style', style]]
const running = new Map<string, Verb>()

function Cell({ id, make }: { id: string; make: (host: HTMLElement) => Verb }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { const v = make(ref.current!); running.set(id, v); return () => { running.delete(id); v.stop() } }, [id, make])
  return <div className={`cell ${id}`}><div className="spot" ref={ref} /></div>
}
export function Verbs() {
  useEffect(() => { if (import.meta.env.DEV) Object.assign(window, { motion: { hold: () => running.forEach((v) => v.m.hold()), go: () => running.forEach((v) => v.m.go()), step: (ms: number) => [...running.values()].map((v) => v.m.step(ms)).some(Boolean) } }) }, [])
  return <main className="verbs"><h1 className="sr">Verbs</h1>{all.map(([id, make]) => <Cell key={id} id={id} make={make} />)}</main>
}
