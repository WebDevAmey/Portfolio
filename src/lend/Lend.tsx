import { useLayoutEffect, useRef } from 'react'
import { roll } from './roll'
import { setup } from './engine'
import './lend.css'

export function Lend() {
  const root = useRef<HTMLElement>(null)
  useLayoutEffect(() => setup(root.current!), [])
  return (
    <main className="stage" ref={root}>
      <h1 className="sr">Photos</h1>
      <div className="phone"><div className="screen">
        <div className="view" tabIndex={0} role="group" aria-roledescription="photo viewer">
          <div className="gap"><svg width="20" height="24" viewBox="0 0 20 24" aria-hidden="true"><path d="M5.500 10V7a4.500 4.500 0 0 1 9 0v3" /><rect x="2.500" y="10" width="15" height="11.500" rx="3" /></svg><b /></div>
          {roll.map((p) => <div className="photo" key={p.id}><img src={`/lend/${p.id}.webp`} alt="" draggable={false} style={{ objectPosition: p.at }} /></div>)}
        </div>
        <div className="bar" aria-hidden="true"><b>9:41</b><span className="icons">
          <svg width="18" height="12" viewBox="0 0 18 12"><rect y="8" width="3" height="4" rx=".8" /><rect x="5" y="5.500" width="3" height="6.500" rx=".8" /><rect x="10" y="3" width="3" height="9" rx=".8" /><rect x="15" width="3" height="12" rx=".8" /></svg>
          <svg width="17" height="12" viewBox="0 0 17 12"><path d="M8.500 2.300c2.300 0 4.400.9 6 2.400l1.100-1.200A10.300 10.300 0 0 0 8.500.7C5.800.7 3.300 1.700 1.400 3.500l1.100 1.200a8.700 8.700 0 0 1 6-2.400Zm0 3.800c1.300 0 2.500.5 3.400 1.300l1.200-1.200a6.700 6.700 0 0 0-9.200 0l1.200 1.200c.9-.8 2.100-1.300 3.400-1.300Zm2.300 2.700a3.300 3.300 0 0 0-4.600 0l2.300 2.500 2.300-2.500Z" /></svg>
          <svg width="27" height="13" viewBox="0 0 27 13"><rect x=".5" y=".5" width="23" height="12" rx="3.800" fill="none" stroke="#17181a" strokeOpacity=".35" /><rect x="2" y="2" width="20" height="9" rx="2.500" /><path d="M25 4.500v4c.8-.3 1.400-1.100 1.400-2s-.6-1.700-1.400-2Z" opacity=".4" /></svg>
        </span></div>
        <div className="title"><b className="place" /><span className="when" /></div>
        <div className="strip">
          {roll.map((p, i) => <button className="thumb" type="button" tabIndex={-1} key={p.id} data-i={i} aria-label={`${p.place}, ${p.when}: ${p.alt}`}><img src={`/lend/${p.id}-s.webp`} alt="" draggable={false} /></button>)}
          <div className="frame"><i className="slide" />
            <button className="grip l" type="button" role="slider" aria-label="First photo to show" aria-valuemin={1} aria-valuemax={roll.length}><svg width="6" height="14" viewBox="0 0 6 14" aria-hidden="true"><path d="M4.500 1.500 1.500 7l3 5.500" /></svg></button>
            <button className="grip r" type="button" role="slider" aria-label="Last photo to show" aria-valuemin={1} aria-valuemax={roll.length}><svg width="6" height="14" viewBox="0 0 6 14" aria-hidden="true"><path d="m1.500 1.500 3 5.500-3 5.500" /></svg></button>
          </div>
          <span className="tag" aria-hidden="true"><i />One swipe away</span>
        </div>
        <div className="tools">
          <button className="round" type="button"><svg className="heart" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.200C7.200 16.600 3.500 13.200 3.500 9.200c0-2.700 2-4.700 4.500-4.700 1.600 0 3.100.8 4 2.200.9-1.400 2.400-2.200 4-2.200 2.500 0 4.500 2 4.500 4.700 0 4-3.700 7.400-8.500 11Z" /></svg><svg className="cross" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="m6.500 6.500 11 11m0-11-11 11" /></svg></button>
          <button className="pill" type="button"><span className="word" /></button>
        </div>
        <div className="told">
          <p className="row"><span>Mum had your phone for</span><b className="long" /></p>
          <p className="row"><span>Tried to see more</span><b className="tries" /></p>
          <div className="note"><img src="/dutch/june.webp" alt="" width="38" height="38" /><p><b>June</b><span className="line" /></p><time>Held</time></div>
          <div className="acts"><button className="say one" type="button">Not yet</button><button className="say two" type="button"><span className="word" /></button></div>
        </div>
        <button className="island" type="button" tabIndex={-1}><span className="calm"><svg width="13" height="16" viewBox="0 0 13 16" aria-hidden="true"><path className="hoop" d="M3.500 7V4.500a3 3 0 0 1 6 0V7" /><rect x="1.500" y="7" width="10" height="7.500" rx="2" /></svg><span className="says" /></span>
          <svg className="face" width="56" height="56" viewBox="0 0 56 56" aria-hidden="true"><g className="glyph"><path d="M4 17V11a7 7 0 0 1 7-7h6M39 4h6a7 7 0 0 1 7 7v6M52 39v6a7 7 0 0 1-7 7h-6M17 52h-6a7 7 0 0 1-7-7v-6" /><path d="M18.500 20v5M37.500 20v5M28.500 20v10.500a2.500 2.500 0 0 1-2.500 2.500h-1M19 38.500c5 4.500 13 4.500 18 0" /></g><path className="yes" d="m17 29 8 8 15-17" pathLength="1" /></svg></button>
        <span className="home" aria-hidden="true" />
      </div></div>
      <div className="chip"><img src="/lend/mum.webp" alt="" width="40" height="40" /><p><b>Mum has your phone</b><span className="since" /></p><button className="back" type="button">Take it back</button></div>
      <p className="sr" role="status" />
    </main>
  )
}
