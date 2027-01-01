import { $, clamp, drag, lerp, Motion, rubber, smooth, Swap } from '../../lib/motion'
import { Btn, build, f, later, type Piece } from '../kit'
import { drafts, follow } from '../words'

const LINE = 34, TOP = 74, FOOT = 70, GIVE = .84
/** Push the bottom edge up and the words that carried nothing are squeezed out. */
export function shorter(host: HTMLElement): Piece {
  const { el, W, tell } = build(host, 'sh', 560, 420, `<div class="paper"><p class="to"><span>To</span> Tom Adeyemi</p><div class="text" aria-hidden="true"></div><p class="sr words"></p><div class="foot"><span class="tone"></span><span class="hint"></span><button class="btn" type="button"></button></div><button class="edge" type="button" role="slider" aria-orientation="vertical" aria-label="Email length" aria-valuemin="1" aria-valuemax="6"><i></i></button></div><div class="answer"><b>Tom</b><span class="said"></span></div>`)
  const m: Motion = new Motion(draw), L = later(m), paper = $(el, '.paper'), text = $(el, '.text'), words = $(el, '.words'), foot = $(el, '.foot'), edge = $(el, '.edge'), answer = $(el, '.answer'), hint = new Swap(m, $(el, '.hint')), tone = new Swap(m, $(el, '.tone')), said = $(el, '.said'), btn = new Btn(m, $(el, '.btn'), 'Send')
  const phone = W < 480, size = phone ? 19 : 22; text.style.fontSize = `${size}px`
  // Ask the browser where every word of every draft lands.
  const ruler = document.createElement('div'); ruler.className = 'measure'; text.append(ruler)
  const laid = drafts.map((d) => { const parts = d.text.split(' '); ruler.innerHTML = parts.map((w) => `<span>${w}</span>`).join(' '); const at = [...ruler.children].map((s) => ({ x: (s as HTMLElement).offsetLeft, y: (s as HTMLElement).offsetTop })); return { parts, at, h: at.at(-1)!.y + LINE } }); ruler.remove()
  type W_ = { el: HTMLElement; is: (string | undefined)[]; at: { x: number; y: number }[]; x: ReturnType<Motion['spring']>; y: ReturnType<Motion['spring']>; o: ReturnType<Motion['spring']>; on: boolean }
  const all: W_[] = []; let prev: W_[] = []
  laid.forEach((l, s) => { const link = s ? follow(laid[s - 1].parts, l.parts) : []; prev = l.parts.map((p, j) => { let w = link[j] >= 0 ? prev[link[j]] : undefined; if (!w) { const e = document.createElement('span'); e.className = 'word'; text.append(e); w = { el: e, is: [], at: [], x: m.spring(0, .42, .1), y: m.spring(0, .42, .1), o: m.spring(0, .2, 0, true), on: false }; all.push(w) } w.is[s] = p; w.at[s] = l.at[j]; return w }) })
  const h = m.spring(laid[0].h, .44, .14), sent = m.spring(0, .44, .1), grip = m.spring(1, .2, 0, true)
  let stage = -1, from = 0, state: 'edit' | 'sent' | 'done' = 'edit'

  function set(s: number, now = false) {
    if (s === stage) return; stage = s; const n = laid[s].parts.length, secs = Math.max(1, Math.round(n / 4))
    for (const w of all) {
      const t = w.is[s], p = w.at[s]
      if (t === undefined) { if (w.on) { w.on = false; w.o.feel(.16).set(0) } continue }
      if (w.el.textContent !== t) w.el.textContent = t
      if (now || !w.on && w.o.x < .05) { w.x.jump(p.x); w.y.jump(p.y) } else if (Math.abs(w.y.to - p.y) > 4) { // A new line: step out here, step in there. Nothing flies through its neighbours.
        w.on = true; w.o.feel(.12).set(0); m.after(70, () => { if (stage !== s) return; w.x.jump(p.x + (p.y < w.y.to ? 10 : -10)); w.x.set(p.x); w.y.jump(p.y); w.o.feel(.24).set(1) }); continue
      } else { w.x.set(p.x); w.y.set(p.y) }
      w.on = true; now ? w.o.jump(1) : w.o.feel(.26).set(1)
    }
    hint.set(`${n} words, ${secs} s to read`, 1, now); tone.set(drafts[s].tone, 1, now); words.textContent = drafts[s].text
    edge.setAttribute('aria-valuenow', String(6 - s)); edge.setAttribute('aria-valuetext', `${n} words, ${drafts[s].tone.toLowerCase()}`)
  }
  /** The longest draft that still fits, with a little squeezing. */
  function fits(raw: number) { if (raw < laid[4].h - 24) return 5; const i = laid.findIndex((l) => l.h * GIVE <= raw); return i < 0 ? 4 : Math.min(i, 4) }
  function send() {
    if (state === 'done') { L.clear(); state = 'edit'; sent.set(0); grip.set(1); edge.inert = false; btn.set('Send', false); h.feel(.5, .08).set(laid[0].h); set(0); tell('New draft.'); return }
    if (state !== 'edit') return; state = 'sent'; grip.set(0); edge.inert = true; btn.set('Sent', true); const d = drafts[stage]
    L.in(650, () => { said.textContent = d.reply; sent.set(1); tell(`Tom replied: ${d.reply}`) }); L.in(1500, () => { state = 'done'; btn.set('Start over', false) })
  }
  btn.el.onclick = send
  drag(edge, {
    start: () => { if (state !== 'edit') return false; from = h.x },
    move: (_dx, dy) => { const raw = from + dy, lo = laid[4].h, hi = laid[0].h; h.jump(raw < lo ? lo + rubber(raw - lo, 14) : raw > hi ? hi + rubber(raw - hi, 40) : raw); set(fits(raw)) },
    end: () => { h.feel(.44, .24).set(laid[stage].h) },
  })
  edge.addEventListener('keydown', (e) => { const by = { ArrowUp: 1, ArrowLeft: 1, ArrowDown: -1, ArrowRight: -1, Home: 9, End: -9 }[e.key]; if (!by || state !== 'edit') return; e.preventDefault(); set(clamp(stage + by, 0, 5)); h.feel(.36, .06).set(laid[stage].h) })

  function draw() {
    const H = h.x, k = clamp(H / laid[stage].h, GIVE, 1)
    paper.style.height = `${f(TOP + H + FOOT)}px`; foot.style.transform = `translateY(${f(TOP + H)}px)`; edge.style.transform = `translate(-50%,${f(TOP + H + FOOT - 22)}px)`; edge.style.opacity = f(clamp(grip.x), 3)
    for (const w of all) {
      const o = clamp(w.o.x), out = !w.on; if (o < .01 && out) { w.el.style.visibility = 'hidden'; continue } w.el.style.visibility = ''
      // A leaving word is pressed flat between its neighbours; a returning one opens up again.
      w.el.style.transform = `translate(${f(w.x.x)}px,${f(w.y.x * k)}px) scale(${f(lerp(.55, 1, o), 3)},${f(lerp(.8, 1, o), 3)})`; w.el.style.opacity = f(o, 3); w.el.style.filter = o < .98 ? `blur(${f((1 - o) * 2.5)}px)` : ''; w.el.style.color = out ? '#d6453a' : ''
    }
    const a = clamp(sent.x, 0, 1.2); answer.style.transform = `translateY(${f(TOP + H + FOOT + 18 + (1 - a) * -14)}px) scale(${f(lerp(.96, 1, a), 4)})`; answer.style.opacity = f(smooth(a), 3); answer.style.visibility = a > .01 ? '' : 'hidden'
    hint.draw(); tone.draw(); btn.draw()
  }
  set(0, true); draw(); return { m }
}
