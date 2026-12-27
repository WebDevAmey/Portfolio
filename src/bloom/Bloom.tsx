import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Flower } from './flower'
import { chord, pluck } from './sound'
import { SPECIES, SPECIES_KEYS, type Species } from './species'
import './bloom.css'

const PETAL_MIN = 5
const MIN = 3
const MAX = 12
const STEP = Math.PI / 6 // one petal per 30 degrees, like the hours on a clock
const HOLD_MS = 700

export type Day = { minutes: number; petals: number; species: Species } | null
type Phase = 'set' | 'closing' | 'running' | 'paused' | 'done' | 'planting'

export type BloomProps = {
  /** Monday first. Leave today and later days null if nothing is planted yet. */
  week: Day[]
  today: number
  /** 1 is real time. Higher values fast-forward, for previews. */
  speed?: number
  sound?: boolean
  onPlant?: (session: { minutes: number; species: Species; task: string }) => void
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const hours = (m: number) => (m < 60 ? `${m}m` : m % 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m / 60}h`)
const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`

/** Text that crossfades through a little blur when it changes. */
function Swap({ children, className = '' }: { children: string; className?: string }) {
  return (
    <span className={`bl-swap ${className}`}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={children} className="bl-swap-in"
          initial={{ opacity: 0, transform: 'translateY(7px)', filter: 'blur(4px)' }}
          animate={{ opacity: 1, transform: 'translateY(0px)', filter: 'blur(0px)' }}
          exit={{ opacity: 0, transform: 'translateY(-7px)', filter: 'blur(4px)', transition: { duration: 0.14 } }}
          transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}>
          {children}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

/** One digit. The old figure leaves as the new one arrives; skipped when it changes too fast to read. */
function Digit({ value, up }: { value: string; up: boolean }) {
  const el = useRef<HTMLSpanElement>(null)
  const prev = useRef(value)
  const at = useRef(0)
  useLayoutEffect(() => {
    const old = prev.current
    if (old === value || !el.current) return
    prev.current = value
    const now = performance.now(), quick = now - at.current < 170
    at.current = now
    if (quick || calm()) return
    const d = up ? 1 : -1, face = el.current.firstElementChild!
    const ghost = face.cloneNode() as HTMLElement
    ghost.textContent = old
    ghost.className = 'bl-digit-ghost'
    ghost.ariaHidden = 'true'
    el.current.append(ghost)
    const ease = 'cubic-bezier(.23,1,.32,1)'
    face.animate([{ transform: `translateY(${d * 0.42}em)`, opacity: 0, filter: 'blur(5px)' }, { transform: 'none', opacity: 1, filter: 'blur(0)' }], { duration: 300, easing: ease })
    ghost.animate([{ transform: 'none', opacity: 1, filter: 'blur(0)' }, { transform: `translateY(${d * -0.42}em)`, opacity: 0, filter: 'blur(5px)' }], { duration: 200, easing: ease, fill: 'forwards' }).onfinish = () => ghost.remove()
  }, [value, up])
  return <span ref={el} className={value === ':' ? 'bl-digit bl-colon' : 'bl-digit'}><span>{value}</span></span>
}
function Figure({ text, up }: { text: string; up: boolean }) {
  // keyed from the right so the units column keeps its identity
  return <span className="bl-figure" aria-hidden="true">{[...text].map((c, i) => <Digit key={text.length - i} value={c} up={up} />)}</span>
}

function Fold({ open, children, className = '' }: { open: boolean; children: React.ReactNode; className?: string }) {
  return <div className={`bl-fold ${className}`} data-open={open} inert={!open}><div><div className="bl-fold-in">{children}</div></div></div>
}

function Head({ draw, sig }: { draw: () => HTMLCanvasElement | undefined; sig: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => { const c = draw(); if (c) ref.current?.replaceChildren(c) }, [sig]) // eslint-disable-line
  return <span ref={ref} className="bl-head-art" />
}

export function Bloom({ week: initialWeek, today, speed = 1, sound = true, onPlant }: BloomProps) {
  const [phase, setPhase] = useState<Phase>('set')
  const [petals, setPetals] = useState(5)
  const [species, setSpecies] = useState<Species>('poppy')
  const [task, setTask] = useState('Draft the launch post')
  const [week, setWeek] = useState(initialWeek)
  const [left, setLeft] = useState(0)
  const [opened, setOpened] = useState(0)
  const [kept, setKept] = useState(5)
  const [up, setUp] = useState(true)
  const [peek, setPeek] = useState<number | null>(null)
  const [ready, setReady] = useState(false)
  const [turned, setTurned] = useState(false)
  const [holding, setHolding] = useState(false)

  const canvas = useRef<HTMLCanvasElement>(null)
  const dial = useRef<HTMLDivElement>(null)
  const heads = useRef<(HTMLSpanElement | null)[]>([])
  const flower = useRef<Flower | null>(null)
  const elapsed = useRef(0)
  const holdTimer = useRef(0)
  const live = useRef({ petals, speed, sound, phase })
  live.current = { petals, speed, sound, phase }
  const ids = useId()

  const note = useCallback((n: number, g?: number) => { if (live.current.sound) pluck(n, g) }, [])

  useLayoutEffect(() => {
    const c = canvas.current!
    const size = () => { const px = Math.round(c.clientWidth * Math.min(2, devicePixelRatio || 1)); if (px && c.width !== px) { c.width = c.height = px; flower.current?.resize() } }
    size()
    const f = (flower.current = new Flower(c, 5, 'poppy', calm()))
    setReady(true)
    f.sprout()
    const ro = new ResizeObserver(size)
    ro.observe(c)
    return () => { ro.disconnect(); f.destroy(); flower.current = null }
  }, [])

  /* ---- setting the time ---- */

  const choose = useCallback((n: number) => {
    const next = Math.max(MIN, Math.min(MAX, n)), cur = live.current.petals
    if (next === cur) return
    live.current.petals = next
    setUp(next > cur); setPetals(next)
    flower.current?.setCount(next)
    note(next - 1)
    navigator.vibrate?.(4)
  }, [note])

  const drag = useRef<null | { id: number; a: number; acc: number; from: number; v: number; t: number }>(null)
  const angleAt = (e: React.PointerEvent) => {
    const r = dial.current!.getBoundingClientRect(), x = e.clientX - r.x - r.width / 2, y = e.clientY - r.y - r.height / 2
    return { a: Math.atan2(x, -y), d: Math.hypot(x, y), x: x / (r.width / 2), y: -y / (r.width / 2) }
  }
  const onDown = (e: React.PointerEvent) => {
    if (phase !== 'set' || drag.current || e.button) return
    dial.current!.setPointerCapture(e.pointerId)
    drag.current = { id: e.pointerId, a: angleAt(e).a, acc: 0, from: petals, v: 0, t: e.timeStamp }
    flower.current?.grab()
  }
  const onMove = (e: React.PointerEvent) => {
    const p = angleAt(e), g = drag.current
    if (e.pointerType === 'mouse' || g) flower.current?.pointer(p.x, p.y, true)
    if (!g || g.id !== e.pointerId) return
    let d = p.a - g.a
    if (d > Math.PI) d -= 2 * Math.PI
    if (d < -Math.PI) d += 2 * Math.PI
    g.a = p.a
    if (p.d < 22) return // too close to the centre for an angle to mean anything
    const dt = Math.max(1, e.timeStamp - g.t)
    g.v = g.v * 0.6 + (d / dt) * 1000 * 0.4; g.t = e.timeStamp
    g.acc += d
    const lo = (MIN - g.from) * STEP, hi = (MAX - g.from) * STEP
    const over = g.acc > hi ? g.acc - hi : g.acc < lo ? g.acc - lo : 0
    const soft = Math.sign(over) * 0.5 * (1 - Math.exp(-Math.abs(over) * 0.8)) // the stem resists past either end
    flower.current?.turn(g.acc - over + soft)
    choose(g.from + Math.round(g.acc / STEP))
    if (Math.abs(g.acc) > STEP * 0.6) setTurned(true)
  }
  const onUp = (e: React.PointerEvent) => {
    const g = drag.current
    if (!g || g.id !== e.pointerId) return
    drag.current = null
    flower.current?.letGo(e.timeStamp - g.t > 80 ? 0 : g.v)
    if (e.pointerType !== 'mouse') flower.current?.pointer(0, 0, false)
  }
  const onKey = (e: React.KeyboardEvent) => {
    if (phase !== 'set') return
    const to = { ArrowUp: petals + 1, ArrowRight: petals + 1, ArrowDown: petals - 1, ArrowLeft: petals - 1, PageUp: petals + 3, PageDown: petals - 3, Home: MIN, End: MAX }[e.key]
    if (to !== undefined) { e.preventDefault(); choose(to) }
  }

  const paint = (s: Species) => { setSpecies(s); flower.current?.setSpecies(s); note(SPECIES_KEYS.indexOf(s) * 2, 0.035) }

  /* ---- running ---- */

  const start = () => {
    const total = petals * PETAL_MIN * 60
    elapsed.current = 0
    setUp(false); setLeft(total); setOpened(0); setPhase('closing')
    if (sound) chord([5, 3, 0], 0.06)
    flower.current?.close(() => {
      if (live.current.phase !== 'closing') return
      flower.current?.setProgress(0); setPhase('running')
    })
  }

  const finish = useCallback((n: number) => {
    setKept(n); setUp(true); setPhase('done')
    flower.current?.setCount(n)
    flower.current?.finish()
    if (live.current.sound) chord([0, 2, 4, 5, 7], 0.075)
    navigator.vibrate?.([10, 40, 14])
  }, [])

  useEffect(() => {
    if (phase !== 'running') return
    let last = performance.now()
    const total = live.current.petals * PETAL_MIN * 60
    const tick = () => {
      const now = performance.now()
      const before = Math.floor(elapsed.current / (PETAL_MIN * 60))
      elapsed.current = Math.min(total, elapsed.current + ((now - last) / 1000) * live.current.speed)
      last = now
      const p = elapsed.current / (PETAL_MIN * 60), n = Math.floor(p)
      setLeft(Math.ceil(total - elapsed.current)); setOpened(n)
      if (elapsed.current >= total) { clearInterval(id); finish(live.current.petals); return }
      flower.current?.setProgress(p)
      if (n > before) note(n + 1)
    }
    const id = setInterval(tick, 50)
    return () => clearInterval(id)
  }, [phase, finish, note])

  const pause = () => {
    const on = phase === 'running'
    setPhase(on ? 'paused' : 'running')
    flower.current?.setPaused(on)
    note(on ? 1 : 4)
  }

  const endEarly = () => {
    setHolding(false)
    const n = Math.floor(elapsed.current / (PETAL_MIN * 60)), f = flower.current
    if (n > 0) { f?.drop(n); finish(n); return }
    setUp(true); setPhase('set')
    f?.setPaused(false); f?.setProgress(null)
    note(0)
  }
  const holdStart = () => {
    if (holdTimer.current) return
    setHolding(true)
    holdTimer.current = window.setTimeout(() => { holdTimer.current = 0; endEarly() }, HOLD_MS)
  }
  const holdStop = () => { clearTimeout(holdTimer.current); holdTimer.current = 0; setHolding(false) }
  useEffect(() => () => clearTimeout(holdTimer.current), [])

  /* ---- planting ---- */

  const plant = () => {
    const f = flower.current, box = canvas.current
    if (!f || !box) return
    const minutes = kept * PETAL_MIN
    const from = box.getBoundingClientRect(), size = from.width / Flower.VIEW
    const art = f.still(species, kept, 640)
    const settle = () => {
      setPhase('set'); setUp(true)
      f.setCount(live.current.petals)
      f.sprout()
      onPlant?.({ minutes, species, task })
    }
    const land = () => {
      setWeek((w) => w.map((d, i) => (i === today ? { minutes: (d?.minutes ?? 0) + minutes, petals: kept, species } : d)))
      if (live.current.sound) chord([7, 9], 0.06)
    }
    f.vanish()
    setPhase('planting'); setPeek(null)
    if (calm()) { land(); settle(); return }

    // The flower and three fading echoes travel one arc to today's stem.
    const layers = [0, 1, 2, 3].map((i) => {
      const c = i ? document.createElement('canvas') : art
      if (i) { c.width = c.height = art.width; c.getContext('2d')!.drawImage(art, 0, 0) }
      c.className = 'bl-flight'
      c.style.cssText = `width:${size}px;height:${size}px;opacity:${[1, 0.34, 0.2, 0.1][i]};filter:blur(${[0, 2, 5, 9][i]}px);z-index:${60 - i}`
      document.body.append(c)
      return c
    })
    const x0 = from.x + from.width / 2, y0 = from.y + from.height / 2, T = 820, t0 = performance.now()
    const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)
    const fly = (now: number) => {
      const head = heads.current[today]?.getBoundingClientRect()
      if (!head) { layers.forEach((l) => l.remove()); land(); settle(); return }
      const x1 = head.x + head.width / 2, y1 = head.y + head.height / 2, k1 = head.width / size
      layers.forEach((l, i) => {
        const t = Math.max(0, Math.min(1, (now - t0 - i * 26) / T)), e = ease(t), shrink = ease(Math.min(1, t * 1.12))
        const x = x0 + (x1 - x0) * e + Math.sin(t * Math.PI) * -46
        const y = y0 + (y1 - y0) * e - Math.sin(t * Math.PI) * 54
        l.style.transform = `translate(${x - size / 2}px,${y - size / 2}px) scale(${1 + (k1 - 1) * shrink}) rotate(${e * 150}deg)`
      })
      if (now - t0 < T) { requestAnimationFrame(fly); return }
      layers.forEach((l) => l.remove())
      land()
      setTimeout(settle, 260)
    }
    requestAnimationFrame(fly)
  }

  /* ---- view ---- */

  const setting = phase === 'set', going = phase === 'closing' || phase === 'running' || phase === 'paused'
  const weekOpen = setting || phase === 'planting'
  const total = week.reduce((s, d) => s + (d?.minutes ?? 0), 0)
  const figure = going ? clock(left) : String((phase === 'done' || phase === 'planting' ? kept : petals) * PETAL_MIN)
  const status = {
    set: turned ? `${petals} petals, five minutes each` : 'Turn the flower to set your time',
    closing: 'Closing up',
    running: `${opened} of ${petals} petals open`,
    paused: 'Paused',
    done: kept === petals ? 'In full bloom' : `${kept} ${kept === 1 ? 'petal' : 'petals'} kept`,
    planting: 'Planting',
  }[phase]
  const action = { set: 'Start', closing: 'Pause', running: 'Pause', paused: 'Resume', done: 'Plant it', planting: 'Plant it' }[phase]

  return (
    <section className="bl" data-phase={phase} aria-label="Bloom focus timer" style={{ '--deep': SPECIES[species].css.deep, '--mid': SPECIES[species].css.mid, '--tip': SPECIES[species].css.tip } as React.CSSProperties}>
      <div className="bl-stage">
        <canvas ref={canvas} aria-hidden="true" />
        <div ref={dial} className="bl-dial" role="slider" tabIndex={setting ? 0 : -1} aria-label="Focus time" aria-disabled={!setting}
          aria-valuemin={MIN * PETAL_MIN} aria-valuemax={MAX * PETAL_MIN} aria-valuenow={petals * PETAL_MIN} aria-valuetext={`${petals * PETAL_MIN} minutes, ${petals} petals`}
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
          onPointerLeave={() => !drag.current && flower.current?.pointer(0, 0, false)} onKeyDown={onKey} />
      </div>

      <div className="bl-time">
        <button className="bl-nudge" data-show={setting} inert={!setting} disabled={petals === MIN} aria-label="Five minutes less" onClick={() => { choose(petals - 1); setTurned(true) }}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10h10" /></svg>
        </button>
        <div className="bl-read" role="timer" aria-label={going ? `${Math.ceil(left / 60)} minutes left` : `${figure} minutes`}>
          <Figure text={figure} up={up} />
          <span className="bl-unit" data-show={!going} aria-hidden="true">min</span>
        </div>
        <button className="bl-nudge" data-show={setting} inert={!setting} disabled={petals === MAX} aria-label="Five minutes more" onClick={() => { choose(petals + 1); setTurned(true) }}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10h10M10 5v10" /></svg>
        </button>
      </div>
      <p className="bl-status" aria-live="polite"><Swap>{status}</Swap></p>

      <Fold open={setting}>
        <div className="bl-field">
          <label className="bl-sr" htmlFor={`${ids}task`}>What are you working on?</label>
          <input id={`${ids}task`} value={task} maxLength={48} placeholder="What are you working on?" autoComplete="off" onChange={(e) => setTask(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
          <div className="bl-swatches" role="radiogroup" aria-label="Flower">
            {SPECIES_KEYS.map((s) => (
              <label key={s} title={SPECIES[s].name} style={{ '--a': SPECIES[s].css.mid, '--b': SPECIES[s].css.tip, '--c': SPECIES[s].css.deep } as React.CSSProperties}>
                <input type="radio" name={`${ids}sp`} checked={s === species} onChange={() => paint(s)} aria-label={SPECIES[s].name} />
                <i />
              </label>
            ))}
          </div>
        </div>
      </Fold>
      <Fold open={!setting && phase !== 'planting' && !!task.trim()}>
        <p className="bl-task">{task}</p>
      </Fold>

      <div className="bl-actions" data-split={going}>
        <button className="bl-main" disabled={phase === 'closing' || phase === 'planting'} onClick={setting ? start : phase === 'done' ? plant : pause}><Swap>{action}</Swap></button>
        <div inert={!going || phase === 'closing'}>
          <button className="bl-end" data-holding={holding} onPointerDown={(e) => { if (!e.button) { e.currentTarget.setPointerCapture(e.pointerId); holdStart() } }} onPointerUp={holdStop} onPointerCancel={holdStop} onContextMenu={(e) => e.preventDefault()}
            onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); holdStart() } }} onKeyUp={holdStop} onBlur={holdStop} aria-label="Hold to end early">
            <span>Hold to end</span><span className="bl-end-fill" aria-hidden="true">Hold to end</span>
          </button>
        </div>
      </div>

      <Fold open={weekOpen} className="bl-week-fold">
        <div className="bl-week">
          <div className="bl-week-top">
            <Swap>{peek === null ? 'This week' : DAYS[peek]}</Swap>
            <Swap className="bl-week-sum">{peek === null ? hours(total) : week[peek] ? hours(week[peek].minutes) : peek > today ? 'Still to come' : 'Nothing yet'}</Swap>
          </div>
          <ul className="bl-bed" onPointerLeave={() => setPeek(null)}>
            {week.map((d, i) => {
              const soon = i === today && phase === 'planting', mins = (d?.minutes ?? 0) + (soon && !d ? kept * PETAL_MIN : 0)
              const tall = mins ? 16 + Math.min(1, mins / 150) * 34 : 0
              return (
                <li key={i} data-today={i === today} data-grown={!!mins}>
                  <button type="button" onPointerEnter={(e) => e.pointerType === 'mouse' && setPeek(i)} onFocus={() => setPeek(i)} onBlur={() => setPeek(null)} onClick={() => setPeek(i)} aria-label={`${DAYS[i]}: ${d ? hours(d.minutes) : 'nothing planted'}`}>
                    <span className="bl-plant">
                      <span className="bl-stem" style={{ transform: `scaleY(${tall / 50})` }} />
                      <svg className="bl-leaf" viewBox="0 0 12 8" aria-hidden="true" style={{ transform: `translateY(${-tall * 0.36}px)` }}><path d="M0 7.4C1 2.6 5.4.2 11.6.6 10.6 5.4 6 8.2 0 7.4Z" /></svg>
                      <span className="bl-head" ref={(el) => { heads.current[i] = el }} style={{ transform: `translateY(${-tall}px)` }}>
                        {ready && d && <Head sig={`${d.species}${d.petals}${d.minutes}`} draw={() => flower.current?.still(d.species, d.petals, 128)} />}
                      </span>
                    </span>
                    <span className="bl-day">{DAYS[i][0]}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      </Fold>
    </section>
  )
}
