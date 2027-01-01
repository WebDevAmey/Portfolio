import { useImperativeHandle, useLayoutEffect, useRef, type Ref } from 'react'
export type Dial = { /** 0 is the first size, 1 the second */ set: (t: number) => void }
const UNITS = ['bytes', 'KB', 'MB', 'GB']
/** The scale a size is written in. It is picked once from the biggest value, so the figure does not change shape while it falls. */
export const scale = (top: number) => { let i = 0, n = top; while (n >= 999.5 && i < 3) { n /= 1000; i++ } const dots = !i ? 0 : n < 9.995 ? 2 : n < 99.95 ? 1 : 0; return { unit: UNITS[i], per: 1000 ** i, dots, digits: Math.max(1, String(Math.floor(n + (dots ? 0 : 0.5))).length) + dots } }
/** Where each wheel stands. The last rests on a figure, then flips to the next; the others move only while the one to their right passes 9. */
export const wheels = (n: number, digits: number) => { const out: number[] = []; const f = n - Math.floor(n); let carry = f < 0.35 ? 0 : f > 0.95 ? 1 : ((f - 0.35) / 0.6) ** 2 * (3 - (f - 0.35) / 0.3); for (let k = 0; k < digits; k++) { const whole = Math.floor(Math.floor(n) / 10 ** k), d = whole % 10; out.push(d + carry); carry = d === 9 ? carry : 0 } return out.reverse() }
/** A size on number wheels. It is moved from outside, once per frame, without asking React to draw. */
export function Roll({ from, to, ref }: { from: number; to: number; ref: Ref<Dial> }) {
  const f = scale(from), box = useRef<HTMLSpanElement>(null), last = useRef(0), k = 10 ** f.dots, a = Math.round((from / f.per) * k), b = Math.round((to / f.per) * k)
  const put = (t: number) => { last.current = t; const w = wheels(Math.max(0, a + (b - a) * t), f.digits), el = box.current!.querySelectorAll<HTMLElement>('i'); let seen = false; w.forEach((d, j) => { if (Math.floor(d) > 0 || j >= f.digits - f.dots - 1) seen = true; el[j].style.transform = `translateY(${(-d * 100) / 11}%)`; el[j].parentElement!.toggleAttribute('data-off', !seen) }) }
  useImperativeHandle(ref, () => ({ set: put })); useLayoutEffect(() => put(last.current), [a, b]) // eslint-disable-line
  const text = `${(from / f.per).toFixed(f.dots)} ${f.unit}`
  return <span className="zp-roll"><span className="zp-hide">{text}</span><span ref={box} aria-hidden="true">{Array.from({ length: f.digits }, (_, k) => [k === f.digits - f.dots && <b key="dot">.</b>, <span key={k}><i>{[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((d, j) => <em key={j}>{d}</em>)}</i></span>])}</span><small aria-hidden="true">{f.unit}</small></span>
}
