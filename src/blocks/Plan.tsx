import { ArrowRight, ArrowsLeftRight, X } from '@phosphor-icons/react'
import { useEffect, useRef, useState } from 'react'
import { each, price, renews, tiers } from './data'
import { Act, bayer, buzz, calm, Card, clamp, css, mix, Num, ramp, rgb, smooth, Spring, Swap, Tick, Toggle, useCanvas, useTask } from './kit'

const hot = ['#ffb52e', '#ff6a1f', '#f7327a'].map(rgb), CELL = 5, EDGE = 28, last = tiers.length - 1

/** Pick how many emails you send. The tank fills, and the price follows the liquid. */
export function Plan() {
  const [tier, setTier] = useState(3), [pay, setPay] = useState<'month' | 'year'>('month'), [plan, setPlan] = useState<null | { tier: number; pay: 'month' | 'year' }>(null), [busy, run] = useTask(1100)
  const s = useRef({ at: new Spring(calm() ? 3 / last : 0, 150, 17), slosh: new Spring(0, 60, 5), flood: new Spring(0, 24, 9.5), grip: new Spring(1, 320, 18), down: false, off: 0, v: 0, ring: 9, size: 1, from: 0 }), knob = useRef<HTMLSpanElement>(null), ticks = useRef<HTMLOListElement>(null)
  const mine = plan?.tier === tier && plan.pay === pay
  const yearly = pay === 'year', k = tiers[tier][0]
  const [ref, wake] = useCanvas((g, w, h, dt, t) => {
    const q = s.current, was = q.at.x
    if (q.down) { q.at.x = q.at.to; q.v += ((q.at.x - was) / Math.max(dt, 0.004) - q.v) * 0.4; q.at.v = 0 } else { q.at.to = tier / last; q.at.step(dt) }
    q.flood.to = busy ? 1 : 0; q.flood.step(dt); q.grip.to = q.down ? 0.88 : 1; q.grip.step(dt); q.ring += dt; q.slosh.to = clamp((q.at.x - was) / Math.max(dt, 0.004) * 26, -34, 34); q.slosh.step(dt)
    const X = mix(EDGE, w - EDGE, q.at.x), cy = h / 2, wild = calm() ? 0 : 2.5 + Math.abs(q.slosh.x) * 0.35
    // the handle stretches with speed, as a drop would
    const pullX = calm() ? 0 : clamp(Math.abs(q.slosh.x) / 34) * 0.16; knob.current!.style.transform = `translate(${X}px,${cy}px) scale(${q.grip.x * (1 + pullX)},${q.grip.x * (1 - pullX)})`
    for (let i = 0; i <= last; i++) (ticks.current!.children[i].firstChild as HTMLElement).style.transform = `scale(${1 + 0.22 * Math.max(0, 1 - Math.abs(q.at.x * last - i))})`
    for (let j = 0, y = 0; y < h; y += CELL, j++) {
      const v = (y + 2) / h - 0.5, front = X - q.slosh.x * (1 - 4 * v * v) * 0.7 + Math.sin(y * 0.05 + t * 1.6) * wild + Math.sin(y * 0.021 - t * 1.1) * wild * 1.3 - 16 + smooth(0, 1, q.flood.x) * (w - X + 60)
      for (let i = 0, x = 0; x < w; x += CELL, i++) {
        // the drop round the handle melts into the front of the liquid
        const a = front - x, b = 27 - Math.hypot(x + 2 - X, y + 2 - cy), m = 9, deep = Math.max(a, b) + m * Math.log(1 + Math.exp(-Math.abs(a - b) / m)), n = bayer(i, j)
        // every size you pass sends a ring out through the grain
        const far = Math.hypot(x + 2 - q.from, y + 2 - cy), ripple = q.ring > 0.9 ? 0 : 0.42 * q.size * (1 - q.ring / 0.9) * Math.exp(-((far - 20 - q.ring * 330) ** 2) / 260)
        const fill = deep > 0 ? clamp(0.3 + 0.55 * (x / Math.max(X, 1)) ** 1.5 + 0.5 * Math.exp(-deep / 12) - ripple * 0.95) : 0.62 * Math.exp(deep / 9) + ripple * Math.exp(deep / 60)
        if (fill > n) { g.fillStyle = css(ramp(hot, x / w)); g.fillRect(x, y, CELL - 1, CELL - 1) } else if (deep < 0 && i % 2 === 0 && j % 2 === 0) { g.fillStyle = '#e3e5e8'; g.fillRect(x + 1, y + 1, 2, 2) }
      }
    }
    return !calm() || q.down
  })
  useEffect(wake, [tier, pay, busy, plan, wake])
  const ring = (size: number, at = s.current.at.x) => { const q = s.current, el = ref.current!; if (calm()) return; q.ring = 0; q.size = size; q.from = mix(EDGE, el.clientWidth - EDGE, at); wake() }
  const step = (to: number) => { if (to === tier) return; setTier(to); ring(0.7, to / last); buzz(5) }
  const where = (e: React.PointerEvent) => { const b = e.currentTarget.getBoundingClientRect(); return (e.clientX - b.left - EDGE) / (b.width - EDGE * 2) }
  // past either end the handle still gives a little
  const pull = (p: number) => { const c = clamp(p); s.current.at.to = c + clamp((p - c) * 0.18, -0.035, 0.035); step(Math.round(c * last)); wake() }
  // it leaves the finger at the speed it was moving, and a flick carries it on to the next size
  const end = () => { const q = s.current; if (!q.down) return; q.down = false; q.at.v = clamp(q.v, -3, 3); step(Math.round(clamp(q.at.x + clamp(q.v, -2.5, 2.5) * 0.07) * last)); wake() }
  const start = () => { const next = { tier, pay }; run(() => { setPlan(next); ring(1.3) }) }
  const day = plan && renews(new Date(), plan.pay === 'year').toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })
  return (
    <Card name="Email plan" accent="#d23a00">
      <header><h2>Email plan</h2><Toggle label="Pay" options={[['month', 'Monthly'], ['year', 'Yearly']]} value={pay} onChange={setPay} /></header>
      <Num text={`$${price(tier, yearly)}`} unit="a month" />
      <p className="sub"><Swap>{yearly ? `$${price(tier, true) * 12} once a year, 20% off` : 'Billed monthly'}</Swap></p>
      <div className="tank" role="slider" tabIndex={0} aria-label="Emails a month" aria-valuemin={0} aria-valuemax={last} aria-valuenow={tier} aria-valuetext={`${k},000 emails, $${price(tier, yearly)} a month`}
        onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); const p = where(e), q = s.current; q.off = Math.abs(p - q.at.x) < 0.09 ? p - q.at.x : 0; q.down = true; q.v = 0; if (!q.off) q.at.v = 0; pull(p - q.off) }}
        onPointerMove={(e) => s.current.down && pull(where(e) - s.current.off)} onPointerUp={end} onPointerCancel={end}
        onKeyDown={(e) => { const d = { ArrowLeft: tier - 1, ArrowDown: tier - 1, ArrowRight: tier + 1, ArrowUp: tier + 1, Home: 0, End: last }[e.key]; if (d !== undefined) { e.preventDefault(); step(clamp(d, 0, last)) } }}>
        <canvas ref={ref} aria-hidden /><span ref={knob} className="knob" data-paid={mine && !busy} aria-hidden><i><Tick /></i></span>
      </div>
      <ol className="ticks" ref={ticks} aria-hidden>{tiers.map(([n], i) => <li key={n} data-on={i === tier} data-mine={plan?.tier === i}><span>{n}k</span></li>)}</ol>
      <footer><p><Swap>{busy ? 'Taking payment' : mine ? `Renews ${day}` : `${(each(tier, yearly) * 100).toFixed(0)}¢ per 1,000 emails`}</Swap></p><Act label={!plan ? `Start with ${k}k` : plan.tier !== tier ? `Switch to ${k}k` : yearly ? 'Pay yearly' : 'Pay monthly'} icon={plan ? <ArrowsLeftRight weight="bold" /> : <ArrowRight weight="bold" />} busy={busy} done={mine && `Paid $${price(tier, yearly) * (yearly ? 12 : 1)}`} onAct={start} undo={{ label: 'Cancel this plan', icon: <X weight="bold" />, onAct: () => setPlan(null) }} /></footer>
    </Card>
  )
}
