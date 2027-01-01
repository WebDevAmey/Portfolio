import '@fontsource-variable/mona-sans'
import { useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { acts, kinds } from './kinds'
import { isOn, setOn } from './sound'
import { TouchButton } from './TouchButton'
import './page.css'
/** touch.html#water,ferro shows only those buttons. */
const few = location.hash.slice(1).split(',').flatMap((id) => kinds.find((k) => k.id === id) ?? [])
const second = document.body.dataset.set === 'acts', shown = second ? acts : few.length ? few : kinds
const KEY = 'act-removed', load = (): string[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') } catch { return [] } }
/** The second page: every button with a way to take it off the page, kept between visits. */
function Pick() {
  const [gone, set] = useState(load), list = useRef<HTMLUListElement>(null)
  const save = (v: string[]) => { set(v); try { localStorage.setItem(KEY, JSON.stringify(v)) } catch { /* private window */ } }
  const drop = (id: string) => { const all = [...list.current!.querySelectorAll<HTMLButtonElement>('.drop')], i = all.findIndex((b) => b.dataset.id === id); (all[i + 1] ?? all[i - 1])?.focus({ preventScroll: true }); save([...gone, id]) }
  return <><ul className="picks" ref={list}>{shown.filter((k) => !gone.includes(k.id)).map((k) => <li key={k.id}><TouchButton kind={k} /><button type="button" className="drop" data-id={k.id} aria-label={`Remove the ${k.label} button`} onClick={() => drop(k.id)}>Remove</button></li>)}</ul>
    {gone.length > 0 && <p className="gone" role="status">Removed {shown.filter((k) => gone.includes(k.id)).map((k) => k.label).join(', ')}. <button type="button" onClick={() => save([])}>Bring back</button></p>}</>
}
function Page() {
  const [sound, set] = useState(isOn)
  return <main><h1>{second ? 'Act' : 'Touch'}</h1>{second ? <Pick /> : <div className="wall" data-few={few.length || undefined}>{shown.map((k) => <TouchButton key={k.id} kind={k} />)}</div>}
    <button type="button" className="mute" aria-pressed={sound} onClick={() => { setOn(!sound); set(!sound) }}>Sound <span aria-hidden="true">{sound ? 'on' : 'off'}</span></button></main>
}
void document.fonts.load('600 21px "Mona Sans Variable"').finally(() => createRoot(document.getElementById('root')!).render(<Page />))
