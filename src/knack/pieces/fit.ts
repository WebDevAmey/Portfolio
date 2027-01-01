import { $, clamp, drag, lerp, Motion, rubber, smooth, Swap } from '../../lib/motion'
import { Word } from '../../verbs/word'
import { build, f, type Piece } from '../kit'
import { comma, forms } from '../words'

const HEAD = 44, ROW = 52, GIVE = .9
const rows: [string, number, string][] = [['Keyboards', 1204381, 'Best month since June, mostly the quiet ones'], ['Mice', 862940, 'Left-handed model sold out in nine days'], ['Stands', 97415, 'Two big offices ordered at the same time'], ['Cables', 8206, 'Everyone already owns too many of these']]
/** A narrow column rounds its numbers instead of hiding them, and opens them again on the way back. */
export function fit(host: HTMLElement): Piece {
  const total = rows.reduce((s, r) => s + r[1], 0), data = [...rows, ['Total', total, ''] as [string, number, string]], phone = host.clientWidth < 480, NAME = phone ? 84 : 116, PAD = phone ? 14 : 20
  const { el, W, tell } = build(host, 'ft', 560, HEAD + ROW * data.length + 48, `<div class="table" role="table" aria-label="Sales by product"><div class="tr head" role="row"><span role="columnheader">Product</span><span role="columnheader" class="rev">Revenue</span><span role="columnheader" class="note">Note</span></div>
    ${data.map(([n, v, t], i) => `<div class="tr${i === rows.length ? ' sum' : ''}" role="row"><span role="cell">${n}</span><span role="cell" class="num"><span class="sr">$${comma(v)}</span><span class="ink"></span></span><span role="cell" class="note"><span>${t}</span></span></div>`).join('')}<i class="col"></i><button class="split" type="button" role="slider" aria-label="Revenue column width"><i></i></button></div><div class="foot"><span class="hint"></span></div><span class="exact" aria-hidden="true"></span>`)
  const m: Motion = new Motion(draw), hint = new Swap(m, $(el, '.hint')), split = $(el, '.split'), col = $(el, '.col'), exact = $(el, '.exact'), lines = [...el.querySelectorAll<HTMLElement>('.tr')], notes = [...el.querySelectorAll<HTMLElement>('.note')], rev = $(el, '.rev'), size = phone ? 15 : 17
  const cells = data.map(([, v], i) => { const ink = lines[i + 1].querySelector<HTMLElement>('.ink')!; ink.style.fontSize = `${size}px`; const fs = forms(v), word = new Word(m, ink, fs[0].text); return { word, ink, fs, w: fs.map((q) => word.size(q.text)), k: 0, half: m.spring(word.width / 2, .4, .12) } })
  const least = Math.max(...cells.map((c) => c.w.at(-1)!)) + 2, most = Math.ceil(Math.max(...cells.map((c) => c.w[0]))) + 10, w = m.spring(most, .42, .16), hot = m.spring(0, .2, 0, true), pop = m.spring(0, .28, .12), popY = m.spring(HEAD + ROW / 2, .34, .1), popX = m.spring(0, .34, .1)
  let from = 0, over = -1, dragging = false, shown = ''
  split.setAttribute('aria-valuemin', String(Math.round(least))); split.setAttribute('aria-valuemax', String(most))

  /** Numbers lean on the wall for a moment before they give in. */
  function choose() {
    let worst = 0; cells.forEach((c, i) => { let k = c.w.findIndex((x) => x * GIVE <= w.x); if (k < 0) k = c.fs.length - 1; if (k !== c.k) { c.k = k; for (const g of c.word.glyphs) g.x.feel(.38, .16); c.word.set(c.fs[k].text); c.half.set(c.word.width / 2) } worst = Math.max(worst, Math.abs(c.fs[c.k].says - data[i][1]) / data[i][1]) })
    const t = worst ? `Rounded, never more than ${worst < .001 ? '0.1' : (Math.ceil(worst * 1000) / 10).toFixed(1)}% off.` : 'Drag the line. No #### here.'
    if (t !== shown) { const line = $(el, '.hint').lastElementChild; if (line && shown.startsWith('Rounded') && t.startsWith('Rounded')) { line.textContent = t; hint.text = t } else hint.set(t); shown = t }
  }
  function look(i: number) { if (dragging || i === over) return; over = i; const c = cells[i]; if (c && c.k > 0) { exact.textContent = c.fs[0].text; popY.x = pop.x < .05 ? HEAD + ROW * i + ROW / 2 : popY.x; popY.set(HEAD + ROW * i + ROW / 2); pop.feel(.26, .2).set(1) } else pop.feel(.18).set(0) }
  drag(split, {
    start: () => { dragging = true; over = -1; pop.set(0); from = w.x; hot.set(1) },
    move: (dx) => { const r = from + dx; w.jump(r < least ? least + rubber(r - least, 12) : r > most ? most + rubber(r - most, 24) : r); choose() },
    end: (_v, _w, tapped) => { dragging = false; hot.set(0); const mid = (most + least) / 2; w.feel(.4, .24).set(tapped ? (w.x > mid ? least : most) : clamp(w.x, least, most)); tell(`${cells.map((c, i) => `${data[i][0]} ${c.fs[c.k].text}`).join(', ')}.`) },
  })
  split.addEventListener('keydown', (e) => { const by = { ArrowLeft: -12, ArrowRight: 12, Home: -999, End: 999 }[e.key]; if (!by) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); w.feel(.42, .1).set(w.to > (most + least) / 2 ? least : most) } return } e.preventDefault(); w.feel(.3, .06).set(clamp(w.to + by, least, most)) })
  split.addEventListener('pointerenter', () => hot.set(1)); split.addEventListener('pointerleave', () => { if (!dragging) hot.set(0) })
  lines.slice(1).forEach((l, i) => { l.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') look(i) }); l.addEventListener('pointerleave', () => look(-1)); l.addEventListener('click', () => { over = -2; look(i) }) })

  function draw() {
    choose(); const x = PAD + NAME + w.x, line = x + 14
    cells.forEach((c) => { const push = clamp(w.x / c.w[c.k], .8, 1); c.ink.style.transform = `translateX(${f(x - c.half.x * push)}px) scaleX(${f(push, 4)})`; c.word.draw() })
    rev.style.transform = `translateX(${f(x - rev.offsetWidth)}px)`; for (const n of notes) { n.style.transform = `translateX(${f(line + 16)}px)`; n.style.width = `${f(W - line - 16 - PAD + 4)}px` }
    const h = clamp(hot.x); split.style.transform = `translateX(${f(line - 22)}px)`; col.style.transform = `translateX(${f(line)}px) scaleX(${f(lerp(1, 2, h), 3)})`; col.style.backgroundColor = `color-mix(in oklab,var(--blue) ${f(h * 100, 0)}%,var(--line))`; (split.firstElementChild as HTMLElement).style.backgroundColor = `color-mix(in oklab,var(--blue) ${f(h * 100, 0)}%,#c9cbd0)`; (split.firstElementChild as HTMLElement).style.transform = `scale(${f(lerp(1, 1.18, h), 3)})`
    popX.set(Math.max(x + 11, PAD + (phone ? 78 : 82) + exact.offsetWidth)); const p = pop.x; exact.style.opacity = f(smooth(p), 3); exact.style.visibility = p > .01 ? '' : 'hidden'; exact.style.transform = `translate(${f(popX.x)}px,${f(popY.x)}px) translate(-100%,-50%) scale(${f(lerp(.9, 1, p), 4)})`; hint.draw()
  }
  popX.jump(PAD + NAME + most + 11); choose(); hint.draw(); draw(); return { m }
}
