import { memo } from 'react'
import { CATS, type Cat } from './model'
/** A number whose digits turn like a counter. */
export const Count = memo(({ value, unit }: { value: number; unit?: string }) => { const s = value.toFixed(1); return <span className="count"><span className="sr">{s} {unit}</span><span aria-hidden="true">{[...s].map((c, i) => { const k = s.length - i; return c === '.' ? <i key={k} className="pt">.</i> : <i key={k} className="dg"><b style={{ transform: `translateY(${-Number(c) * 10}%)` }}>{'0123456789'.split('').map((d) => <u key={d}>{d}</u>)}</b></i> })}{unit && <small>{unit}</small>}</span></span> })
/** Five by five dots, one picture for each kind of file. */
export const Glyph = memo(({ cat }: { cat: Cat }) => <svg className="glyph" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">{CATS[cat].glyph.replace(/ /g, '').split('').map((v, i) => <circle key={i} cx={2 + (i % 5) * 4} cy={2 + Math.floor(i / 5) * 4} r={v === '1' ? 1.75 : 0.75} data-on={v} style={{ transitionDelay: `${((i % 5) + Math.floor(i / 5)) * 16}ms` }} />)}</svg>)
