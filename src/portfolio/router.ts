import { flushSync } from 'react-dom'
import { useSyncExternalStore } from 'react'
/** Real addresses such as /work on the live site. Inside Quest the page is one file, so the address sits after a # instead. */
const hashed = location.pathname.endsWith('portfolio.html'), hear = new Set<() => void>(), calm = matchMedia('(prefers-reduced-motion: reduce)')
// Links from when everything was one page, such as /#hoveraui, still land in the right place.
const old = !hashed && location.pathname === '/' ? location.hash.slice(1) : ''
if (old) history.replaceState({}, '', { end: '/about#end', work: '/work', playground: '/ui' }[old] ?? `/work#${old}`)
const read = () => { const p = hashed ? location.hash.slice(1).split('~')[0] : location.pathname; return p.replace(/\/+$/, '') || '/' }
let path = read(), queued = 0
export const part = () => (hashed ? location.hash.split('~')[1] : location.hash.slice(1)) ?? ''
export const href = (to: string) => { const [p, id] = to.split('#'); return hashed ? `#${p}${id ? `~${id}` : ''}` : to }
export const useRoute = () => useSyncExternalStore((f) => { hear.add(f); return () => { hear.delete(f) } }, () => path)
/** Swaps the page. `y` is where to scroll, or nothing to go to the part named in the address. */
function show(y: number | null, focus: boolean) {
  const set = () => {
    path = read(); flushSync(() => hear.forEach((f) => f())); const el = y === null ? document.getElementById(part()) : null
    if (el) el.scrollIntoView({ block: 'center', behavior: 'instant' }); else scrollTo({ top: y ?? 0, behavior: 'instant' }); dispatchEvent(new Event('page'))
    if (focus) document.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true })
  }
  if (!document.startViewTransition || calm.matches || document.hidden) return set()
  const root = document.documentElement, me = ++queued; root.dataset.seen = ''; root.dataset.turning = ''; const t = document.startViewTransition(set); t.ready.catch(() => {}); void t.finished.finally(() => { if (me === queued) delete root.dataset.turning })
}
export function go(to: string) { if (href(to) === (hashed ? location.hash : location.pathname + location.hash)) { scrollTo({ top: 0 }); return } history.replaceState({ y: scrollY }, ''); history.pushState({}, '', href(to)); show(to.includes('#') ? null : 0, true) }
history.scrollRestoration = 'manual'
addEventListener('popstate', (e) => { if (read() !== path) show(typeof e.state?.y === 'number' ? e.state.y : null, false) })
/** For links inside the site. Opening in a new tab still works. */
export const link = (to: string, before?: (el: HTMLElement) => void) => ({ href: href(to), onClick: (e: React.MouseEvent) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return; e.preventDefault(); before?.(e.currentTarget as HTMLElement); go(to) } })
