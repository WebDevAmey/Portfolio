import { ArrowCounterClockwise } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { cityOf, HOME, howOf, useGuard, type Device } from './guard'
import { buzz, calm, Card, clamp, css, INK, Num, RISK, SAFE, smooth, snd, spot, Spring, still, useAfter, useCanvas } from './kit'
import { SHAPES, type Grain, type Shape } from './shapes'

/** Seconds you hold a device to sign it out. */
const HOLD = .85
type Dust = Grain & { px: number; py: number; vx: number; vy: number; /** how far the hold must be before this one lets go */ at: number; /** seconds in the wind */ age: number; life: number; k: number; late: number }
type Pile = { d: Device; shape: Shape; dust: Dust[]; seat: Spring; hold: number; down: boolean; gone: boolean; pulse: number; shake: number; ticks: number; /** seconds since it joined */ born: number }
const rand = Math.random
/** Everything signed in to the account, each made of a few hundred grains. Hold one and the wind takes it apart, grain by grain; let go early and it pulls itself together again. */
export function Devices() {
  const devices = useGuard((s) => s.devices), finger = useGuard((s) => s.finger), face = useGuard((s) => s.face), vpn = useGuard((s) => s.vpn), city = useGuard((s) => s.city), cut = useGuard((s) => s.cut), join = useGuard((s) => s.join), after = useAfter()
  const [last, setLast] = useState<Device | null>(null), [note, setNote] = useState(''), [holding, setHolding] = useState(false), tiles = useRef(new Map<string, HTMLElement>()), area = useRef<HTMLDivElement>(null), turn = useRef(0)
  const q = useRef({ piles: [] as Pile[], pitch: new Spring(3, 90, 18), first: true, clock: 0, mx: -99, my: -99, near: new Spring(0, 170, 22), size: '' }).current
  const risk = devices.some((d) => d.kind === 'stranger')
  const say = (text: string, ms = 2200) => { const id = ++turn.current; setNote(text); after(ms, () => { if (id === turn.current) setNote('') }) }
  /** The session is over: the rest of the grains let go, and the account forgets the device. */
  const end = (p: Pile) => {
    if (p.gone) return; if (p.d.id === 'mac') { refuse(p); return } p.gone = true; p.down = false; setHolding(false); snd.dust(); buzz([10, 30, 18]); if (p.d.kind === 'stranger') { setLast(null); say('Signed out. Its key opens nothing now', 3200); after(240, snd.good) } else { setLast(p.d); setNote('') } cut(p.d.id); wake()
  }
  const refuse = (p: Pile) => { p.down = false; p.shake = 1; setHolding(false); snd.bad(); buzz([14, 40, 14]); say('You are using this one'); wake() }

  const [canvas, wake] = useCanvas((g, w, h, dt, t) => {
    if (!still()) q.clock += dt; let on = !still(); if (q.near.step(dt)) on = true; const live = q.piles.filter((p) => !p.gone), room = live.map((p) => Math.max(p.shape.w, 15.5)), sum = room.reduce((a, b) => a + b, 0), slack = w * .02, floor = h * .575, side = canvas.current!.offsetLeft * -.8, inner = w - side * 2
    q.pitch.to = Math.max(.5, Math.min(w * .0132, (inner - slack * (live.length - 1)) / Math.max(1, sum))); if (q.first) q.pitch.x = q.pitch.to; if (q.pitch.step(dt)) on = true; const u = q.pitch.x, free = (inner - sum * q.pitch.to) / (live.length + 1); let left = side + free
    live.forEach((p, i) => { p.seat.to = left + room[i] * q.pitch.to / 2; left += room[i] * q.pitch.to + free; if (q.first || p.born < 0) { p.seat.x = p.seat.to; p.born = Math.max(0, p.born) } })
    for (const p of q.piles) {
      if (p.seat.step(dt)) on = true; const bad = p.d.kind === 'stranger', body = bad ? RISK : INK, screen = bad ? RISK : SAFE, half = p.shape.w / 2, el = p.gone ? null : tiles.current.get(p.d.id)
      if (p.down) { p.hold += dt / HOLD; on = true; const n = Math.floor(p.hold * 9); if (n > p.ticks) { p.ticks = n; snd.tick(.6 + p.hold * .9) } if (p.d.id === 'mac' && p.hold > .34) refuse(p); else if (p.hold >= 1) end(p) } else if (!p.gone && p.hold > 0) { p.hold = Math.max(0, p.hold - dt * 3); p.ticks = 0; on = true }
      p.born += dt; if (p.pulse > 0) { p.pulse = Math.max(0, p.pulse - dt * 1.1); on = true } if (p.shake > 0) { p.shake = Math.max(0, p.shake - dt * 2.4); on = true } const jolt = Math.sin(p.shake * 22) * p.shake * u * 1.6, X = p.seat.x + jolt
      if (el) { el.style.transform = `translate(${X.toFixed(2)}px, ${Math.round(floor) - Math.round(p.shape.h * u)}px) translateX(-50%)`; const size = `${Math.round(Math.max(p.shape.w, 15) * u)}/${Math.round(p.shape.h * u)}`; if (el.dataset.size !== size) { el.dataset.size = size; const [a, b] = size.split('/'); el.style.width = `${a}px`; el.style.paddingTop = `${b}px` } (el.lastElementChild as HTMLElement).style.opacity = `${clamp(1 - p.hold * 1.5) * smooth(.3, .75, p.born)}` }
      // it stands on something: a soft shadow that leaves with it
      const there = p.gone ? 0 : clamp(1 - p.hold * 1.3); if (there > 0) { const s = g.createRadialGradient(0, 0, 0, 0, 0, 1); s.addColorStop(0, css(bad ? RISK : INK, .2 * there)); s.addColorStop(1, css(bad ? RISK : INK, 0)); g.save(); g.translate(X, floor + u * .9); g.scale(half * u * 1.12, u * 2); g.fillStyle = s; g.fillRect(-1, -1, 2, 2); g.restore() }
      const groups: Path2D[] = [new Path2D(), new Path2D(), new Path2D()], beat = q.clock * 2.1, ring = (1 - p.pulse) * 26
      for (const o of p.dust) {
        const loose = !calm() && (p.gone || p.hold > o.at), hx = X + o.x * u, hy = floor - (o.y + .5) * u; let tx = hx, ty = hy, swell = 0
        if (loose) { // the wind: it leans right and up, and curls
          o.age += dt; const a = Math.sin(o.px * .021 + t * 1.3) + Math.cos(o.py * .034 - t * .9 + o.k), push = smooth(0, .35, o.age); o.vx += (210 + 190 * Math.cos(a * 1.9)) * push * dt * 1.5; o.vy += (-150 + 230 * Math.sin(a * 2.2)) * push * dt * 1.5; o.vx *= Math.exp(-dt * 2); o.vy *= Math.exp(-dt * 2); o.px += o.vx * dt; o.py += o.vy * dt
        } else if (o.late > 0) { o.late -= dt; on = true; continue } else {
          o.age = Math.max(0, o.age - dt * 3.4); const dx = hx - q.mx, dy = hy - q.my, d = Math.hypot(dx, dy) || 1, k = clamp(1 - d / (u * 8)) ** 2 * q.near.x * (1 - clamp(p.hold * 2)); if (k > 0) { tx += dx / d * k * u * 1.25; ty += dy / d * k * u * 1.25; swell = k * .6 }
          if (calm()) { o.px = hx; o.py = hy; o.vx = o.vy = 0 } else for (let n = 0; n < 2; n++) { const e = dt / 2; o.vx += ((tx - o.px) * o.k - o.vx * 21) * e; o.vy += ((ty - o.py) * o.k - o.vy * 21) * e; o.px += o.vx * e; o.py += o.vy * e } if (Math.abs(o.vx) + Math.abs(o.vy) > 1.5) on = true
        }
        // the screens are awake: a slow swell runs over them, and a ring when something about the sign-in changes
        const wave = o.kind === 1 ? .48 + .3 * (.5 + .5 * Math.sin(o.x * .42 - o.y * .3 - beat + (bad ? 2 : 0))) + .2 * (.5 + .5 * Math.sin(o.x * .2 + o.y * .55 + beat * .6)) : 1, pop = p.pulse > 0 ? Math.exp(-((Math.hypot(o.x, o.y - p.shape.h * .55) - ring) ** 2) / 7) * .6 : 0, a = calm() ? clamp(1 - p.hold) : 1 - smooth(.25, 1, o.age / o.life), r = u * .43 * o.size * Math.min(1.25, wave + swell + pop) * (loose ? 1 - .45 * clamp(o.age / o.life) : 1); if (a <= .01 || r <= 0) continue; if (loose) on = true
        if (a > .99) { groups[o.kind].moveTo(o.px + r, o.py); groups[o.kind].arc(o.px, o.py, r, 0, 7) } else { g.fillStyle = css(o.kind === 1 ? screen : body, a); g.beginPath(); g.arc(o.px, o.py, r, 0, 7); g.fill() }
      }
      g.fillStyle = css(body); g.fill(groups[0]); g.fill(groups[2]); g.fillStyle = css(screen, bad ? .75 : 1); g.fill(groups[1])
      // a stranger's session leaks: what it reads keeps drifting out
      if (bad && !p.gone && !still()) for (let k = 0; k < 15; k++) { const v = (q.clock * .3 + k * .618) % 1, s = Math.sin(k * 91.7) * .5 + .5, a = Math.sin(v * Math.PI) * clamp(1 - p.hold * 3); if (a < .02) continue; g.fillStyle = css(RISK, a * .85); g.beginPath(); g.arc(X + (s - .5) * p.shape.w * u * .9 + Math.sin(v * 5 + k) * u * 1.6 + v * u * 4, floor - p.shape.h * u * (.94 + v * .62), u * .4 * (1 - v * .5), 0, 7); g.fill() }
    }
    q.piles = q.piles.filter((p) => !p.gone || (!calm() && p.dust.some((o) => o.age < o.life))); q.first = false; return on
  })
  // one pile for each device. A new one blows in from the right and settles
  useEffect(() => {
    for (const d of devices) if (!q.piles.some((p) => p.d.id === d.id && !p.gone)) {
      const shape = SHAPES[d.kind], w = area.current!.clientWidth, h = area.current!.clientHeight, still0 = q.first || calm(); if (!still0) snd.dust()
      q.piles.push({ d, shape, seat: new Spring(w * .8, 70, 16), hold: 0, down: false, gone: false, pulse: 0, shake: 0, ticks: 0, born: still0 ? 9 : -1, dust: shape.grains.map((o) => { const side = (o.x + shape.w / 2) / shape.w; return { ...o, px: w * (.95 + rand() * .25), py: h * (.05 + rand() * .45), vx: -60 * rand(), vy: 40 * rand(), at: .05 + (1 - side) * .62 + rand() * .3, age: still0 ? 0 : .9, life: .8 + rand() * .7, k: 170 + rand() * 90, late: still0 ? side * .28 + rand() * .12 : side * .34 + rand() * .16 } }) })
    }
    for (const p of q.piles) if (!p.gone && !devices.some((d) => d.id === p.d.id)) p.gone = true
    q.piles.sort((a, b) => devices.findIndex((d) => d.id === a.d.id) - devices.findIndex((d) => d.id === b.d.id)); wake()
  }, [devices]) // eslint-disable-line
  const was = useRef({ finger, face }); useEffect(() => { for (const [id, now, old] of [['mac', finger, was.current.finger], ['phone', face, was.current.face]] as const) if (now !== old) { const p = q.piles.find((x) => x.d.id === id); if (p) p.pulse = 1 } was.current = { finger, face }; wake() }, [finger, face]) // eslint-disable-line
  const pile = (id: string) => q.piles.find((p) => p.d.id === id && !p.gone)
  const press = (id: string, on: boolean) => { const p = pile(id); if (!p || p.down === on) return; p.down = on; setHolding(on); if (on) { setNote(''); snd.key(); buzz(8) } else if (p.hold > 0) say(p.hold < .3 ? 'Hold it a little longer' : 'Still signed in', 1500); wake() }
  return (
    <Card name="devices" title="Signed in" meta={vpn ? cityOf(city).name : HOME.name} data-risk={risk}>
      <div className="big"><Num text={`${devices.length}`} unit={devices.length === 1 ? 'device' : 'devices'} /></div>
      <div className="stand" ref={area} onPointerMove={(e) => { const p = spot(e); q.mx = p.x - canvas.current!.offsetLeft; q.my = p.y; q.near.to = 1; wake() }} onPointerLeave={() => { q.near.to = 0; wake() }}>
        <canvas ref={canvas} aria-hidden />
        {devices.map((d) => <button key={d.id} ref={(el) => { if (el) tiles.current.set(d.id, el); else tiles.current.delete(d.id) }} type="button" className="tile" data-kind={d.kind} aria-label={`${d.name}, signed in with ${howOf(d, { finger, face })}. ${d.id === 'mac' ? 'This is the one you are using' : 'Sign out'}`}
          onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); press(d.id, true) }} onPointerUp={() => press(d.id, false)} onPointerCancel={() => press(d.id, false)} onContextMenu={(e) => e.preventDefault()}
          onClick={(e) => { if (e.detail) return; const p = pile(d.id); if (p) end(p) }}><span><b>{d.name}</b><em>{howOf(d, { finger, face })}</em></span></button>)}
      </div>
      <div className="under"><AnimatePresence mode="popLayout" initial={false}>{note || holding ? <motion.p key={note || 'h'} className="soft" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .16 }}>{note || 'Keep holding'}</motion.p> : last && !devices.some((d) => d.id === last.id) ? <motion.button key="u" type="button" className="chip" onClick={() => { join(last); setLast(null); snd.good() }} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}><ArrowCounterClockwise weight="bold" />Bring back {last.name}</motion.button> : <motion.p key="r" className="soft" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .16 }}>{risk ? 'Hold the red one to sign it out' : 'Hold a device to sign it out'}</motion.p>}</AnimatePresence></div>
      <span className="sr" role="status">{note}</span>
    </Card>
  )
}
