import { ArrowsOutSimpleIcon, PlayIcon } from '@phosphor-icons/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Piece } from './content'

const wide = matchMedia('(min-width: 760px)')
/** A component running for real. On a phone it shows its picture and opens over the whole screen, so it never fights the page for your scroll. */
export function Stage({ piece, onOpen }: { piece: Piece; onOpen: (p: Piece, card: HTMLElement) => void }) {
  const box = useRef<HTMLDivElement>(null), [room, setRoom] = useState(0), [ready, setReady] = useState(false), [live, setLive] = useState(wide.matches), [begun, begin] = useState(false)
  useEffect(() => { const f = () => setLive(wide.matches); wide.addEventListener('change', f); return () => wide.removeEventListener('change', f) }, [])
  // Let the page finish turning before the component starts loading.
  useEffect(() => { const t = setTimeout(() => begin(true), 480); return () => clearTimeout(t) }, [])
  useLayoutEffect(() => { const el = box.current!, f = () => setRoom(el.clientWidth); f(); const ro = new ResizeObserver(f); ro.observe(el); return () => ro.disconnect() }, [])
  // Drawn at the size it was made for, then scaled down until all of it fits.
  const tall = Math.max(420, Math.min(720, innerHeight * 0.74)), k = room ? Math.min(1, room / piece.w, tall / piece.h) : 1, height = live ? Math.round(Math.min(tall, piece.h * k)) : undefined
  return (
    <div className="stage" ref={box} style={{ height, aspectRatio: live ? undefined : `${piece.w} / ${piece.h}` }} data-ready={ready || undefined}>
      {/* The picture sits exactly where the live one will be. Behind it, its own left edge is stretched out to fill the sides. */}
      {live && <i className="edge" style={{ backgroundImage: `url(${piece.image})` }} />}
      <img src={piece.image} alt="" style={live ? { width: piece.w * k, left: '50%', translate: '-50%' } : undefined} />
      {live ? begun && <iframe src={`/${piece.page}`} title={`${piece.name}, live`} style={{ width: `${100 / k}%`, height: `${100 / k}%`, transform: k < 1 ? `scale(${k})` : undefined }} onLoad={(e) => {
        const d = e.currentTarget.contentDocument; if (d && piece.css) { const s = d.createElement('style'); s.textContent = piece.css; d.head.append(s) } setTimeout(() => setReady(true), 420)
      }} /> : <button className="try" onClick={() => onOpen(piece, box.current!)}><span><PlayIcon weight="fill" />Try it</span></button>}
      {live && <button className="grow" onClick={() => onOpen(piece, box.current!)} aria-label={`Open ${piece.name} full size`} title="Full size"><ArrowsOutSimpleIcon /></button>}
    </div>
  )
}
