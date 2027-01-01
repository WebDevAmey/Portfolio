import { useLayoutEffect, useRef } from 'react'
import { body, boxes, files, promise } from './files'
import { setup } from './engine'
import './attached.css'

export function Attached() {
  const root = useRef<HTMLElement>(null)
  useLayoutEffect(() => setup(root.current!), [])
  return (
    <main className="stage" ref={root}>
      <h1 className="sr">New message</h1>
      <div className="window">
        <div className="compose">
          <div className="top dim"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><rect x="1.700" y="3" width="12.600" height="10" rx="2.200" /><path d="m2.300 4.600 5 4a1.100 1.100 0 0 0 1.400 0l5-4" /></svg><span>Drafts</span><i>/</i><b>Green tiles, final answer</b></div>
          <div className="to dim"><span>To</span><img src="/dutch/ana.webp" alt="" width="22" height="22" /><b>Maya Lindqvist</b></div>
          <div className="body">
            <svg className="folder" aria-hidden="true"><path /><path className="fill" /></svg><i className="caret" aria-hidden="true" />
            {body.map((p, i) => <p key={i}>{p.split(' ').map((w, k) => promise.test(w)
              ? <span key={k}><button className="w key" type="button" tabIndex={-1}><span>{w}</span><i className="hole" /></button>{' '}</span>
              : <span key={k}><span className="w">{w}</span>{' '}</span>)}</p>)}
            <p className="sign"><span><span className="w">Sam</span></span></p>
          </div>
          <div className="caps">{files.map((f) => <div className="cap" key={f.name}><b>{f.name}</b><span>{f.when}</span></div>)}</div>
          <div className="bottom">
            <span className="clip" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 18 18"><path d="m15 8.300-6.100 6.100a3.700 3.700 0 0 1-5.300-5.300l6.500-6.500a2.500 2.500 0 0 1 3.500 3.500l-6.400 6.500a1.200 1.200 0 0 1-1.800-1.800L11 5.200" /></svg></span>
            <button className="left" type="button"><span /></button>
            <button className="send" type="button"><span className="word" /><svg className="slot" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M14 2 7.300 8.700M14 2 9.700 14 7.300 8.700 2 6.300 14 2Z" /></svg></button>
          </div>
        </div>
        <div className="toast">
          <div className="sent"><b className="line"><span /></b><span className="file" /></div>
          <button className="undo" type="button"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.500" /><circle className="ring" cx="8" cy="8" r="6.500" pathLength="1" /></svg><span /></button>
          <div className="reply"><img src="/dutch/ana.webp" alt="" width="28" height="28" /><p><b>Maya</b><span className="text" /><span className="dots"><i /><i /><i /></span></p><time>now</time></div>
          <div className="wall" aria-hidden="true">{Array.from({ length: boxes.across * boxes.down }, (_, i) => <i key={i} />)}</div>
          <p className="order"><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="9" /><path d="m5.200 9.300 2.600 2.600 5-5.600" pathLength="1" /></svg><b>14 boxes ordered</b><span>Arriving Thursday</span></p>
        </div>
        {files.map((f, i) => <button className="shot" type="button" key={f.name} aria-label={`Attach ${f.name}, ${f.when}`} data-i={i}><img src={f.src} alt="" draggable={false} /></button>)}
        <svg className="plane" width="22" height="22" viewBox="0 0 16 16" aria-hidden="true"><path d="M14 2 9.700 14 7.300 8.700 2 6.300 14 2Z" /></svg>
      </div>
      <p className="sr" role="status" />
    </main>
  )
}
