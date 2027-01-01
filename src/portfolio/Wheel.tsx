import { useEffect, useRef, useState } from 'react'
import { pluck, tap } from './sound'
import { landing, STEP, tone, tones, under } from './tones'

/** Pure colours with hard edges, each one centred on its own angle. */
const face = `conic-gradient(from ${-STEP / 2}deg, ${tones.map((t, i) => `${t.slice} ${i * STEP + (i ? 0.5 : 0)}deg ${(i + 1) * STEP}deg`).join(', ')})`
const DEEP = 9, still = matchMedia('(prefers-reduced-motion: reduce)')
/** A thick round button made of eight colours. It sinks under your finger, springs back up spinning, and the colour that stops at the marker becomes the colour of the site. */
export function Wheel({ now, onPick }: { now: string | null; onPick: (id: string | null, from: DOMRect) => void }) {
  const cap = useRef<HTMLSpanElement>(null), mark = useRef<HTMLElement>(null), box = useRef<HTMLButtonElement>(null), pick = useRef(onPick), since = useRef(0), lift = useRef(0)
  const [name, setName] = useState<string | null>(null), [spinning, setSpinning] = useState(false), [down, setDown] = useState(false), s = useRef({ deg: -Math.max(0, tones.findIndex((t) => t.id === now)) * STEP, raf: 0, a: 0, v: 0 })
  // The side of the button is the same colours stacked underneath, so it turns with the top.
  const turn = () => { for (const e of cap.current!.querySelectorAll<HTMLElement>('i')) e.style.rotate = `${s.current.deg.toFixed(2)}deg` }
  useEffect(() => { pick.current = onPick })
  useEffect(() => { const m = s.current; turn(); return () => { cancelAnimationFrame(m.raf); clearTimeout(lift.current) } }, [])
  const press = () => { clearTimeout(lift.current); if (!down) tap(1); since.current = performance.now(); setDown(true) }
  // Even the quickest tap goes all the way down before it comes back.
  const release = (then?: () => void) => { clearTimeout(lift.current); lift.current = window.setTimeout(() => { setDown(false); tap(0.5); then?.() }, Math.max(0, 110 - (performance.now() - since.current))) }
  const spin = () => {
    const m = s.current, here = tones.findIndex((t) => t.id === now); let i = Math.floor(Math.random() * tones.length); if (i === here) i = (i + 1 + Math.floor(Math.random() * (tones.length - 1))) % tones.length
    const done = () => { setSpinning(false); setName(null); pick.current(tones[i].id, box.current!.getBoundingClientRect()) }
    if (still.matches) { m.deg = -i * STEP; turn(); return done() }
    // Pressing again while it turns gives it another push from wherever it is.
    cancelAnimationFrame(m.raf); setSpinning(true); setName(null)
    const from = m.deg, by = landing(from, i, 3, Math.random() * 1.7 - 0.85) - from, T = 3400; let t0 = 0, last = 0, tooth = Math.floor(from / STEP + 0.5), told = -1
    const tick = (t: number) => {
      t0 ||= t; last ||= t; const dt = Math.min(0.04, (t - last) / 1000), u = Math.min(1, (t - t0) / T), speed = 3 * by / T * 1000 * (1 - u) ** 2; last = t
      m.deg = from + by * (1 - (1 - u) ** 3); turn()
      // Every edge that passes flicks the marker, and the marker springs back.
      const k = Math.floor(m.deg / STEP + 0.5); if (k !== tooth) { tooth = k; m.v -= 260 + Math.min(420, speed * 0.4); pluck(under(m.deg) / tones.length, 0.12) }
      for (let j = 0; j < 4; j++) { const h = dt / 4; m.v += (-m.a * 900 - m.v * 26) * h; m.a = Math.max(-28, m.a + m.v * h) }
      mark.current!.style.rotate = `${m.a.toFixed(2)}deg`
      // Names only show once it is slow enough to read them.
      if (speed < 230 && under(m.deg) !== told) { told = under(m.deg); setName(tones[told].name) }
      if (u < 1 || Math.abs(m.a) + Math.abs(m.v) * 0.05 > 0.3) m.raf = requestAnimationFrame(tick); else { mark.current!.style.rotate = ''; m.a = m.v = 0; done() }
    }
    m.raf = requestAnimationFrame(tick)
  }
  const text = spinning ? name ?? 'Spinning' : tone(now)?.name ?? 'Press for a colour'
  return (
    <div className="wheel">
      <div className="says"><p key={text}>{text}</p>{now && !spinning && <button onClick={() => onPick(null, box.current!.getBoundingClientRect())}>Back to plain</button>}</div>
      <button ref={box} className="push" aria-label="Spin for a colour theme" data-down={down || undefined} onPointerDown={(e) => { if (e.button === 0) press() }} onPointerCancel={() => release()} onPointerLeave={() => { if (down) release() }} onKeyDown={(e) => { if (!e.repeat && (e.key === ' ' || e.key === 'Enter')) press() }} onBlur={() => { if (down) release() }} onClick={() => release(spin)}>
        <b ref={mark} />
        <span className="cap" ref={cap}>{Array.from({ length: DEEP }, (_, i) => <i key={i} className="side" style={{ top: DEEP - i, background: face }} />)}<i className="face" style={{ background: face }} /><em /></span>
      </button>
      <p className="hush" aria-live="polite">{!spinning && now ? `The site is now ${tone(now)!.name}` : ''}</p>
    </div>
  )
}
