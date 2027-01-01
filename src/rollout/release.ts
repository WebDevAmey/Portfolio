/** The rules of a release. No drawing here, so they can be tested. */
export const STAGES = [5, 25, 50, 100], CHECKS = ['Build', 'Tests', 'Security'], LIMIT = 1
/** Seconds one check takes, and seconds spent watching errors after each stage. */
export const CHECK = 1.25, WATCH = 2.4
export type Phase = 'ready' | 'scanning' | 'moving' | 'checking' | 'paused' | 'live' | 'back' | 'reverted'
export type Release = {
  phase: Phase; /** percent of visitors on the new version */ share: number; goal: number
  /** checks passed, 0 to 3, with the running one as a fraction */ scan: number
  watched: number; /** percent that has been watched and found healthy */ safe: number
  /** error rate, percent */ errors: number; /** the new version has a bug */ bug: boolean; /** the share was set by hand, so it stops there */ hand: boolean
}
export const fresh = (): Release => ({ phase: 'ready', share: 0, goal: 0, scan: 0, watched: 0, safe: 0, errors: 0.16, bug: false, hand: false })
const next = (share: number) => STAGES.find((s) => s > share + 0.01) ?? 100
const passed = (r: Release) => r.scan >= CHECKS.length
/** Moves on, or runs the checks first if they have not passed yet. */
const send = (r: Release) => { r.phase = passed(r) ? (r.hand && r.goal < 100 ? 'paused' : 'moving') : 'scanning'; r.watched = 0 }

export const start = (r: Release) => { r.hand = false; r.goal = next(r.share); send(r) }
export const pause = (r: Release) => { r.phase = r.share === 0 ? 'ready' : 'paused'; r.goal = r.share; r.hand = true }
export const back = (r: Release) => { r.phase = 'back'; r.goal = 0; r.hand = false }
/** Set by hand. It waits there until someone resumes. */
export const place = (r: Release, share: number) => { r.goal = Math.min(100, Math.max(0, share)); r.hand = true; if (r.goal === 0) r.phase = 'ready'; else send(r) }

/** `noise` is -1 to 1. */
export function step(r: Release, dt: number, noise = 0) {
  const ill = r.bug && r.share > 0.5 && r.phase !== 'back', to = ill ? 3.6 : 0.17 + noise * 0.09
  r.errors += (to - r.errors) * (1 - Math.exp(-dt * (ill ? 0.2 : r.phase === 'back' ? 0.45 : 1.6)))
  if (ill && r.errors > LIMIT) back(r)
  if (r.phase === 'scanning') { r.scan = Math.min(CHECKS.length, r.scan + dt / CHECK); if (passed(r)) send(r); return }
  const gap = r.goal - r.share, fast = r.hand && r.phase !== 'back' ? 4.5 : 2.6
  r.share = Math.abs(gap) < 0.15 ? r.goal : r.share + gap * (1 - Math.exp(-dt * fast)); r.safe = Math.min(r.safe, r.share)
  if (r.share !== r.goal) return
  if (r.phase === 'moving') { r.phase = 'checking'; r.watched = 0 }
  else if (r.phase === 'checking' && (r.watched += dt) >= WATCH && !ill) { r.safe = r.share; if (r.share === 100) r.phase = 'live'; else start(r) }
  else if (r.phase === 'back') { r.phase = 'reverted'; r.bug = false; r.scan = 0 }
}
