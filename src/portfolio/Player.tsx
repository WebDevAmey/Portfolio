import { useEffect, useRef, useState } from 'react'
import type { Piece } from './content'

/** Opens a real, working component out of its picture on the shelf. */
export function Player({ piece, card, onClose }: { piece: Piece; card: HTMLElement; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null), leaving = useRef(false), [ready, setReady] = useState(false), [begun, begin] = useState(false)
  // Pieces built for a wide window are shrunk to fit rather than squeezed. On a phone they use their own small layout.
  const [fit] = useState(() => (innerWidth >= 900 ? Math.min(1, (innerWidth - 32) / piece.w) : 1))
  const fly = (back: boolean) => {
    const el = box.current!, r = el.getBoundingClientRect(), from = (card.querySelector('.photo') ?? card).getBoundingClientRect(), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, s = from.width / r.width
    const small = { transform: `translate(${from.left + from.width / 2 - r.left - r.width / 2}px,${from.top + from.height / 2 - r.top - r.height / 2}px) scale(${s})`, opacity: back ? 0 : 0.4 }, full = { transform: 'none', opacity: 1 }
    return el.animate(calm ? [{ opacity: back ? 1 : 0 }, { opacity: back ? 0 : 1 }] : back ? [full, small] : [small, full], { duration: calm ? 120 : back ? 300 : 460, easing: back ? 'cubic-bezier(.5,0,.75,.2)' : 'cubic-bezier(.2,.9,.25,1)', fill: 'both' })
  }
  const close = () => { if (leaving.current) return; leaving.current = true; box.current!.dataset.leaving = ''; void fly(true).finished.then(onClose) }
  useEffect(() => {
    const el = box.current!; el.showModal(); const a = fly(false); // The component only starts loading once the card has finished growing, so the two never fight for the same frames.
    void a.finished.then(() => { a.cancel(); begin(true) }).catch(() => {}); document.documentElement.style.overflow = 'hidden'
    return () => { document.documentElement.style.overflow = ''; card.focus({ preventScroll: true }) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <dialog ref={box} className="player" aria-label={piece.name} style={{ '--w': piece.w, '--h': piece.h } as React.CSSProperties} onCancel={(e) => { e.preventDefault(); close() }} onClick={(e) => { if (e.target === e.currentTarget) close() }}>
      <div className="screen"><img src={piece.image} alt="" />{begun && <iframe src={`/${piece.page}`} title={piece.name} data-ready={ready || undefined} style={fit < 1 ? { width: `${100 / fit}%`, height: `${100 / fit}%`, transform: `scale(${fit})`, transformOrigin: '0 0' } : undefined} onLoad={(e) => {
        const d = e.currentTarget.contentDocument; if (d && piece.css) { const s = d.createElement('style'); s.textContent = piece.css; d.head.append(s) }
        d?.addEventListener('keydown', (k) => { if (k.key === 'Escape' && !k.defaultPrevented) close() }); setTimeout(() => setReady(true), 380)
      }} />}</div>
      <div className="caption"><p><b>{piece.name}</b> {piece.text}</p><button onClick={close}>Close</button></div>
    </dialog>
  )
}
