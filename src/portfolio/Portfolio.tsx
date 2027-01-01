import { MoonIcon, SpeakerHighIcon, SpeakerSlashIcon, SunIcon } from '@phosphor-icons/react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { projects, shown, silks, type Piece, type SilkName } from './content'
import { music } from './music'
import { About, Home, Lost, One, Ui, Work } from './Pages'
import { Peek } from './Peek'
import { Player } from './Player'
import { Playground } from './Playground'
import { link, useRoute, part } from './router'
import { draw, plumb, taut } from './shapes'
import { Signature } from './Signature'
import { Source, useSong } from './Song'
import { pluck, setSound } from './sound'
import { Strings } from './Strings'
import { Thread, type Scene } from './thread'
import { tone as toneOf, type Tone } from './tones'
import { Wheel } from './Wheel'

/** `match` is the thread that belongs to the colour the site is wearing. */
type Silk = SilkName | 'match'
const names = Object.keys(silks) as SilkName[], root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)')
const worn = (): Tone | undefined => toneOf(root.dataset.tone)
const rgb = (s: Silk) => (s === 'match' ? worn()?.thread ?? silks.garnet : silks[s]).map((c) => c / 255) as [number, number, number]
const keep = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* private window: keep it for this visit only */ } }
const saved = (): Silk => { try { const s = localStorage.getItem('silk') as Silk; return s === 'match' ? (worn() ? s : 'garnet') : s in silks ? s : 'garnet' } catch { return 'garnet' } }
const find = (q: string) => document.querySelector<HTMLElement>(q)
/** A string struck on every beat. It rings in a different number of loops each time and dies down before the next. */
const ring = (u: number) => { const { at, n } = music.beat(), loops = 2 + ((n * 3) % 5); return (0.25 + 0.75 * music.loud) * Math.exp(-at * 2.6) * (n % 4 ? 0.65 : 1) * Math.sin(Math.PI * loops * u) * Math.cos(Math.PI * 4 * at) }

/** My name pulled into one straight string that plays the song. The last second and a half of real loudness runs along it from the needle, and every beat strikes it. */
const tune = (u: number) => { const t = music.time, { at, n } = music.beat(), l = music.heard((1 - u) * 1.5), hit = Math.exp(-at * 3.2) * (n % 4 ? 0.6 : 1), turn = Math.PI * 2; return (0.1 + 0.9 * l ** 2.2) * (0.5 * Math.sin(turn * (5 * u + 2.1 * t)) + 0.28 * Math.sin(turn * (11 * u + 3.3 * t)) * l + 0.55 * hit * Math.sin(turn * (1 + (n % 3) * 0.5) * u) * Math.cos(turn * 2 * at)) }

export function Portfolio() {
  const path = useRoute(), piece = path.startsWith('/ui/') ? shown.find((p) => p.id === path.slice(4)) : undefined, page = piece ? 'one' : ({ '/': 'home', '/work': 'work', '/ui': 'ui', '/playground': 'playground', '/about': 'about' } as Record<string, string>)[path] ?? 'lost'
  const canvas = useRef<HTMLCanvasElement>(null), thread = useRef<Thread | null>(null)
  const [silk, setSilk] = useState<Silk>(saved), [sound, setS] = useState(false), [dark, setDark] = useState(root.dataset.theme === 'dark'), [tone, setTone] = useState(() => worn()?.id ?? null), [open, setOpen] = useState<{ piece: Piece; card: HTMLElement } | null>(null)
  const playing = useSong() === 'playing', art = useRef(still.matches ? 'name' : 'hello'), base = useRef('name')
  /** Redraws the opening. The same thread flows from one drawing into the next. */
  const become = useCallback((id: string) => { if (art.current === id) return; art.current = id; thread.current?.reshape('name') }, []), rest = useCallback(() => become(base.current), [become])

  useLayoutEffect(() => {
    const aim = { y: innerHeight * 0.4, v: 0, on: false }; let over: HTMLElement | null = null, list: HTMLElement[] = []
    const t = new Thread(canvas.current!, rgb(saved()), {
      pluck, unravel: () => {}, move: () => {},
      // The needle reads along: it points at whatever you are on, then at the open project, then at the line nearest the middle of the window.
      frame: (dt) => {
        const song = music.state === 'playing' && !still.matches, home = song && !!find('.sign')
        // While the song plays the thread is one straight string, and it moves with the music. A drawing you point at only ripples.
        if (song) { const played = home && art.current === 'wave'; t.wave(played ? tune : ring, played ? 84 : home ? 6 : 10, dt, home && !played) }
        if (!list.length) return song
        const mid = innerHeight * 0.42, at = (e: HTMLElement) => { const r = e.getBoundingClientRect(); return r.top + Math.min(r.height, 46) / 2 }
        const wide = find('.row[aria-expanded=true]'), near = wide && at(wide) > 90 && at(wide) < innerHeight * 0.75 ? wide : null
        const el = (over?.isConnected ? over : null) ?? near ?? list.reduce((a, b) => (Math.abs(at(b) - mid) < Math.abs(at(a) - mid) ? b : a)), to = Math.max(40, Math.min(innerHeight - 40, at(el)))
        if (!aim.on || still.matches) { aim.on = true; aim.y = to; aim.v = 0; return song }
        for (let i = 0; i < 4; i++) { const h = dt / 4; aim.v += ((to - aim.y) * 260 - aim.v * 32) * h; aim.y += aim.v * h }
        return Math.abs(to - aim.y) + Math.abs(aim.v) * 0.05 > 0.2 || song
      },
    })
    if (!t.ok) { root.dataset.plain = ''; return }
    const line = () => { const col = find('footer .col, footer.col')!, l = col.getBoundingClientRect().left + parseFloat(getComputedStyle(col).paddingLeft); return l > 104 ? plumb(l - 92, aim.y, l - 16 - t.needle) : plumb(9, aim.y - t.needle / 2, null) }
    /** Each page gives the thread somewhere to be: a drawing at the top, the margin while you read, and the line you sign on at the end. */
    const scenes = (): Scene[] => {
      const sign = find('.sign'), string = find('.string'), rule = find('.rule')!, main = find('main')!, first = sign ?? string, marks = !sign && !find('.wide') && list.length > 0, out: Scene[] = []
      const start = () => { const l = list[0].getBoundingClientRect().top + scrollY; return Math.max(0, l - innerHeight * 0.5) }
      if (first) out.push({ id: sign ? 'name' : 'string', section: first, stage: first, line: (w, h) => (sign ? draw(art.current, t.needle)(w, h) : taut(w, h, t.needle)), hold: (_, __, vh) => [0, sign ? 1e9 : marks ? Math.max(0, start() - vh * 0.22) : vh * 0.2] })
      if (marks) out.push({ id: 'margin', section: main, stage: find('.window')!, live: true, line, hold: (_, __, vh) => [first ? start() : 0, rule.getBoundingClientRect().top + scrollY - vh * 1.05] })
      if (!sign) out.push({ id: 'end', section: rule, stage: rule, line: (w, h) => taut(w, h, t.needle), hold: (top, h, vh) => [top + h - vh * 0.94, 1e9] })
      return out
    }
    const turn = () => { over = null; aim.on = false; list = [...document.querySelectorAll<HTMLElement>('[data-stop]')]; t.visit(scenes()) }
    t.start(); turn(); thread.current = t; void document.fonts.ready.then(() => t.layout())
    const off = new AbortController(), o = { signal: off.signal }, pick = (e: Event) => { const n = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-stop]') : null; if (n !== over) { over = n; t.wake() } }
    addEventListener('page', turn, o); document.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') pick(e) }, o); document.addEventListener('focusin', (e) => { if ((e.target as HTMLElement).matches(':focus-visible, .row')) pick(e) }, o); addEventListener('scroll', () => { over = null }, { ...o, passive: true })
    if (import.meta.env.DEV) Object.assign(window, { thread: t })
    return () => { off.abort(); t.stop(); thread.current = null }
  }, [])

  // It says hello first, then gives my name.
  useEffect(() => { let t = 0; const look = () => { if (!thread.current?.written) t = window.setTimeout(look, 120); else t = window.setTimeout(() => { if (art.current === 'hello') rest() }, 1500) }; look(); return () => clearTimeout(t) }, [rest])
  useEffect(() => { base.current = playing && !still.matches ? 'wave' : 'name'; if (playing || art.current === 'wave') rest(); thread.current?.wake() }, [playing, rest])
  useEffect(() => { root.dataset.silk = silk }, [silk])
  useLayoutEffect(() => { if (page === 'one') root.dataset.wide = ''; else delete root.dataset.wide; if (page === 'playground') root.dataset.sheet = ''; else delete root.dataset.sheet }, [page])
  // Arriving on a link to one part of a page, such as /about#end, goes straight to it.
  useEffect(() => { if (part()) void document.fonts.ready.then(() => document.getElementById(part())?.scrollIntoView({ block: 'center', behavior: 'instant' })) }, [])
  useEffect(() => { document.title = page === 'home' ? 'Amey Tarmale' : `${piece?.name ?? { work: 'Work', ui: 'UI', playground: 'Playground', about: 'About' }[page] ?? 'Not found'} | Amey Tarmale`; if (page !== 'lost') find('link[rel=canonical]')?.setAttribute('href', `https://ameytarmale.vercel.app${path}`) }, [page, piece, path])
  const wear = (s: Silk) => { setSilk(s); root.dataset.silk = s; thread.current?.recolour(rgb(s)); keep('silk', s) }
  const dye = () => { const all: Silk[] = tone ? ['match', ...names] : names; wear(all[(all.indexOf(silk) + 1) % all.length]) }
  const bar = () => find('meta[name=theme-color]')!.setAttribute('content', getComputedStyle(root).getPropertyValue('--page').trim())
  /** Changes the look of the whole page in one go. The new look opens out in a circle from whatever you pressed. */
  const change = (set: () => void, from: DOMRect, duration: number, wash?: string) => {
    if (!document.startViewTransition || still.matches) return set()
    const x = from.left + from.width / 2, y = from.top + from.height / 2, far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    // A wash of the pure colour runs ahead, seen through a hole in the old page, and the new page follows it in.
    const at = `${x}px ${y}px`, t = document.startViewTransition(set)
    if (wash) { root.dataset.wash = ''; root.style.setProperty('--wash', wash); root.style.setProperty('--at', at); void t.finished.finally(() => { delete root.dataset.wash }) }
    void t.ready.then(() => { if (wash) root.animate({ '--hole': ['0px', `${far + 2}px`] }, { duration: duration * 0.72, easing: 'cubic-bezier(.35,0,.25,1)', fill: 'forwards', pseudoElement: '::view-transition-old(root)' }); root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration, easing: 'cubic-bezier(.5,0,.15,1)', pseudoElement: '::view-transition-new(root)', delay: wash ? duration * 0.2 : 0, fill: 'both' }) }).catch(() => {})
  }
  const flip = (b: HTMLElement) => {
    const to = !dark; keep('theme', to ? 'dark' : 'light')
    change(() => { root.dataset.theme = to ? 'dark' : 'light'; bar(); flushSync(() => setDark(to)); if (silk === 'match') wear('match') }, b.getBoundingClientRect(), 620)
  }
  const paint = useCallback((id: string | null, from: DOMRect) => {
    keep('tone', id ?? ''); change(() => { if (id) root.dataset.tone = id; else delete root.dataset.tone; bar(); flushSync(() => { setTone(id); wear(id ? 'match' : 'garnet') }) }, from, 900, toneOf(id)?.slice)
  }, [])
  const show = useCallback((p: Piece, card: HTMLElement) => setOpen({ piece: p, card }), []), close = useCallback(() => setOpen(null), []), tug = useCallback(() => thread.current?.tug(0.93, 0, -260), []), signed = useCallback(() => thread.current?.tug(0.4, 0, 420), [])
  const peeks = useMemo(() => (page === 'work' ? projects.map((p) => ({ id: p.id, src: `/portfolio/${p.image}.webp` })) : page === 'ui' ? shown.map((p) => ({ id: p.id, src: p.small })) : []), [page])

  return (
    <>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); find('h1')?.focus() }}>Skip to the page</a>
      <div className="window" aria-hidden="true" />
      <Strings />
      <div className="loft" aria-hidden="true"><canvas ref={canvas} className="thread" /></div>
      <header className="col" data-page={page}>
        <a className="me" {...link('/')} aria-current={page === 'home' ? 'page' : undefined} aria-label="Amey Tarmale, home"><img src="/portfolio/amey.webp" alt="" width="60" height="60" /></a>
        <nav aria-label="Main">{([['/work', 'Work'], ['/ui', 'UI'], ['/playground', 'Playground'], ['/about', 'About']] as const).map(([to, text]) => { const here = path === to || path.startsWith(`${to}/`); return <a key={to} {...link(to)} aria-current={here ? (path === to ? 'page' : 'true') : undefined}>{text}{here && <i />}</a> })}</nav>
        <button aria-pressed={dark} aria-label="Dark mode" title={dark ? 'Light mode' : 'Dark mode'} onClick={(e) => flip(e.currentTarget)}><span key={String(dark)}>{dark ? <SunIcon /> : <MoonIcon />}</span></button>
      </header>
      <main id="main" data-page={page} key={path}>
        {piece ? <One piece={piece} onOpen={show} /> : page === 'home' ? <Home become={become} rest={rest} /> : page === 'work' ? <Work tug={tug} /> : page === 'ui' ? <Ui /> : page === 'playground' ? <Playground onOpen={show} /> : page === 'about' ? <About /> : <Lost />}
      </main>
      <footer className="col">
        <div className="close"><Sign key={path} onSigned={signed} /><Wheel now={tone} onPick={paint} /></div>
        <div className="rule" aria-hidden="true" />
        <div className="foot">
          <p>Navi Mumbai, <Clock /></p>
          <div className="tools">
            <button onClick={dye} aria-label={`Thread colour: ${silk === 'match' ? 'matching the page' : silk}. Change it`} title="Change the thread"><i className="spool" /></button>
            <button aria-pressed={sound} aria-label="Sound" title={sound ? 'Sound on' : 'Sound off'} onClick={() => { setSound(!sound); if (!sound) pluck(0.5, 0.7); setS(!sound) }}><span key={String(sound)}>{sound ? <SpeakerHighIcon /> : <SpeakerSlashIcon />}</span></button>
          </div>
        </div>
        <Source />
      </footer>
      <Peek items={peeks} />
      {open && <Player piece={open.piece} card={open.card} onClose={close} />}
    </>
  )
}

/** Signs the page when you reach the end of it. Press it to sign again. */
function Sign({ onSigned }: { onSigned: () => void }) {
  const box = useRef<HTMLButtonElement>(null), [run, setRun] = useState(0)
  useEffect(() => { const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); setRun(1) } }, { threshold: 0.9 }); io.observe(box.current!); return () => io.disconnect() }, [])
  return <button className="autograph" ref={box} onClick={() => setRun((n) => n + 1)} aria-label="Amey’s signature. Sign again" title="Sign again"><Signature run={run} onDone={onSigned} /></button>
}

/** The time where I am. Only the digits that change move. */
function Clock() {
  const read = () => new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' }), [now, set] = useState(read)
  useEffect(() => { let t = 0; const next = () => { set(read()); t = window.setTimeout(next, 60050 - (Date.now() % 60000)) }; next(); document.addEventListener('visibilitychange', next); return () => { clearTimeout(t); document.removeEventListener('visibilitychange', next) } }, [])
  return <time>{[...now].map((c, i) => <span key={i} aria-hidden="true"><span key={c}>{c}</span></span>)}<span className="hush">{now}</span></time>
}
