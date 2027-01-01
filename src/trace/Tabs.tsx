import type { CSSProperties, KeyboardEvent, ReactNode } from 'react'

export type View = { id: string; name: string; body: ReactNode }
/** One small window with a few views in it. The pill slides to the view you pick, and the views pass in the same direction. */
export function Tabs({ views, at, onPick, label }: { views: View[]; at: number; onPick: (i: number) => void; label: string }) {
  const keys = (e: KeyboardEvent) => { const n = views.length, to = e.key === 'ArrowRight' ? (at + 1) % n : e.key === 'ArrowLeft' ? (at + n - 1) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1; if (to < 0) return; e.preventDefault(); onPick(to); document.getElementById(`tab-${views[to].id}`)?.focus() }
  return (<>
    <div className="tabs" role="tablist" aria-label={label} onKeyDown={keys} style={{ '--n': views.length, '--at': at } as CSSProperties}><i />{views.map((v, i) => <button key={v.id} id={`tab-${v.id}`} role="tab" aria-selected={i === at} aria-controls={`view-${v.id}`} tabIndex={i === at ? 0 : -1} onClick={() => onPick(i)}>{v.name}</button>)}</div>
    <div className="views">{views.map((v, i) => <div key={v.id} id={`view-${v.id}`} role="tabpanel" aria-labelledby={`tab-${v.id}`} data-side={Math.sign(i - at)} inert={i !== at}>{v.body}</div>)}</div>
  </>)
}
