import { ArrowUp } from '@phosphor-icons/react'
import { useEffect, useRef, useState } from 'react'
import { blend, buzz, calm, Card, clamp, css, INK, REST, RISK, SAFE, snd, Spring, Swap, useCanvas } from './kit'
import { open, seal, tamper, type Box } from './vault'

const COLS = 22, ROWS = 6, FACE = '"SF Mono", ui-monospace, Menlo, monospace'
/** Breaks the message into lines of whole words, so it reads well in the grid. */
export function wrap(text: string) { const lines = ['']; for (const word of text.split(/\s+/)) { const last = lines[lines.length - 1]; if ((last ? `${last} ${word}` : word).length <= COLS) lines[lines.length - 1] = last ? `${last} ${word}` : word; else { let w = word; if (!last) lines.pop(); while (w.length > COLS) { lines.push(w.slice(0, COLS)); w = w.slice(COLS) } lines.push(w) } } return lines.slice(0, ROWS) }
/** One message, seen two ways. Drag the line: left of it is what you read, right of it is what everyone in between gets.
 *  Change a single letter on their side and yours refuses to open, because the seal no longer fits. */
export function Message() {
  const [text, setText] = useState('Landing at nine. The key is under the blue pot.'), [draft, setDraft] = useState(''), [at, setAt] = useState(58), [broken, setBroken] = useState(false), [near, setNear] = useState(false), box = useRef<HTMLDivElement>(null), bar = useRef<HTMLDivElement>(null)
  const q = useRef({ lines: wrap(text), box: null as Box | null, was: '', code: '', x: new Spring(1.06, 130, 17), stir: new Float32Array(COLS * ROWS), size: Array.from({ length: COLS * ROWS }, () => new Spring(0, 260, 20)), shut: new Spring(0, 90, 15), seen: -1, over: -1, turn: 0, press: null as null | { x: number; line: boolean; moved: boolean } }).current
  const [canvas, wake] = useCanvas((g, w, h, dt, t) => {
    let on = q.x.step(dt); if (q.shut.step(dt)) on = true; const cw = w / COLS, ch = h / ROWS, line = q.x.x * COLS; bar.current!.style.transform = `translateX(${(q.x.x * w).toFixed(2)}px)`
    const col = Math.floor(line); if (col !== q.seen) { if (q.seen >= 0 && q.press) snd.tick(.7 + clamp(col / COLS) * .6); q.seen = col; for (let r = 0; r < ROWS; r++) for (let c = Math.max(0, col - 1); c <= Math.min(COLS - 1, col + 1); c++) q.stir[r * COLS + c] = .1 + ((r * 7 + c * 3) % 5) * .045 }
    g.textAlign = 'center'; g.textBaseline = 'middle'; const font = Math.min(cw * 1.6, ch * .66), shut = clamp(q.shut.x); g.font = `500 ${font}px ${FACE}`
    for (let i = 0; i < COLS * ROWS; i++) {
      const c = i % COLS, r = (i / COLS) | 0, x = (c + .5) * cw, y = (r + .5) * ch, plain = c + .5 < line, s = q.size[i], letter = q.lines[r]?.[c]; if (q.stir[i] > 0) { q.stir[i] -= dt; on = true }
      const changed = q.code[i] !== q.was[i], mixing = q.stir[i] > 0; s.to = !plain && (q.over === i || changed) ? 1 : 0; if (s.step(dt)) on = true
      if (plain) { // your side: letters, or shut dots when the seal is broken
        if (!letter || letter === ' ') continue; const u = clamp(shut * 1.7 - (1 - c / Math.max(1, line)) * .7); if (mixing && u < .5) { g.fillStyle = css(INK); g.fillText(q.code[(i * 7 + Math.floor(t * 26)) % (q.code.length || 1)] ?? '', x, y - 1.5); continue }
        if (u < .98) { g.globalAlpha = 1 - u; g.fillStyle = css(INK); g.fillText(letter, x, y); g.globalAlpha = 1 } if (u > .02) { g.fillStyle = css(blend(REST, RISK, .25 * u)); g.beginPath(); g.arc(x, y, font * .17 * u, 0, 7); g.fill() } continue
      }
      const ch1 = mixing ? q.code[(i * 7 + Math.floor(t * 26)) % (q.code.length || 1)] : q.code[i]; if (!ch1) continue; const k = clamp(s.x, 0, 1.2)
      if (k > .02) { const z = Math.min(cw, ch) * 1.06 * (.7 + .3 * k); g.globalAlpha = clamp(k); g.fillStyle = css(changed ? RISK : SAFE); g.beginPath(); g.roundRect(x - z / 2, y - z / 2 - 1, z, z, z * .3); g.fill(); g.globalAlpha = 1 }
      g.fillStyle = k > .5 ? '#fff' : css(SAFE, mixing ? 1 : .4 + ((i * 37) % 11) / 11 * .5); g.fillText(ch1, x, y - (mixing ? 1.5 : 0))
    }
    return on
  })
  const show = (b: Box) => { q.box = b; q.was = q.code = b.text; wake() }
  const send = (t: string) => { const id = ++q.turn; q.lines = wrap(t); setBroken(false); q.shut.to = 0; void seal(t, COLS * ROWS).then((b) => { if (id === q.turn) show(b) }) }
  useEffect(() => { const id = ++q.turn; void seal(text, COLS * ROWS).then((b) => { if (id === q.turn) { show(b); q.x.to = .58; wake() } }) }, []) // eslint-disable-line
  /** Someone on the way changes one letter, or changes it back. Then the message really is opened again. */
  const touch = (i: number) => {
    const b = q.box; if (!b || !q.code[i]) return; q.code = q.code[i] === q.was[i] ? tamper(q.code, i) : q.code.slice(0, i) + q.was[i] + q.code.slice(i + 1); snd.key(); buzz(8); const id = ++q.turn
    void open(b, q.code).then((t) => { if (id !== q.turn) return; const bad = t === null; if (bad !== broken) for (let n = 0; n < COLS * ROWS; n++) q.stir[n] = n % COLS + .5 < q.x.x * COLS ? .06 + ((n % COLS) * .012) : 0; setBroken(bad); q.shut.to = bad ? 1 : 0; bad ? (snd.bad(), buzz([14, 50, 14])) : snd.good(); wake() }); wake()
  }
  const move = (to: number, jump = false) => { const v = clamp(to, 0, 1); q.x.to = v; if (jump) { q.x.x = v; q.x.v = 0 } setAt(Math.round(v * 100)); wake() }
  const where = (e: React.PointerEvent) => { const b = box.current!.getBoundingClientRect(); return { x: (e.clientX - b.left) / b.width, y: clamp((e.clientY - b.top) / b.height, 0, .999), px: e.clientX - b.left, w: b.width } }
  const cell = (p: { x: number; y: number }) => { const c = Math.floor(clamp(p.x, 0, .999) * COLS); return c + .5 < q.x.x * COLS ? -1 : Math.floor(p.y * ROWS) * COLS + c }
  const done = (e: React.PointerEvent<HTMLElement>, tap: boolean) => { const p = q.press, h = where(e); q.press = null; delete e.currentTarget.dataset.down; if (tap && p && !p.moved && !p.line) { const i = cell(h); if (i >= 0) touch(i); else move(h.x) } if (e.pointerType !== 'mouse') q.over = -1; wake() }
  return (
    <Card name="message" title="Message" meta={<Swap>{broken ? 'Changed on the way' : 'End-to-end encrypted'}</Swap>} data-broken={broken}>
      <div className="ends"><span data-on={at > 8}><Swap>{broken ? 'Refused to open' : 'You'}</Swap></span><span data-on={at < 92}><Swap>{broken ? 'Tap it to put it back' : near ? 'Tap a letter to change it' : 'Everyone else'}</Swap></span></div>
      <div className="cipher" ref={box} role="slider" tabIndex={0} aria-label="How much of the message is unlocked. Press Enter to change one letter of the sealed text" aria-valuemin={0} aria-valuemax={100} aria-valuenow={at} aria-valuetext={broken ? 'Changed on the way, refused to open' : at > 95 ? text : `${at} percent readable`} onPointerEnter={() => setNear(true)}
        onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); const p = where(e), line = Math.abs(p.px - q.x.x * p.w) < 18; q.press = { x: p.px, line, moved: false }; q.over = line ? -1 : cell(p); if (line) { e.currentTarget.dataset.down = 'true'; snd.key(); buzz(8) } wake() }}
        onPointerMove={(e) => { const p = where(e), d = q.press; if (d) { if (!d.moved && Math.abs(p.px - d.x) > 4) { d.moved = true; q.over = -1; e.currentTarget.dataset.down = 'true' } if (d.moved) move(p.x, Math.abs(p.x - q.x.x) < .09); return } const i = Math.abs(p.px - q.x.x * p.w) < 18 ? -1 : cell(p); if (i !== q.over) { q.over = i; wake() } e.currentTarget.style.cursor = i >= 0 ? 'pointer' : '' }}
        onPointerUp={(e) => done(e, true)} onPointerCancel={(e) => done(e, false)} onPointerLeave={() => { setNear(false); if (!q.press) { q.over = -1; wake() } }}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); let i = [...q.code].findIndex((c, n) => c !== q.was[n]); if (i < 0) { i = 2 * COLS + COLS - 3; if (q.x.x > .85) move(.6) } touch(i); return } const d = { ArrowLeft: -.067, ArrowRight: .067, Home: -1, End: 1 }[e.key]; if (d) { e.preventDefault(); move(q.x.to + d) } }}>
        <canvas ref={canvas} aria-hidden /><div className="blade" ref={bar}><i /></div>
      </div>
      <form className="type" onSubmit={(e) => { e.preventDefault(); const t = draft.trim(); if (!t) return; setText(t); setDraft(''); snd.hum(); q.x.x = 1.05; q.x.v = 0; move(1); send(t); setTimeout(() => move(.5), calm() ? 0 : 620) }}>
        <input aria-label="Write a message" placeholder="Write a message" value={draft} maxLength={72} onChange={(e) => setDraft(e.target.value)} /><button type="submit" className="send" aria-label="Encrypt and send" disabled={!draft.trim()}><ArrowUp weight="bold" /></button>
      </form>
      <span className="sr" role="status">{broken ? 'One letter was changed on the way. The message refused to open.' : ''}</span>
    </Card>
  )
}
