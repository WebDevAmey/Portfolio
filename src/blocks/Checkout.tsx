import { ArrowCounterClockwise, PaperPlaneTilt } from '@phosphor-icons/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { checkout, left, stages, type Device } from './data'
import { Act, blend, calm, Card, clamp, css, mix, Num, ramp, rgb, smooth, Spring, Swap, Toggle, useCanvas, useTask, type RGB } from './kit'

const cool = ['#22b8f0', '#2f5bff', '#6a3df5', '#b93df0'].map(rgb), pale: RGB = [214, 218, 224], GAP = 6
/** How many people get to each step of a checkout, as one stream that narrows. */
export function Checkout() {
  const [device, setDevice] = useState<Device>('phone'), [over, setOver] = useState(-1), [pin, setPin] = useState(-1), [sent, setSent] = useState<Record<Device, boolean>>({ phone: false, desktop: false }), [busy, run] = useTask(1150)
  const on = over < 0 ? pin : over
  const m = useMemo(() => ({ size: stages.map((_, i) => new Spring(0, 95 - i * 12, 12.5)), lit: stages.map(() => new Spring(1, 200, 28)), x: new Spring(0.5, 420, 38), swell: new Spring(0, 160, 20), out: new Spring(0, 26, 10.5) }), []), strings = useRef<Spring[]>([]), wave = useRef(-1), target = useRef<Device>('phone'), press = useRef(0)
  const n = checkout[device], sending = busy && target.current === device
  const [ref, wake] = useCanvas((g, w, h, dt) => {
    let moving = false; const cy = h / 2
    m.size.forEach((s, i) => { s.to = n[i] / n[0]; if (s.step(dt)) moving = true }); m.lit.forEach((s, i) => { s.to = on < 0 || on === i ? 1 : 0; if (s.step(dt)) moving = true })
    m.out.to = sent[device] || sending ? 1 : 0; if (m.out.step(dt)) moving = true
    if (m.x.step(dt)) moving = true; if (m.swell.step(dt)) moving = true
    if (wave.current >= 0) { wave.current += dt * 1.1; moving = true; if (wave.current > 1.3) wave.current = -1 }
    g.lineCap = 'round'; g.lineWidth = 3.4
    for (let x = GAP / 2 + (w % GAP) / 2, j = 0; x < w - 1; x += GAP, j++) {
      const u = (x / w) * 4 - 0.5, i = clamp(Math.floor(u), 0, 2), f = smooth(0.18, 0.82, u - i), a = m.size[i].x, b = m.size[i + 1].x, full = h - 8
      // every line is a string: it is pushed by your finger and goes on ringing after you pass
      const near = Math.exp(-(((x / w - m.x.x) * w) ** 2) / 520) * m.swell.x, pulse = wave.current < 0 ? 0 : Math.exp(-((x / w - wave.current) ** 2) / 0.005), string = (strings.current[j] ??= new Spring(0, 420, 11))
      string.to = near * 15 + pulse * 20; if (string.step(dt)) moving = true
      const tall = clamp(mix(a, b, f) * full + string.x, 4, full), lit = mix(m.lit[i].x, m.lit[i + 1].x, f)
      const line = (t: number, c: string) => { const q = Math.max(0.1, t / 2 - 1.7); g.strokeStyle = c; g.beginPath(); g.moveTo(x, cy - q); g.lineTo(x, cy + q); g.stroke() }
      line(full * m.size[0].x, '#eff0f2'); line(tall, css(blend(pale, ramp(cool, x / w), lit)))
      // the people who left with a full cart. Once they are written to, they come back into view as dots.
      const was = m.size[1].x * full, show = smooth(0, 0.12, m.out.x * 1.15 - (u - 1) / 2.5)
      if (u > 1 && show > 0.01) { g.fillStyle = css(blend(pale, ramp(cool, x / w), 0.2 + 0.8 * lit)); for (let y = tall / 2 + 6; y < was / 2; y += 6.5) for (const side of [-1, 1]) { g.beginPath(); g.arc(x, cy + side * y, 1.7 * show, 0, 7); g.fill() } }
    }
    return moving
  })
  useEffect(wake, [on, device, busy, sent, wake])
  const point = (e: React.PointerEvent) => { const b = e.currentTarget.getBoundingClientRect(), p = clamp((e.clientX - b.left) / b.width); if (!m.swell.to) m.x.x = p; m.x.to = p; m.swell.to = calm() ? 0 : 1; const i = clamp(Math.floor(p * 4), 0, 3); if (e.type === 'pointerdown') press.current = e.clientX; setOver(i); wake() }
  const off = () => { m.swell.to = 0; setOver(-1); wake() }
  const send = () => { const to = device; target.current = to; if (!calm()) wave.current = 0.3; run(() => setSent((v) => ({ ...v, [to]: true }))) }
  const rate = (i: number) => (100 * n[i]) / n[0]
  return (
    <Card name="Checkout" accent="#5a2be0">
      <header><h2>Checkout</h2><Toggle label="Device" options={[['phone', 'Phone'], ['desktop', 'Desktop']]} value={device} onChange={setDevice} /></header>
      <Num text={on < 0 ? `${rate(3).toFixed(1)}%` : n[on].toLocaleString('en-US')} unit={on < 0 ? undefined : 'people'} />
      <p className="sub"><Swap>{on < 0 ? 'of visitors end up buying' : on === 0 ? 'opened a product this week' : `${Math.round((100 * n[on]) / n[on - 1])}% of the step before`}</Swap></p>
      <canvas ref={ref} className="art" style={{ height: 172 }} role="img" aria-label={stages.map((s, i) => `${s} ${n[i]}`).join(', ')} onPointerMove={point} onPointerDown={point} onPointerLeave={off} onPointerUp={(e) => { if (Math.abs(e.clientX - press.current) < 5) setPin(pin === over ? -1 : over); if (e.pointerType !== 'mouse') off() }} />
      <ul className="key four" onPointerLeave={off}>{stages.map((s, i) => <li key={s}><button type="button" aria-pressed={pin === i} data-dim={on >= 0 && on !== i} onPointerEnter={(e) => e.pointerType === 'mouse' && setOver(i)} onClick={() => setPin(pin === i ? -1 : i)}><span>{s}</span><b>{n[i].toLocaleString('en-US')}</b></button></li>)}</ul>
      <footer><p><Swap>{sending ? `Writing to ${left(device).toLocaleString('en-US')} people` : `${left(device).toLocaleString('en-US')} ${sent[device] ? 'reminded' : 'left a full cart'}`}</Swap></p><Act label="Remind them" icon={<PaperPlaneTilt weight="fill" />} busy={sending} done={sent[device] && 'Sent'} onAct={send} undo={{ label: 'Take the reminders back', icon: <ArrowCounterClockwise weight="bold" />, onAct: () => setSent({ ...sent, [device]: false }) }} /></footer>
    </Card>
  )
}
