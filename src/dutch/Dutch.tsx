import { useLayoutEffect, useRef } from 'react'
import { dishes, money, people, tips } from './bill'
import { setup } from './engine'
import './dutch.css'

export function Dutch() {
  const root = useRef<HTMLElement>(null)
  useLayoutEffect(() => setup(root.current!), [])
  return (
    <main className="stage" ref={root}>
      <h1 className="sr">Split the bill</h1>
      <div className="table">
        <div className="head">
          <div><p className="crumb"><b>Osteria Lume</b><i>/</i>Dec 28</p><p className="due"><span className="sum" /><span className="state" /></p></div>
          <button className="even" type="button">Split evenly</button>
        </div>
        <div className="tips" role="group" aria-label="Tip"><i className="knob" aria-hidden="true" />{tips.map((t) => <button type="button" key={t} aria-label={t ? `${t} percent tip` : 'No tip'}>{t}%</button>)}</div>
        <div className="seats">{people.map((p) => (
          <div className="seat" key={p.id}><i className="tint" /><img className="face" src={`/dutch/${p.id}.webp`} alt="" width="40" height="40" /><b className="who">{p.name}</b><span className="status" /><span className="amount" /><span className="tick" aria-hidden="true"><svg width="12" height="12" viewBox="0 0 12 12"><path d="m2.500 6.300 2.400 2.400 4.600-5" pathLength="1" /></svg></span></div>
        ))}</div>
        <div className="spots">{dishes.map((d) => (
          <div className="spot" key={d.id}><i className="ring" /><span className="ate" aria-hidden="true">{people.map((p) => <img key={p.id} src={`/dutch/${p.id}.webp`} alt="" width="30" height="30" />)}</span><button className="take" type="button" /><p className="name"><b>{d.name}</b><span className="price" /></p></div>
        ))}</div>
        <div className="plates" aria-hidden="true">{dishes.map((d) => <div className="plate" key={d.id}><i className="shade" />{people.map((p) => <i className="piece" key={p.id}><img src={`/dutch/${d.id}.webp`} alt="" draggable={false} /></i>)}</div>)}</div>
        <p className="bubble" aria-hidden="true"><span /><i /></p>
        <span className="cash" aria-hidden="true" />
        <div className="square"><svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="22" /><path d="m13 22.800 6.200 6.200L31 16" pathLength="1" /></svg><b>All square</b><span /></div>
        <div className="foot"><span className="hint" /><button className="ask" type="button"><span /></button></div>
      </div>
      <p className="sr" role="status" />
      <span className="sr">{dishes.map((d) => `${d.name} ${money(d.cents)}`).join(', ')}</span>
    </main>
  )
}
