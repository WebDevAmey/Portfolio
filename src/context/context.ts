/** The rules of a context window. No drawing here, so they can be tested. */
export type Kind = 'rules' | 'files' | 'tools' | 'chat' | 'summary'
export const KINDS: Kind[] = ['rules', 'files', 'tools', 'chat', 'summary']
export type Amounts = Record<Kind, number>
export type Phase = 'idle' | 'reading' | 'playing' | 'pressing' | 'lifting' | 'restoring' | 'clearing'
/** Seconds each step takes. Playing takes as long as the rows take. */
export const TIME: Record<Exclude<Phase, 'idle' | 'playing'>, number> = { reading: 1, pressing: 1.8, lifting: 0.6, restoring: 1.3, clearing: 1.7 }
/** What compacting keeps, how fast tokens come in, and how full it may get before it compacts by itself. */
export const KEEP = 0.12, RATE = 24000, AUTO = 0.9
/** What can be summed up. Instructions are never touched. */
export const LOOSE: Kind[] = ['files', 'tools', 'chat', 'summary']
export type Context = {
  size: number; used: Amounts; items: Amounts; queue: { kind: Kind; tokens: number }[]
  phase: Phase; /** 0 to 1 through the phase */ t: number; /** seconds the phase takes */ long: number; /** what is being cleared */ gone: Kind | null
  from: Amounts; to: Amounts; /** what it was before the last press or clear, until something else is added */ before: { used: Amounts; items: Amounts } | null; /** it started by itself */ auto: boolean; /** a setting: you move the blocks, not it. It may change at any time. */ hand: boolean; /** the share of rows cleared so far */ share: number
}
const none = (): Amounts => ({ rules: 0, files: 0, tools: 0, chat: 0, summary: 0 })
export const total = (a: Amounts) => KINDS.reduce((n, k) => n + a[k], 0)
export const fresh = (size = 200000, used: Partial<Amounts> = {}, items: Partial<Amounts> = {}): Context => ({ size, used: { ...none(), ...used }, items: { ...none(), ...items }, queue: [], phase: 'idle', t: 0, long: 1, gone: null, from: none(), to: none(), before: null, auto: false, hand: false, share: 0 })
export const loose = (c: Context) => c.used.files + c.used.tools + c.used.chat
const waiting = (c: Context) => c.queue.reduce((n, q) => n + q.tokens, 0)
const go = (c: Context, phase: Phase, to: Amounts) => { c.phase = phase; c.t = 0; c.from = { ...c.used }; c.to = to; c.long = phase === 'idle' || phase === 'playing' ? 1 : TIME[phase] }

export function add(c: Context, kind: Kind, tokens: number) {
  c.queue.push({ kind, tokens }); c.items[kind]++; c.before = null
  if (c.phase === 'idle' && total(c.used) + waiting(c) > c.size * AUTO && loose(c) > 0) { compact(c); c.auto = true }
}
export function compact(c: Context) {
  if (c.phase !== 'idle' || loose(c) < 1) return
  c.auto = false; c.share = 0; c.before = c.queue.length ? null : { used: { ...c.used }, items: { ...c.items } }
  go(c, 'reading', { ...none(), rules: c.used.rules, summary: Math.round(LOOSE.reduce((n, k) => n + c.used[k], 0) * KEEP) })
}
/** The last row is cleared. */
export function finish(c: Context) { if (c.phase === 'playing') go(c, 'pressing', c.to) }
export function undo(c: Context) { if (c.phase !== 'idle' || !c.before) return; go(c, 'restoring', c.before.used); c.items = c.before.items; c.before = null }
/** Takes one kind out, along with anything of it still on the way in. */
export function clear(c: Context, kind: Kind) { if (c.phase !== 'idle' || kind === 'rules') return
  const used = { ...c.used }, items = { ...c.items }; for (const q of c.queue) if (q.kind === kind) used[kind] += q.tokens
  c.queue = c.queue.filter((q) => q.kind !== kind); c.before = c.queue.length ? null : { used, items }; c.gone = kind; go(c, 'clearing', { ...c.used, [kind]: 0 })
}

const ease = (t: number) => t * t * (3 - 2 * t)
export function step(c: Context, dt: number) {
  if (c.phase === 'idle') {
    const q = c.queue[0]; if (!q) return
    // Two things that wait together must both fit, so the check runs again before each one.
    if (total(c.used) + q.tokens > c.size * AUTO && loose(c) > 0) { const items = { ...c.items }; compact(c); c.auto = true; c.items = items; return }
    const n = Math.min(q.tokens, dt * Math.max(RATE, waiting(c) * 0.9), c.size - total(c.used)); c.used[q.kind] += n; q.tokens -= n; if (q.tokens < 0.5 || n <= 0) c.queue.shift(); return
  }
  // The numbers follow the rows.
  if (c.phase === 'playing') { const e = 1 - Math.exp(-dt * 6); for (const k of KINDS) c.used[k] += (c.from[k] + (c.to[k] - c.from[k]) * c.share - c.used[k]) * e; return }
  c.t = Math.min(1, c.t + dt / c.long)
  const e = c.phase === 'restoring' ? ease(c.t) : ease(Math.min(1, Math.max(0, c.phase === 'pressing' ? c.t / 0.4 : (c.t - 0.24) / 0.6)))
  if (c.phase === 'pressing' || c.phase === 'restoring' || c.phase === 'clearing') for (const k of KINDS) c.used[k] = c.from[k] + (c.to[k] - c.from[k]) * e
  if (c.t < 1) return
  if (c.phase === 'reading') go(c, 'playing', c.to)
  else if (c.phase === 'pressing') { c.used = { ...c.to }; const later = none(); for (const q of c.queue) later[q.kind]++; c.items = { ...later, rules: c.items.rules, summary: 1 }; go(c, 'lifting', c.to) }
  else { if (c.phase !== 'lifting') c.used = { ...c.to }; if (c.phase === 'clearing') c.items[c.gone!] = 0; c.phase = 'idle'; c.t = 0 }
}
