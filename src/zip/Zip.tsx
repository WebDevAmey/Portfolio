import { useCallback, useEffect, useLayoutEffect, useRef, useState, type DragEvent as RD, type PointerEvent as RP } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowCounterClockwise, Check, Plus, X } from '@phosphor-icons/react'
import { preview, samples } from './preview'
import { Roll, type Dial } from './Roll'
import { cling, MANY, shrink, type Cling, type Phase } from './cling'
import { LIMIT, pack, read, single, size, tidy, unpack, weigh, write, type Packed } from './archive'
import './zip.css'

type Item = Packed & { id: number; art: HTMLCanvasElement; src: string }
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches, wait = (ms: number) => new Promise((r) => setTimeout(r, calm() ? 0 : ms))
const save = (name: string, b: Uint8Array<ArrayBuffer>, type = 'application/octet-stream') => { const a = document.createElement('a'), url = URL.createObjectURL(new Blob([b], { type })); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 4000) }
const WHY: Record<string, string> = { locked: 'needs a password, so it cannot be opened here.', 'too big': 'is too big to open here.', unknown: 'was packed in a way this cannot read.' }
const many = (n: number) => n === 1 ? '1 file' : `${n} files`

/** Makes and opens real .zip files. A sticky body reaches for the files, swallows them one by one and closes itself with a zip. */
export function Zip({ onSave }: { onSave?: (name: string, zip: Uint8Array<ArrayBuffer>) => void }) {
  const [items, setItems] = useState<Item[]>([]), [phase, setPhase] = useState<Phase>('open'), [name, setName] = useState('Winter fair'), [busy, setBusy] = useState(0), [said, setSaid] = useState(''), [over, setOver] = useState(false), [opened, setOpened] = useState(false), [kept, setKept] = useState(false), [near, setNear] = useState<number | null>(null), [fed, setFed] = useState(0), [undo, setUndo] = useState<Item[] | null>(null), [ok, setOk] = useState(true), [ring, setRing] = useState(false), [tight, setTight] = useState(false), quiet = !!useReducedMotion()
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), body = useRef<HTMLButtonElement>(null), back = useRef<HTMLDivElement>(null), slider = useRef<HTMLDivElement>(null), pull = useRef<HTMLSpanElement>(null), tiles = useRef(new Map<number, HTMLElement>()), dial = useRef<Dial>(null), pick = useRef<HTMLInputElement>(null), cut = useRef<HTMLSpanElement>(null), view = useRef<Cling | null>(null), ids = useRef(0), live = useRef({ items, raw: 0, small: 0 }), hand = useRef<{ pid: number; x: number; y: number; far: number } | null>(null), used = useRef(0)
  const n = items.length, raw = items.reduce((k, i) => k + i.raw, 0), small = weigh(items), shut = phase === 'shut', working = phase === 'work', less = raw ? Math.round((1 - small / raw) * 100) : 0
  live.current = { items, raw, small }

  const mirror = useCallback((p: number, inside: number) => { // the figures follow the animation, not React
    const l = live.current; dial.current?.set(p); if (cut.current) cut.current.textContent = String(Math.round((l.raw ? 1 - l.small / l.raw : 0) * 100 * p)); setFed(inside)
  }, [])

  const add = useCallback(async (list: [string, Uint8Array<ArrayBuffer>, Date?][]) => {
    setUndo(null); setSaid(''); setBusy((k) => k + 1); const v = view.current
    try {
      const first = list[0]; let packed: Packed[], from = false, note = ''
      if (list.length === 1 && /\.zip$/i.test(first[0])) {
        try { packed = read(first[1]) } catch (e) { setSaid(`${first[0]} ${WHY[(e as Error).message] ?? 'is not a zip this can read.'}`); return }
        if (!packed.length) { setSaid(`${first[0]} is empty.`); return } from = true
      } else {
        if (live.current.raw + list.reduce((k, f) => k + f[1].length, 0) > LIMIT) { setSaid(`That is more than ${LIMIT / 1e6} MB, which is too much for a browser tab.`); return }
        packed = await Promise.all(list.map(([k, b, d]) => pack(k, b, d)))
      }
      const taken = from ? [] : live.current.items.map((i) => i.name), made: Item[] = []
      for (const [i, p] of packed.entries()) { let b: Uint8Array<ArrayBuffer>; try { b = from ? await unpack(p) : list[i][1] } catch { note = `${p.name} is damaged and was left out.`; continue } const k = single(p.name, taken); taken.push(k); const art = await preview(k, b), t = document.createElement('canvas'), z = 280 / Math.max(art.width, art.height); t.width = Math.round(art.width * z); t.height = Math.round(art.height * z); const g = t.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(art, 0, 0, t.width, t.height); made.push({ ...p, name: k, id: ++ids.current, art, src: t.toDataURL() }) }
      if (from) { setName(tidy(first[0])); setOpened(true); setItems([]); view.current?.fill([], 0); if (v) { v.ratio(shrink(made.reduce((k, i) => k + i.raw, 0), weigh(made))); await wait(200); setItems(made); await wait(30); v.arrive(); await wait(1000); v.open() } else setItems(made); setSaid(note) }
      else { if (!live.current.items.length) setOpened(false); if (v && v.phase() !== 'open') { v.open(); await wait(900) } setItems((o) => [...o, ...made]) }
    } catch { setSaid('Something in there could not be read. Try the files one at a time.') } finally { setBusy((k) => k - 1) }
  }, [])
  const files = async (l: FileList | null | undefined) => { if (!l?.length) return; const all = [...l]; if (all.reduce((k, f) => k + f.size, 0) > LIMIT) { setSaid(`That is more than ${LIMIT / 1e6} MB, which is too much for a browser tab.`); return } try { await add(await Promise.all(all.map(async (f): Promise<[string, Uint8Array<ArrayBuffer>, Date]> => [f.name, new Uint8Array(await f.arrayBuffer()), new Date(f.lastModified)]))) } catch { setSaid('A folder cannot go in. Add the files inside it.') } }
  const out = useRef((_: number) => {}); out.current = (id) => { const it = items.find((i) => i.id === id); if (!it) return; setUndo(items); setNear(null); setSaid(`${it.name} taken out.`); setItems(items.filter((i) => i.id !== id)) }

  useEffect(() => {
    const el = box.current!, v = view.current = cling(canvas.current!, { body: body.current!, back: back.current!, slider: slider.current!, pull: pull.current!, tile: (id) => tiles.current.get(id) ?? null }, { frame: mirror, state: (p) => { setPhase(p); if (p !== 'shut') setKept(false); if (p === 'work' || p === 'shut') { setNear(null); setSaid(''); setUndo(null) } }, tookOut: (id) => out.current(id), calm, squeeze: setTight }); setOk(!!v)
    const fit = () => v?.size(el.clientWidth, el.clientHeight), see = new ResizeObserver(fit); fit(); see.observe(el); let here = true
    if (!live.current.items.length) void document.fonts.load("500 20px 'Mona Sans Variable'").then(samples).then((s) => { if (here) void add(s) }).catch(() => {}); else v?.fill(live.current.items.map((i) => ({ id: i.id, ar: i.art.width / i.art.height })), live.current.items.length)
    return () => { here = false; see.disconnect(); v?.free(); view.current = null }
  }, [add, mirror])
  useLayoutEffect(() => { view.current?.ratio(shrink(live.current.raw, live.current.small)); view.current?.fill(items.map((i) => ({ id: i.id, ar: i.art.width / i.art.height })), items.length) }, [items])
  // the focus ring is only for people who move with the Tab key
  useEffect(() => { const key = (e: KeyboardEvent) => { if (e.key === 'Tab') setRing(true) }, away = () => setRing(false); addEventListener('keydown', key, true); addEventListener('pointerdown', away, true); return () => { removeEventListener('keydown', key, true); removeEventListener('pointerdown', away, true) } }, [])

  const keep = () => { const z = write(items), f = `${tidy(name)}.zip`; save(f, z, 'application/zip'); onSave?.(f, z); view.current?.saved(); setKept(true); clearTimeout(used.current); used.current = window.setTimeout(() => setKept(false), 2200) }
  const one = async (it: Item) => { save(it.name, await unpack(it)); setSaid(`Saved ${it.name}.`) }
  const act = () => { if (working) return; if (!n) pick.current!.click(); else if (shut) keep(); else view.current?.run() }
  const stay = (e: { detail: number }) => { if (!e.detail) body.current?.focus() } // the button that was pressed goes away, so a keyboard user lands on the main one
  const at = (e: { clientX: number; clientY: number }) => { const r = box.current!.getBoundingClientRect(); return [e.clientX - r.x, e.clientY - r.y] as const }
  const down = (e: RP) => { if (e.button || hand.current) return false; const [x, y] = at(e); hand.current = { pid: e.pointerId, x, y, far: 0 }; e.currentTarget.setPointerCapture(e.pointerId); return true }
  const move = (e: RP) => { const h = hand.current; if (h?.pid !== e.pointerId) return null; const [x, y] = at(e); h.far = Math.max(h.far, Math.hypot(x - h.x, y - h.y)); return h.far > 4 ? [x, y] as const : null }
  const up = (e: RP) => { const h = hand.current; if (h?.pid !== e.pointerId) return -1; hand.current = null; return h.far }
  const drag = { onDragOver: (e: RD) => { e.preventDefault(); if (!over) { setOver(true); view.current?.hot(1) } }, onDragLeave: (e: RD) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) { setOver(false); view.current?.hot(0) } }, onDrop: (e: RD) => { e.preventDefault(); setOver(false); view.current?.hot(0); void files(e.dataTransfer.files) } }
  const it = items.find((i) => i.id === near), free = phase === 'open' || phase === 'part'
  const text = over ? 'Let go to drop them in.' : busy ? 'Reading…' : tight ? 'Squeezing it all in…' : it && free ? `${it.name}, ${size(it.raw).join(' ')}` : said || (!n ? 'Drop files anywhere, or a .zip to open it.' : shut || working ? '' : n > MANY ? `${n - MANY} more are not shown. They all go in.` : opened ? 'Click a file to save it.' : phase === 'part' ? 'Click for the rest.' : 'Click a file, drag it over, or take them all.')
  const word = !n ? 'Add files' : fed ? `${fed >= MANY ? n : fed} of ${n}` : `Zip ${many(n)}`
  return (
    <main className="zp-main" {...drag}>
      <section className="zp" data-ring={ring || undefined} data-phase={phase} data-over={over || undefined} aria-label="Zip files">
        <header>
          <label className="zp-name"><span className="zp-hide">Name of the zip</span><span className="zp-grow" data-v={name || ' '}><input value={name} size={1} maxLength={40} spellCheck={false} onChange={(e) => setName(e.target.value)} onBlur={() => setName(tidy(name))} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} /></span><span>.zip</span></label>
          <button type="button" className="zp-sq" aria-label="Add files" disabled={working} onClick={() => pick.current!.click()}><Plus size={18} weight="bold" /></button><input ref={pick} type="file" multiple hidden onChange={(e) => { void files(e.target.files); e.target.value = '' }} />
        </header>
        <div ref={box} className="zp-stage" onPointerMove={(e) => { if (e.pointerType === 'mouse') view.current?.pointer(...at(e), true) }} onPointerLeave={() => view.current?.pointer(0, 0, false)}>
          <div ref={back} className="zp-back" /><canvas ref={canvas} aria-hidden="true" />
          <button ref={body} type="button" className="zp-body" aria-label={shut ? `Download ${tidy(name)}.zip` : word} aria-disabled={working || undefined} onClick={(e) => { if (!e.detail) act() }}
            onPointerEnter={(e) => { if (e.pointerType === 'mouse' && free) view.current?.hot(0.7) }} onPointerLeave={() => view.current?.hot(0)} onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) view.current?.hot(0.7) }} onBlur={() => view.current?.hot(0)}
            onPointerDown={(e) => { if (!down(e)) return; if (free) view.current?.hot(1); view.current?.tug(...at(e)) }} onPointerMove={(e) => { const p = move(e); if (p) view.current?.pointer(...p, true) }}
            onPointerUp={(e) => { const far = up(e); view.current?.letGo(); if (e.pointerType !== 'mouse') view.current?.pointer(0, 0, false); if (far >= 0 && far < 24) act(); else view.current?.hot(0) }} onPointerCancel={() => { hand.current = null; view.current?.letGo(); view.current?.hot(0) }}>
            <span className="zp-word"><span key={word}>{word}</span></span>
            <span className="zp-mark" data-kept={kept || undefined} aria-hidden="true"><b>ZIP</b><Check size={22} weight="bold" /></span>
          </button>
          {items.slice(0, MANY).map((i) => <div key={i.id} ref={(e) => { if (e) tiles.current.set(i.id, e); else tiles.current.delete(i.id) }} className="zp-file" style={{ visibility: 'hidden' }}
            onPointerEnter={(e) => { if (e.pointerType === 'mouse') setNear(i.id) }} onPointerLeave={() => setNear(null)}>
            <button type="button" className="zp-paper" disabled={!free} aria-label={opened ? `Save ${i.name}` : `Zip ${i.name}`} onClick={(e) => { if (!e.detail) { if (opened) void one(i); else { view.current?.feed(i.id); stay(e) } } }} onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) setNear(i.id) }} onBlur={() => setNear(null)}
              onPointerDown={(e) => { if (down(e)) view.current?.take(i.id, ...at(e)) }} onPointerMove={(e) => { const p = move(e); if (p) view.current?.carry(...p) }}
              onPointerUp={(e) => { const far = up(e); view.current?.drop(); if (far >= 0 && far <= 4) { if (opened) void one(i); else view.current?.feed(i.id) } }} onPointerCancel={() => { hand.current = null; view.current?.drop() }}><img src={i.src} alt="" draggable={false} /></button>
            {!opened && free && <button type="button" className="zp-x" aria-label={`Take out ${i.name}`} onClick={(e) => { out.current(i.id); stay(e) }}><X size={11} weight="bold" /></button>}
            <span className="zp-film" /></div>)}
          <div ref={slider} className="zp-slider" role="slider" tabIndex={shut ? 0 : -1} aria-hidden={!shut} aria-label="Zip" aria-orientation="vertical" aria-valuemin={0} aria-valuemax={100} aria-valuenow={shut ? 100 : 0} aria-valuetext={shut ? 'Shut' : 'Open'} data-on={shut || undefined}
            onKeyDown={(e) => { if (shut && ['ArrowDown', 'ArrowLeft', 'Home', 'Enter', ' '].includes(e.key)) { e.preventDefault(); view.current?.open() } }}
            onPointerDown={(e) => { if (shut && down(e)) { e.stopPropagation(); view.current?.slide(0) } }} onPointerMove={(e) => { const p = move(e); if (p && hand.current) view.current?.slide((p[1] - hand.current.y) / view.current.track()) }}
            onPointerUp={(e) => { const far = up(e); if (far < 0) return; if (far < 5) view.current?.open(); else view.current?.slide(null) }} onPointerCancel={() => { hand.current = null; view.current?.slide(0); view.current?.slide(null) }}><i><svg viewBox="0 0 24 26" aria-hidden="true"><defs><linearGradient id="zp-ink" x2="0" y2="1"><stop stopColor="#3a3f45" /><stop offset="1" stopColor="#0f1113" /></linearGradient></defs><path fill="url(#zp-ink)" d="M5 1h14a4 4 0 0 1 3.9 4.7l-2.5 14.6A5.6 5.6 0 0 1 14.9 25H9.1a5.6 5.6 0 0 1-5.5-4.7L1.1 5.7A4 4 0 0 1 5 1Z" /><rect x="9" y="5" width="6" height="13" rx="3" fill="#6a7077" /></svg></i><span ref={pull}><svg viewBox="0 0 12 34" aria-hidden="true"><path fill="#f6b308" stroke="#f6b308" strokeWidth="3.5" strokeLinejoin="round" d="M6 0a5 5 0 0 1 5 5l1 22.5a6 6 0 0 1-12 0L1 5a5 5 0 0 1 5-5Z" /><path fill="url(#zp-ink)" fillRule="evenodd" d="M6 0a5 5 0 0 1 5 5l1 22.500a6 6 0 0 1-12 0L1 5a5 5 0 0 1 5-5Zm0 3a2 2 0 0 0-2 2v2.500a2 2 0 0 0 4 0V5a2 2 0 0 0-2-2Zm0 11a2.200 2.200 0 0 0-2.200 2.200V27a2.200 2.200 0 0 0 4.400 0V16.200A2.200 2.200 0 0 0 6 14Z" /></svg></span></div>
          {!ok && <p className="zp-no">The animation cannot be drawn in this browser. <button type="button" className="zp-quiet" onClick={keep}>Download the zip</button></p>}
        </div>
        <footer>
          <div className="zp-size"><Roll ref={dial} from={raw} to={small} /><span className="zp-less" data-on={(n > 0 && less > 0 && (shut || fed > 0)) || undefined}><span ref={cut}>0</span>% smaller</span></div>
          <p role="status"><AnimatePresence mode="popLayout" initial={false}><motion.span key={text} initial={{ opacity: 0, y: quiet ? 0 : 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: quiet ? 0 : -4, transition: { duration: 0.1 } }} transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}>{text}</motion.span></AnimatePresence></p>
          {undo ? <button type="button" className="zp-quiet" onClick={(e) => { stay(e); setItems(undo); setUndo(null); setSaid('Put back.') }}>Undo</button> : phase === 'part' ? <button type="button" className="zp-quiet" onClick={(e) => { view.current?.open(); stay(e) }}>Let go</button> : null}
          <AnimatePresence initial={false}>{shut && <motion.div className="zp-act" data-kept={kept || undefined} initial={{ opacity: 0, scale: quiet ? 1 : 0.94, y: quiet ? 0 : 8 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: quiet ? 1 : 0.97, transition: { duration: 0.12 } }} transition={{ type: 'spring', duration: 0.4, bounce: 0.25 }}>
            <svg className="zp-hide" aria-hidden="true"><filter id="zp-goo" x="-10%" y="-40%" width="120%" height="180%" colorInterpolationFilters="sRGB"><feGaussianBlur stdDeviation="4" /><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 22 -9" /></filter></svg><span className="zp-skin" aria-hidden="true"><i /><i /></span>
            <button type="button" className="zp-go" onClick={keep}><AnimatePresence mode="popLayout" initial={false}><motion.span key={String(kept)} initial={{ opacity: 0, filter: 'blur(3px)' }} animate={{ opacity: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, filter: 'blur(3px)', transition: { duration: 0.12 } }} transition={{ duration: 0.2 }}>{kept ? 'Saved' : 'Download'}</motion.span></AnimatePresence></button>
            <button type="button" className="zp-dot" aria-label="Open it again" title="Open it again" onClick={(e) => { view.current?.open(); stay(e) }}><ArrowCounterClockwise size={17} weight="bold" /></button>
          </motion.div>}</AnimatePresence>
        </footer>
      </section>
    </main>
  )
}
