import { ArrowRight, Bell, BellSlash } from '@phosphor-icons/react'
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { allUp, pct, services, span, uptime } from './data'
import { APART, bayer, buzz, calm, Card, clamp, css, JOINED, Num, rgb, smooth, Spring, Swap, Tick, Toggle, useCanvas, useJoin, useSkin, useTask, Word } from './kit'

const green = rgb('#0b9a5d'), mint = rgb('#7fe3b0'), H = 18, STEP = 2
const dayName = (ago: number) => (ago === 0 ? 'today' : new Date(Date.now() - ago * 864e5).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }))
const heat = (min: number) => (min >= 60 ? '#e5342b' : '#f08a00')

/** Ninety days of four services. A steady service is an unbroken ribbon. It thins where it was slow to answer and snaps where it was down. */
export function Uptime() {
  const [range, setRange] = useState<'30' | '90'>('90'), [at, setAt] = useState<null | [row: number, ago: number]>(null), [watched, setWatched] = useState(false), days = +range
  const waves = useRef(services.map(() => ({ x: 0, age: 9, size: 1 })))
  const m = useMemo(() => ({ span: new Spring(90, 70, 15), open: new Spring(0, 40, 12.6), x: new Spring(0, 320, 34), swell: services.map(() => new Spring(0, 190, 19)) }), [])
  const [ref, wake] = useCanvas((g, w, h, dt) => {
    m.span.to = days; m.open.to = 1; let moving = false
    for (const s of [m.span, m.open, m.x, ...m.swell]) if (s.step(dt)) moving = true
    for (const v of waves.current) if (v.age < 1.6) { v.age += dt; moving = true }
    const n = m.span.x, dw = w / n, row = h / services.length, X = (ago: number) => w - (ago + 0.5) * dw
    services.forEach((s, r) => {
      const cy = row * (r + 0.5), hits = Object.entries(s.down).map(([a, min]) => [X(+a), min] as const), end = w * clamp(m.open.x * 1.25 - r * 0.08)
      // a touch runs along the ribbon both ways and dies out
      const v = waves.current[r], roll = (x: number) => { if (v.age >= 1.6) return 0; const far = Math.abs(x - v.x) - v.age * 420; return v.size * 7 * Math.exp(-(far * far) / 700) * Math.exp(-v.age * 1.9) * smooth(1.6, 1.1, v.age) }
      const half = (x: number) => { let t = 1; for (const [c, min] of hits) { const wide = Math.max(6, dw * 0.6); t -= clamp(0.35 + Math.sqrt(min / 60) * 0.68, 0, 1.25) * Math.exp(-((x - c) ** 2) / (2 * wide * wide)) } const cap = Math.min(x, end - x); return Math.max(0, t * H / 2 * (cap < H / 2 ? Math.sqrt(clamp(1 - (1 - cap / (H / 2)) ** 2)) : 1)) + (t > 0.2 && cap > 0 ? roll(x) * Math.min(1, cap / 14) + m.swell[r].x * 5 * Math.exp(-((x - m.x.x) ** 2) / 260) : 0) }
      const path = new Path2D(), hs: number[] = []; for (let x = 0; x <= end; x += STEP) hs.push(half(x))
      hs.forEach((v, i) => path.lineTo(i * STEP, cy - v)); for (let i = hs.length - 1; i >= 0; i--) path.lineTo(i * STEP, cy + hs[i]); path.closePath()
      g.fillStyle = css(green); g.fill(path); g.save(); g.clip(path); g.fillStyle = css(mint)
      for (let j = 0, y = cy - 18; y < cy + 18; y += 3, j++) for (let i = 0, x = 0; x < end; x += 3, i++) if (bayer(i, j) < 0.62 * (1 - x / w) ** 1.3 + m.swell[r].x * 0.5 * Math.exp(-((x - m.x.x) ** 2) / 900)) g.fillRect(x, y, 2, 2)
      g.restore()
      for (const [c, min] of hits) if (c < end && c > -8) { g.fillStyle = heat(min); g.beginPath(); g.arc(c, cy, (min >= 60 ? 4.5 : 3) * (1 + 0.35 * m.swell[r].x * Math.exp(-((c - m.x.x) ** 2) / 60)), 0, 7); g.fill() }
    })
    return moving
  })
  useEffect(wake, [range, wake])
  const show = (r: number, ago: number, w: number) => { const x = w - (ago + 0.5) * (w / days), was = m.swell.some((s) => s.to); m.x.to = x; if (!was) m.x.x = x; m.swell.forEach((s, i) => { s.to = i === r && !calm() ? 1 : 0 }); setAt([r, ago]); wake() }
  const hide = () => { m.swell.forEach((s) => { s.to = 0 }); setAt(null); wake() }
  const touch = (r: number, x: number, size: number) => { if (calm()) return; waves.current[r] = { x, age: 0, size }; wake() }
  const watch = (on: boolean) => { setWatched(on); if (on) services.forEach((_, r) => setTimeout(() => touch(r, ref.current?.clientWidth ?? 0, 1.3), r * 70)) }
  const point = (r: number) => (e: React.PointerEvent) => { const b = e.currentTarget.getBoundingClientRect(); let ago = clamp(Math.floor((1 - (e.clientX - b.left) / b.width) * days), 0, days - 1); for (const d of Object.keys(services[r].down)) if (+d < days && Math.abs((+d - ago) * b.width / days) < 8) ago = +d; show(r, ago, b.width) }
  const min = at ? services[at[0]].down[at[1]] ?? 0 : 0
  return (
    <Card name="Uptime" wide accent="#087a49">
      <header><h2>Uptime</h2><Toggle label="Range" options={[['30', '30 days'], ['90', '90 days']]} value={range} onChange={(v) => { setRange(v); hide() }} /></header>
      <Num text={`${at ? pct(100 * (1 - min / 1440)) : pct(allUp(days))}%`} />
      <p className="sub"><Swap>{!at ? 'All services are up right now' : `${services[at[0]].name}, ${dayName(at[1])}: ${min ? `down ${span(min)}` : 'no downtime'}`}</Swap></p>
      <div className="lanes">
        <ul>{services.map((s) => <li key={s.name}>{s.name}</li>)}</ul>
        <div className="ribbon" onPointerLeave={hide}><canvas ref={ref} aria-hidden />
          {services.map((s, r) => <div key={s.name} className="lane" role="slider" tabIndex={0} aria-label={`${s.name}, day by day`} aria-valuemin={0} aria-valuemax={days - 1} aria-valuenow={days - 1 - (at?.[0] === r ? at[1] : 0)} aria-valuetext={`${dayName(at?.[0] === r ? at[1] : 0)}, ${services[r].down[at?.[0] === r ? at[1] : 0] ? `down ${span(services[r].down[at![1]])}` : 'no downtime'}`}
            onPointerMove={point(r)} onPointerDown={(e) => { point(r)(e); touch(r, e.nativeEvent.offsetX, 1); buzz(5) }} onFocus={(e) => e.currentTarget.matches(':focus-visible') && show(r, 0, e.currentTarget.clientWidth)} onBlur={hide}
            onKeyDown={(e) => { const now = at?.[0] === r ? at[1] : 0, to = { ArrowLeft: now + 1, ArrowRight: now - 1, Home: days - 1, End: 0 }[e.key]; if (to !== undefined) { e.preventDefault(); show(r, clamp(to, 0, days - 1), e.currentTarget.clientWidth) } }} />)}
          <span className="live" data-on={watched} aria-hidden>{services.map((s) => <i key={s.name} />)}</span>
        </div>
        <ul>{services.map((s, i) => <li key={s.name}>{pct(uptime(i, days))}%</li>)}</ul>
      </div>
      <div className="ends"><span>{dayName(days - 1)}</span><span>Today</span></div>
      <footer><p className="marks"><span><i style={{ background: heat(1) }} />Under an hour</span><span><i style={{ background: heat(60) }} />An hour or more</span></p><Alerts onChange={watch} /></footer>
    </Card>
  )
}
const good = (v: string) => /^\S+@\S+\.\S+$/.test(v)
/** The button opens into the field you need next, checks it as a row of beads, then closes round the answer. */
function Alerts({ onChange }: { onChange: (on: boolean) => void }) {
  const id = useId().replace(/\W/g, ''), [step, setStep] = useState<'ask' | 'type' | 'done'>('ask'), [mail, setMail] = useState(''), [bad, setBad] = useState(false), [working, run] = useTask(1000), { held, join, part, meet } = useJoin(), busy = working && !held, [near, setNear] = useState(false), [apart, setApart] = useState(false), [w, setW] = useState(98)
  const field = useRef<HTMLInputElement>(null), size = useRef<HTMLSpanElement>(null), root = useRef<HTMLFormElement>(null), main = useRef<HTMLButtonElement>(null)
  const mode = busy ? 'busy' : step === 'done' ? 'done' : 'rest', text = step === 'done' ? 'Alerts on' : 'Get alerts', body = step === 'type' ? 204 : w, joined = held && !busy && step !== 'done', end = joined ? JOINED.end : step !== 'done' || apart ? APART : 0
  const { skin, word, tip } = useSkin({ mode, w: body, end, nudge: joined ? JOINED.nudge : step === 'ask' && near ? 3 : 0 })
  useLayoutEffect(() => { const fit = () => setW(Math.ceil(size.current!.offsetWidth) + 32 + (step === 'done' ? 20 : 0)); fit(); document.fonts.ready.then(fit) }, [step])
  useEffect(() => { if (step === 'type') field.current!.focus({ preventScroll: true }); if (step !== 'done') return setApart(false); const t = setTimeout(() => setApart(true), 260); return () => clearTimeout(t) }, [step])
  const refuse = () => { setBad(true); field.current!.focus(); buzz([14, 60, 14]); if (!calm()) root.current!.animate([0, -8, 7, -5, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 460, easing: 'cubic-bezier(.36,0,.2,1)' }) }
  const submit = (e: React.FormEvent) => { e.preventDefault(); if (working || step === 'done') return; if (step === 'ask') { meet(); return setStep('type') } if (!good(mail)) { part(); return refuse() } setBad(false); meet(); main.current!.focus({ preventScroll: true }); run(() => { setStep('done'); onChange(true) }) }
  const back = (e: React.KeyboardEvent) => { if (e.key !== 'Escape' || step !== 'type' || working) return; setStep('ask'); setBad(false); main.current!.focus({ preventScroll: true }) }
  return (
    <form ref={root} className="act alerts" data-mode={mode} data-step={busy ? 'busy' : step} noValidate onSubmit={submit} onKeyDown={back} style={{ width: busy ? 90 : body + APART }} onPointerEnter={(e) => e.pointerType === 'mouse' && setNear(true)} onPointerLeave={() => { setNear(false); if (held && !working) part() }}>
      {skin}<span ref={size} className="sizer" aria-hidden>{text}</span>
      <button ref={main} type="submit" className="main" aria-label={working ? 'Checking' : step === 'type' ? 'Turn on alerts' : text} aria-disabled={working || mode !== 'rest'} onPointerDown={(e) => e.button === 0 && !working && step !== 'done' && join()} style={step === 'type' && !busy ? { left: 'auto', width: 40 } : step === 'done' ? { width: w, right: end, left: 'auto' } : undefined}>
        {step !== 'type' && <span className="word" ref={word} style={{ width: body, right: step === 'done' ? 0 : end }}><Word id={busy ? 'busy' : step} wait={step === 'done' ? 0.22 : 0}>{busy ? null : step === 'done' ? <><Tick />{text}</> : text}</Word></span>}
      </button>
      <input ref={field} type="email" aria-label="Email for alerts" aria-invalid={bad} aria-describedby={`${id}e`} placeholder="you@company.com" autoComplete="email" value={mail} disabled={step !== 'type' || working} style={{ width: step === 'type' ? 204 : 0 }} onChange={(e) => { setMail(e.target.value); setBad(false) }} />
      <span className="tip" ref={tip} aria-hidden><Word id={busy ? 'busy' : step === 'done' ? (apart ? 'off' : 'none') : step}>{busy ? null : step === 'ask' ? <Bell weight="fill" /> : step === 'type' ? <ArrowRight weight="bold" /> : apart ? <BellSlash weight="bold" /> : null}</Word></span>
      {step === 'done' && apart && <button type="button" className="undo" aria-label="Turn alerts off" title="Turn alerts off" onClick={() => { setStep('ask'); onChange(false); main.current!.focus({ preventScroll: true }) }} />}
      {step === 'done' && <i className="burst" aria-hidden style={{ width: w }} />}
      <span id={`${id}e`} className="err" role="status">{bad ? 'Enter a full email address' : <span className="sr">{working ? 'Checking' : step === 'done' ? 'Alerts are on' : ''}</span>}</span>
    </form>
  )
}
