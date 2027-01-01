import { ArrowClockwise, ChatCircleDots } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { PHONE, useGuard } from './guard'
import { blend, buzz, calm, Card, clamp, css, Goo, held, INK, SAFE, snd, Spring, Swap, Tick, useAfter, useLoop, WELL, rgb } from './kit'
import { sixDigits } from './strength'

const N = 6, WELL_ON = rgb('#dfe3fb')
/** Digits as five by seven dots, one number a row. */
const FONT = [[14, 17, 19, 21, 25, 17, 14], [4, 12, 4, 4, 4, 4, 14], [14, 17, 1, 2, 4, 8, 31], [31, 2, 4, 2, 1, 17, 14], [2, 6, 10, 18, 31, 2, 2], [31, 16, 30, 1, 1, 17, 14], [6, 8, 16, 30, 17, 17, 14], [31, 1, 2, 4, 8, 8, 8], [14, 17, 17, 14, 17, 17, 14], [14, 17, 17, 15, 1, 2, 12]]
/** Seconds a code can be used for. */
const LASTS = 90
type Dot = { x: number; y: number; vx: number; vy: number; r: number; wait: number; color: number }
type State = 'type' | 'check' | 'bad' | 'ok'
/** A sign-in code. Every digit is a small swarm of dots: it flies in from the message, takes the shape of the number, runs as one stream while it is checked, and is gone once used. The slots are one liquid: the focus flows between them, they join into a bar while the code is checked, and pour into a pill when it is right. */
export function Code() {
  const id = useId().replace(/\W/g, ''), signed = useGuard((s) => s.devices.some((d) => d.id === 'phone')), join = useGuard((s) => s.join), cut = useGuard((s) => s.cut), after = useAfter()
  const [code, setCode] = useState('408213'), [value, setValue] = useState(''), [state, setState] = useState<State>('type'), [sms, setSms] = useState(false), [focus, setFocus] = useState(false), [tries, setTries] = useState(3), [flying, setFlying] = useState(false)
  const field = useRef<HTMLDivElement>(null), blobs = useRef<SVGGElement>(null), digits = useRef<HTMLDivElement>(null), swarm = useRef<HTMLCanvasElement>(null), [left, setLeft] = useState(LASTS), input = useRef<HTMLInputElement>(null), text = useRef<HTMLButtonElement>(null), run = useRef(0)
  const [box, setBox] = useState({ w: 280, h: 52 })
  const p = useRef({ x: Array.from({ length: N }, () => new Spring(0, 330, 26)), w: Array.from({ length: N }, () => new Spring(40, 330, 26)), h: Array.from({ length: N }, () => new Spring(50, 420, 19)), full: Array(N).fill(0) as number[], lens: new Spring(0, 520, 34), glow: new Spring(0, 260, 30), hue: 0, shake: 9, fresh: true, ch: Array(N).fill('') as string[], dots: Array.from({ length: N }, () => Array.from({ length: 35 }, (): Dot => ({ x: 0, y: 0, vx: 0, vy: 0, r: 0, wait: 0, color: 0 }))), mode: 'type' as State, t: 0 }).current
  useLayoutEffect(() => { const el = field.current!, fit = () => { p.fresh = true; setBox({ w: el.clientWidth, h: el.clientHeight }) }; fit(); const o = new ResizeObserver(fit); o.observe(el); return () => o.disconnect() }, [p])

  const gap = 9, wide = 19, w = (box.w - gap * 4 - wide) / N, home = (i: number) => i * (w + gap) + (i > 2 ? wide - gap : 0), lit = focus && state === 'type' && !flying, at = Math.min(value.length, N - 1)
  const pill = Math.min(box.w, box.h * 3.1)
  for (let i = 0; i < N; i++) {
    // every digit pulls the row a little tighter, so the join at the end is where it was heading
    const lean = (box.w / 2 - (home(i) + w / 2)) * (value.length / N) * .035
    p.x[i].to = state === 'ok' ? (box.w - pill) / 2 + pill * .36 * (i / (N - 1)) : state === 'check' ? Math.max(0, i * (box.w / N) - 16) : home(i) + lean
    p.w[i].to = state === 'ok' ? pill * .64 : state === 'check' ? box.w / N + (i % (N - 1) ? 32 : 16) : w; p.h[i].to = state === 'ok' ? box.h * .92 : box.h
    if (p.fresh) for (const s of [p.x[i], p.w[i], p.h[i]]) s.x = s.to
  }
  p.lens.to = home(at); if (p.fresh) p.lens.x = p.lens.to; p.glow.to = lit ? 1 : 0; p.fresh = false
  p.mode = state
  const live = useRef({ state, value }); live.current = { state, value }
  const TOP = 24
  /** Moves the dots. Returns true while any of them is still going somewhere. */
  const fly = (dt: number, t: number, at: (i: number) => number, lens: number) => {
    const el = swarm.current!, d = Math.min(2, devicePixelRatio || 1), W = el.clientWidth, H = el.clientHeight, g = el.getContext('2d')!; if (el.width !== Math.round(W * d) || el.height !== Math.round(H * d)) { el.width = Math.round(W * d); el.height = Math.round(H * d) }
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); const mode = p.mode, gap = box.h * .083, mid = TOP + box.h / 2, slow = calm(); let on = false, n = 0; p.t += dt
    const total = p.ch.reduce((s, c) => s + (c ? FONT[+c].reduce((a, r) => a + r.toString(2).split('1').length - 1, 0) : 0), 0) || 1
    for (let i = 0; i < N; i++) for (let j = 0; j < 35; j++) {
      const o = p.dots[i][j], r = (j / 5) | 0, c = j % 5, lit = !!p.ch[i] && !!((FONT[+p.ch[i]][r] >> (4 - c)) & 1); let x = at(i) + (c - 2) * gap, y = mid + (r - 3) * gap, z = lit ? gap * .44 : 0, k = 330, damp = 25, to = lens === i && lit ? 3 : 0
      if (lit && mode === 'check') { const u = n / total, s = n % 3; n++; x = 20 + u * (box.w - 40); y = mid + Math.sin(u * 11 - t * 8.5 + s * 2.09) * box.h * .2; z = gap * (.36 + .16 * Math.cos(u * 11 - t * 8.5 + s * 2.09)); k = 150; damp = 17; to = 1 }
      if (mode === 'ok') { x = box.w / 2 + (x - box.w / 2) * .1; y = mid; z = 0; k = 170; damp = 20; to = 3 } if (mode === 'bad' && lit) to = 2
      if (o.wait > 0) { o.wait -= dt; on = true } else if (slow) { o.x = x; o.y = y; o.r = z; o.vx = o.vy = 0 } else {
        if (!lit && mode !== 'ok') { x = o.x; y = o.y + (o.r > .2 ? 30 : 0) } o.vx += ((x - o.x) * k - o.vx * damp) * dt; o.vy += ((y - o.y) * k - o.vy * damp) * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.r += (z - o.r) * (1 - Math.exp(-dt * (mode === 'ok' ? 11 : 16)))
        if (Math.abs(z - o.r) > .02 || (o.r > .05 && Math.hypot(o.vx, o.vy) > 1.5)) on = true }
      o.color = to; if (o.r < .06 || o.wait > 0) continue; g.fillStyle = css([INK, SAFE, rgb('#bd2d0a'), rgb('#ffffff')][o.color]); g.beginPath(); g.arc(o.x, o.y, o.r, 0, 7); g.fill()
    }
    return on || mode === 'check'
  }
  const loop = useLoop((dt, t) => {
    let on = live.current.state === 'check'; p.shake += dt; if (p.shake < .6) on = true
    const hue = live.current.state === 'ok' ? 1 : live.current.state === 'bad' ? -1 : 0; p.hue += (hue - p.hue) * Math.min(1, dt * 12); if (Math.abs(hue - p.hue) > .01) on = true
    const kids = blobs.current!.children, mids: number[] = []
    for (let i = 0; i < N; i++) {
      for (const s of [p.x[i], p.w[i], p.h[i]]) if (s.step(dt)) on = true
      const full = live.current.value[i] ? 1 : 0; p.full[i] += (full - p.full[i]) * Math.min(1, dt * 14); if (Math.abs(full - p.full[i]) > .01) on = true
      const sh = p.shake < .6 ? Math.sin((p.shake - i * .018) * 38) * 8 * Math.max(0, 1 - p.shake / .55) : 0, beat = live.current.state === 'check' && !calm() ? Math.sin(t * 9 - i * .8) * 3.4 : 0
      const h = Math.max(2, p.h[i].x + beat), x = p.x[i].x + sh, el = kids[i], ww = Math.max(2, p.w[i].x)
      el.setAttribute('x', `${x}`); el.setAttribute('y', `${(box.h - h) / 2}`); el.setAttribute('width', `${ww}`); el.setAttribute('height', `${h}`); el.setAttribute('rx', `${live.current.state === 'ok' ? h / 2 : Math.min(15, h * .28)}`)
      mids.push(x + ww / 2); const base = blend(WELL, WELL_ON, live.current.state === 'check' ? 1 : p.full[i]); el.setAttribute('fill', css(p.hue > 0 ? blend(base, SAFE, p.hue) : blend(base, rgb('#ffd9cf'), -p.hue)))
      const d = digits.current!.children[i] as HTMLElement; d.style.transform = `translate(${(x + ww / 2 - w / 2 + (live.current.state === 'check' ? i === 0 ? -8 : i === N - 1 ? 8 : 0 : 0)).toFixed(2)}px,${beat * -.3}px)`
    }
    if (p.lens.step(dt)) on = true; if (p.glow.step(dt)) on = true
    const st = Math.min(.34, Math.abs(p.lens.v) / 5200), g = clamp(p.glow.x, 0, 1.2), lens = kids[N], lw = w * (1 + st) * (.6 + .4 * g), lh = box.h * (1 - st * .5) * (.6 + .4 * g)
    lens.setAttribute('x', `${p.lens.x + w / 2 - lw / 2}`); lens.setAttribute('y', `${(box.h - lh) / 2}`); lens.setAttribute('width', `${lw}`); lens.setAttribute('height', `${lh}`); lens.setAttribute('rx', `${Math.min(15, lh * .28)}`); lens.setAttribute('opacity', `${clamp(g)}`)
    if (fly(dt, t, (i) => mids[i], g > .5 && Math.abs(p.lens.x - p.lens.to) < w * .5 ? Math.min(live.current.value.length, N - 1) : -1)) on = true
    return on
  })
  useLayoutEffect(() => { loop() })

  const check = (v: string, want: string) => {
    const mine = ++run.current; setState('check'); snd.hum()
    after(calm() ? 200 : 950, () => {
      if (mine !== run.current) return
      if (v === want) { setState('ok'); setSms(false); snd.good(); buzz([10, 40, 16]); join(PHONE); input.current?.blur() }
      else { setState('bad'); setTries((n) => (n > 1 ? n - 1 : 3)); p.shake = 0; snd.bad(); buzz([14, 60, 14]); after(640, () => { if (mine !== run.current) return; p.ch.fill(''); setValue(''); setState('type'); input.current?.focus() }) }
    })
  }
  const put = (raw: string) => {
    if (state !== 'type') return; const v = raw.replace(/\D/g, '').slice(0, N); if (v === value) { if (/\D/.test(raw)) { p.shake = .3; loop() } return }
    if (v.length > value.length) { snd.key(); for (let i = value.length; i < v.length; i++) { p.h[i].v = -330; p.h[i].x = box.h; for (const o of p.dots[i]) { const a = Math.random() * 6.3; o.x = home(i) + w / 2 + Math.cos(a) * 3; o.y = TOP + box.h * .78 + Math.sin(a) * 3; o.vx = Math.cos(a) * 260; o.vy = -180 + Math.sin(a) * 200; o.r = .4; o.wait = 0 } } } else snd.tick(.8)
    for (let i = 0; i < N; i++) p.ch[i] = v[i] ?? ''; setValue(v); if (v.length === N) after(calm() ? 0 : 230, () => check(v, code))
  }
  /** Tap the message and its digits jump into the slots, one after another. */
  const pour = () => {
    if (state !== 'type' || flying) return; const from = text.current!.querySelectorAll('u'), f = field.current!.getBoundingClientRect(); setFlying(true); setValue('')
    p.ch = [...code]; if (calm()) { setFlying(false); setValue(code); check(code, code); return }
    from.forEach((el, i) => {
      const a = el.getBoundingClientRect(), late = i * .07; p.ch[i] = code[i]
      p.dots[i].forEach((o, j) => { const r = (j / 5) | 0, c = j % 5; o.x = a.left - f.left + a.width / 2 + (c - 2) * a.width * .18; o.y = a.top - f.top + TOP + a.height / 2 + (r - 3) * a.height * .1; o.vx = (Math.random() - .5) * 90 + (c - 2) * 34; o.vy = -120 - Math.random() * 260; o.r = 1; o.wait = late + (6 - r) * .011 + Math.random() * .03 })
      el.animate([{ opacity: 1 }, { opacity: .12 }], { delay: late * 1000, duration: 90, fill: 'both' })
      after(late * 1000 + 290, () => { p.h[i].v = 330; p.h[i].x = box.h * .92; setValue((v) => v + code[i]); snd.tick(1 + i * .11); buzz(6); if (i === N - 1) { setFlying(false); after(260, () => check(code, code)) } })
    }); loop()
  }
  const fresh = () => { run.current++; p.ch.fill(''); setSms(false); setValue(''); setState('type'); setFlying(false); snd.tick(); after(520, () => { setCode(sixDigits()); setLeft(LASTS); setSms(true); snd.found() }) }
  // A code that is not used in time is worth nothing, so a new one is sent. Never while you are typing.
  const late = useRef(fresh); late.current = fresh
  useEffect(() => { if (!sms || state !== 'type') return; const i = setInterval(() => { if (!held() && !document.hidden) setLeft((n) => Math.max(0, n - 1)) }, 1000); return () => clearInterval(i) }, [sms, state])
  useEffect(() => { if (left === 0 && sms && state === 'type' && !value && !flying) late.current() }, [left, sms, state, value, flying])
  // The first message, and a new one whenever the phone gets signed out on the other card.
  useEffect(() => { const t = after(1500, () => setSms(true)); return () => clearTimeout(t) }, []) // eslint-disable-line
  const was = useRef(signed); useEffect(() => { if (was.current && !signed) fresh(); was.current = signed }, [signed]) // eslint-disable-line

  return (
    <Card name="code" title="Sign-in code" meta={<Swap>{state === 'ok' ? 'iPhone' : 'Sent to •• 42'}</Swap>} data-state={state}>
      <div className="slots" ref={field} onPointerDown={(e) => { if (state === 'type') { e.preventDefault(); input.current!.focus(); loop() } }}>
        <Goo id={id} blur={3.2} /><svg aria-hidden><g ref={blobs} filter={`url(#${id})`}>{Array.from({ length: N }, (_, i) => <rect key={i} />)}<rect className="lens" fill={css(INK)} /></g></svg>
        <div className="digits" ref={digits} aria-hidden>{Array.from({ length: N }, (_, i) => <span key={i} style={{ width: w }} data-lens={lit && i === at}>{lit && i === at && !value[i] && <i className="caret" />}</span>)}</div>
        <canvas className="swarm" ref={swarm} aria-hidden />
        <input ref={input} aria-label="Six digit code" inputMode="numeric" autoComplete="one-time-code" value={value} onChange={(e) => put(e.target.value)} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} readOnly={state !== 'type'} aria-invalid={state === 'bad'} />
        <AnimatePresence>{state === 'ok' && <motion.span className="ok" initial={{ opacity: 0, filter: 'blur(5px)' }} animate={{ opacity: 1, filter: 'blur(0px)', transition: { delay: .2, duration: .24 } }} exit={{ opacity: 0, transition: { duration: .1 } }}><Tick />Signed in</motion.span>}</AnimatePresence>
      </div>
      <p className="soft hint" data-bad={state === 'bad' || tries < 3} role="status"><Swap>{state === 'bad' ? 'That code is wrong' : state === 'check' ? 'Checking' : state === 'ok' ? 'That code will never work again' : tries < 3 ? `${tries} ${tries === 1 ? 'try' : 'tries'} left` : sms ? 'Type it, or tap the message' : 'Waiting for the message'}</Swap></p>
      <div className="inbox"><AnimatePresence mode="popLayout" initial={false}>
        {sms ? <motion.button key={code} ref={text} type="button" className="sms" onClick={pour} aria-label={`Message: your code is ${code}. Fill it in`} initial={{ y: 46, opacity: 0, scale: .92 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 24, opacity: 0, scale: .96, transition: { duration: .18 } }} transition={{ type: 'spring', visualDuration: .42, bounce: .22 }}>
          <span className="who"><ChatCircleDots weight="fill" /></span><span className="msg"><em>Messages<small><svg viewBox="0 0 16 16" aria-hidden><circle cx="8" cy="8" r="6" pathLength="1" /><circle cx="8" cy="8" r="6" pathLength="1" style={{ strokeDashoffset: 1 - left / LASTS }} /></svg>{Math.floor(left / 60)}:{`${left % 60}`.padStart(2, '0')}</small></em><b>Your code is {[...code].map((d, i) => <u key={i} style={i === 3 ? { marginLeft: '.28em' } : undefined}>{d}</u>)}</b></span></motion.button>
          : state === 'ok' ? <motion.button key="again" type="button" className="chip" onClick={() => cut('phone')} initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: .3 } }} exit={{ opacity: 0, transition: { duration: .1 } }}><ArrowClockwise weight="bold" />Sign out and try again</motion.button> : null}
      </AnimatePresence></div>
    </Card>
  )
}
