import { MoonIcon, SpeakerHighIcon, SpeakerSlashIcon, SunIcon } from '@phosphor-icons/react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Agreement } from './Agreement'
import { built, email, links, playground, projects, silks, tools, written, type Piece, type Project, type Row, type SilkName } from './content'
import { Peek } from './Peek'
import { Player } from './Player'
import { draw, plumb, taut } from './shapes'
import { Shelf } from './Shelf'
import { Song, useSong } from './Song'
import { music } from './music'
import { Strings } from './Strings'
import { pluck, setSound } from './sound'
import { Thread, type Scene } from './thread'

const names = Object.keys(silks) as SilkName[], root = document.documentElement
const rgb = (s: SilkName) => silks[s].map((c) => c / 255) as [number, number, number]
const keep = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* private window: keep it for this visit only */ } }
const saved = (): SilkName => { try { const s = localStorage.getItem('silk') as SilkName; return s in silks ? s : 'garnet' } catch { return 'garnet' } }
const $ = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!

export function Portfolio() {
  const canvas = useRef<HTMLCanvasElement>(null), thread = useRef<Thread | null>(null)
  const [silk, setSilk] = useState<SilkName>(saved), [sound, setS] = useState(false), [dark, setDark] = useState(root.dataset.theme === 'dark'), [open, setOpen] = useState<{ piece: Piece; card: HTMLElement } | null>(null)
  const [row, setRow] = useState(''), playing = useSong() === 'playing', art = useRef(matchMedia('(prefers-reduced-motion: reduce)').matches ? 'name' : 'hello'), base = useRef('name')
  /** Redraws the opening. The same thread springs from one drawing into the next. */
  const become = useCallback((id: string) => { if (art.current === id) return; art.current = id; thread.current?.reshape('name') }, [])

  useLayoutEffect(() => {
    const col = $('.col'), stops = () => [...document.querySelectorAll<HTMLElement>('[data-stop]')], aim = { y: innerHeight * 0.4, v: 0, on: false }
    let over: HTMLElement | null = null, list = stops()
    const t = new Thread(canvas.current!, rgb(saved()), {
      pluck, unravel: () => {}, move: () => {},
      // The needle reads along: it points at whatever you are on, then at the open project, then at the line nearest the middle of the window.
      frame: (dt) => {
        const song = music.state === 'playing' && !matchMedia('(prefers-reduced-motion: reduce)').matches; if (song) t.wave(music.wave(), t.pos < 0.5 ? (art.current === 'wave' ? 120 : 8) : 12)
        const mid = innerHeight * 0.42, at = (e: HTMLElement) => { const r = e.getBoundingClientRect(); return r.top + Math.min(r.height, 54) / 2 }
        const wide = document.querySelector<HTMLElement>('.row[aria-expanded=true]'), near = wide && at(wide) > 90 && at(wide) < innerHeight * 0.75 ? wide : null
        const el = (over?.isConnected ? over : null) ?? near ?? list.reduce((a, b) => (Math.abs(at(b) - mid) < Math.abs(at(a) - mid) ? b : a)), to = Math.max(40, Math.min(innerHeight - 40, at(el)))
        if (!aim.on || matchMedia('(prefers-reduced-motion: reduce)').matches) { aim.on = true; aim.y = to; aim.v = 0; return song }
        for (let i = 0; i < 4; i++) { const h = dt / 4; aim.v += ((to - aim.y) * 260 - aim.v * 24) * h; aim.y += aim.v * h }
        return Math.abs(to - aim.y) + Math.abs(aim.v) * 0.05 > 0.2 || song
      },
    })
    if (!t.ok) { root.dataset.plain = ''; return }
    const line = () => { const l = col.getBoundingClientRect().left + parseFloat(getComputedStyle(col).paddingLeft), wide = l > 104; return wide ? plumb(l - 92, aim.y, l - 16 - t.needle) : plumb(9, aim.y - t.needle / 2, null) }
    const scenes: Scene[] = [
      { id: 'name', section: $('.sign'), stage: $('.sign'), line: (w, h) => draw(art.current, t.needle)(w, h), hold: (_, __, vh) => [0, vh * 0.1] },
      { id: 'margin', section: $('main'), stage: $('.window'), live: true, line, hold: (_, __, vh) => { const top = $('#work').getBoundingClientRect().top + scrollY, end = $('#end').getBoundingClientRect().top + scrollY; return [Math.min(top - vh * 0.5, vh * 0.75), end - vh * 0.85] } },
      { id: 'end', section: $('#end'), stage: $('.rule'), line: (w, h) => taut(w, h, t.needle), hold: (top, h, vh) => [top + h - vh * 0.95, 1e9] },
    ]
    t.start(scenes); thread.current = t; void document.fonts.ready.then(() => t.layout())
    const off = new AbortController(), pick = (e: Event) => { const n = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-stop]') : null; if (n !== over) { over = n; t.wake() } }
    document.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') pick(e) }, { signal: off.signal }); document.addEventListener('focusin', (e) => { if ((e.target as HTMLElement).matches(':focus-visible, .row')) pick(e) }, { signal: off.signal }); addEventListener('scroll', () => { over = null }, { signal: off.signal, passive: true }); list = stops()
    if (import.meta.env.DEV) Object.assign(window, { thread: t })
    return () => { off.abort(); t.stop(); thread.current = null }
  }, [])

  // It says hello first, then gives my name.
  useEffect(() => { let t = 0; const look = () => { if (!thread.current?.written) t = window.setTimeout(look, 120); else t = window.setTimeout(() => { if (art.current === 'hello') become(base.current) }, 1500) }; look(); return () => clearTimeout(t) }, [become])
  useEffect(() => { base.current = playing ? 'wave' : 'name'; if (playing || art.current === 'wave') become(base.current); thread.current?.wake() }, [playing, become])
  useEffect(() => { root.dataset.silk = silk }, [silk])
  const dye = () => { const s = names[(names.indexOf(silk) + 1) % names.length]; setSilk(s); thread.current?.recolour(rgb(s)); keep('silk', s) }
  const flip = (e: React.MouseEvent) => {
    const to = !dark, set = () => { root.dataset.theme = to ? 'dark' : 'light'; $<HTMLMetaElement & HTMLElement>('meta[name=theme-color]').setAttribute('content', to ? '#000000' : '#ffffff'); flushSync(() => setDark(to)) }; keep('theme', to ? 'dark' : 'light')
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return set()
    const r = e.currentTarget.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    void document.startViewTransition(set).ready.then(() => root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 620, easing: 'cubic-bezier(.5,0,.15,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {})
  }
  const show = useCallback((piece: Piece, card: HTMLElement) => setOpen({ piece, card }), []), close = useCallback(() => setOpen(null), [])
  // The page is drawn after the browser looks for the #part of a link, so go there once it exists.
  useEffect(() => {
    const id = location.hash.slice(1), el = id && document.getElementById(id); if (!el) return
    if (projects.some((p) => p.id === id)) setRow(id)
    el.scrollIntoView({ block: el.tagName === 'SECTION' ? 'start' : 'center', behavior: 'instant' })
  }, [])
  const jump = (id: string) => (e: React.MouseEvent) => { e.preventDefault(); setRow(id); $(`#${id}`).scrollIntoView({ block: 'center' }); $(`#${id} button`).focus({ preventScroll: true }) }

  const it = (id: string, text: string) => <a href={`#${id}`} onClick={jump(id)} onPointerEnter={(e) => { if (e.pointerType === 'mouse') become(id) }} onPointerLeave={() => become(base.current)} onFocus={() => become(id)} onBlur={() => become(base.current)}>{text}</a>

  return (
    <>
      <a className="skip" href="#work">Skip to the work</a>
      <div className="window" aria-hidden="true" />
      <Strings />
      <canvas ref={canvas} className="thread" aria-hidden="true" />
      <main>
        <div className="col">
          <header>
            <div><h1>Amey Tarmale</h1><p>Navi Mumbai, <Clock /></p></div>
            <div className="tools">
              <button onClick={dye} aria-label={`Thread colour: ${silk}. Change it`} title="Change the thread"><i className="spool" /></button>
              <button aria-pressed={sound} aria-label="Sound" title={sound ? 'Sound on' : 'Sound off'} onClick={() => { setSound(!sound); if (!sound) pluck(0.5, 0.7); setS(!sound) }}><span key={String(sound)}>{sound ? <SpeakerHighIcon /> : <SpeakerSlashIcon />}</span></button>
              <button aria-pressed={dark} aria-label="Dark mode" title={dark ? 'Light mode' : 'Dark mode'} onClick={flip}><span key={String(dark)}>{dark ? <SunIcon /> : <MoonIcon />}</span></button>
            </div>
          </header>

          <div className="sign" aria-hidden="true" />

          <div className="intro">
            <p>I’m Amey, a developer who cares most about the part you can feel: how a thing moves when you touch it.</p>
            <p>I make component libraries like {it('hoveraui', 'HoveraUI')} and {it('textlab', 'Textlab')}, icons like {it('glazed', 'Glazed Icons')}, and tools like {it('flight-deck', 'Flight Deck')}, which turns an area on a map into a drone mission.</p>
            <p>I also build AI that does real work. {it('ovrt', 'Ovrt')} runs customer support for Shopify stores and finds the money they lose.</p>
            <p><span>You can find me on</span> <a href={links.x} target="_blank" rel="noreferrer">X</a> <span>or email me at</span> <a href={`mailto:${email}`}>{email}</a></p>
          </div>
          <Song />

          <section id="work" aria-labelledby="work-h">
            <h2 id="work-h" data-stop>Work</h2>
            <ul className="rows">{projects.map((p) => <Work key={p.id} p={p} open={row === p.id} onToggle={() => { setRow(row === p.id ? '' : p.id); thread.current?.tug(0.93, 0, -260) }} />)}</ul>
          </section>
        </div>

        <section id="playground" aria-labelledby="play-h">
          <div className="col">
            <h2 id="play-h" data-stop>Quest playground</h2>
            <p className="note">Everyday controls, rebuilt to see how good they can feel. Drag the shelf and open any of them, or <button className="link" onClick={(e) => show(playground, e.currentTarget)}>walk the whole canvas</button>.</p>
          </div>
          <Shelf onOpen={show} />
        </section>

        <div className="col">
          <section aria-labelledby="hood-h"><h2 id="hood-h" data-stop>Under the hood</h2><List rows={built} more={{ title: 'All repositories', note: 'GitHub', href: `${links.github}?tab=repositories` }} /></section>
          <section aria-labelledby="write-h"><h2 id="write-h" data-stop>Writing</h2><List rows={written} more={{ title: 'All posts', note: 'Medium', href: links.medium }} /></section>
          <section aria-labelledby="exp-h">
            <h2 id="exp-h" data-stop>Experience</h2>
            <ul className="rows"><li className="row still" data-stop><b>Freelance developer</b><small>2025 to now</small></li></ul>
            <p className="note after">I work with {tools}.</p>
          </section>

          <section id="end" aria-labelledby="end-h">
            <h2 id="end-h">Contact</h2>
            <ul className="rows">{([['Email', email, `mailto:${email}`], ['X', '@ameytwts', links.x], ['GitHub', 'WebDevAmey', links.github], ['LinkedIn', 'Amey Tarmale', links.linkedin], ['Medium', '@ameytarmale7', links.medium]] as const).map(([n, t, h]) => <li key={n}><a className="row" data-stop href={h} {...(n === 'Email' ? {} : { target: '_blank', rel: 'noreferrer' })}><small>{n}</small><b>{t}</b></a></li>)}</ul>
            <Agreement onSigned={() => thread.current?.tug(0.4, 0, 420)} />
            <div className="rule" aria-hidden="true" />
          </section>
        </div>
      </main>
      <Peek />
      {open && <Player piece={open.piece} card={open.card} onClose={close} />}
    </>
  )
}

/** The time where I am. Only the digits that change move. */
function Clock() {
  const read = () => new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' }), [now, set] = useState(read)
  useEffect(() => { let t = 0; const next = () => { set(read()); t = window.setTimeout(next, 60050 - (Date.now() % 60000)) }; next(); document.addEventListener('visibilitychange', next); return () => { clearTimeout(t); document.removeEventListener('visibilitychange', next) } }, [])
  return <time aria-label={now}>{[...now].map((c, i) => <span key={i} aria-hidden="true"><span key={c}>{c}</span></span>)}</time>
}

function Work({ p, open, onToggle }: { p: Project; open: boolean; onToggle: () => void }) {
  return (
    <li id={p.id} data-open={open || undefined}>
      <h3><button className="row" data-stop data-peek={p.id} aria-expanded={open} aria-controls={`${p.id}-more`} onClick={onToggle}><b>{p.name}</b><small>{p.kind}</small></button></h3>
      <div className="fold" id={`${p.id}-more`} inert={!open}><div>
        <a className="shot" href={p.site} target="_blank" rel="noreferrer" tabIndex={-1}><img src={`/portfolio/${p.image}.webp`} width="1440" height="900" alt={p.alt} loading="lazy" decoding="async" /></a>
        <p>{p.text}</p>
        <p className="go"><a href={p.site} target="_blank" rel="noreferrer">Visit {p.name}</a>{p.source && <a href={p.source} target="_blank" rel="noreferrer">Read the source</a>}</p>
      </div></div>
    </li>
  )
}

function List({ rows, more }: { rows: Row[]; more: Row }) {
  return <ul className="rows">{[...rows, more].map((r) => <li key={r.title} className={r === more ? 'more' : undefined}><a className="row" data-stop href={r.href} target="_blank" rel="noreferrer"><b>{r.title}</b><small>{r.note}</small></a></li>)}</ul>
}
