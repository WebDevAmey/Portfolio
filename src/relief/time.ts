/** The marks round the timer, in seconds. Close together for short times, so ten seconds and an hour fit on one turn. */
export const MARKS = [0, 10, 30, 60, 120, 180, 300, 600, 900, 1200, 1800, 3600]
export const LAST = MARKS.length - 1
/** Seconds for a place on the dial, where 1 is the first mark. */
export function secondsAt(mark: number) { const m = Math.min(LAST, Math.max(0, mark)), i = Math.min(LAST - 1, Math.floor(m)); return MARKS[i] + (MARKS[i + 1] - MARKS[i]) * (m - i) }
export function markAt(s: number) { if (s <= 0) return 0; if (s >= MARKS[LAST]) return LAST; const i = MARKS.findIndex((m) => m > s) - 1; return i + (s - MARKS[i]) / (MARKS[i + 1] - MARKS[i]) }
export function clock(s: number) { const n = Math.max(0, Math.ceil(s - 1e-6)), h = Math.floor(n / 3600), m = Math.floor(n / 60) % 60, t = String(n % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${t}` : `${m}:${t}` }
export function spoken(s: number) { const n = Math.round(s); if (!n) return 'Off'; if (n < 60) return `${n} seconds`; const m = Math.round(n / 60); return m === 60 ? '1 hour' : `${m} minute${m === 1 ? '' : 's'}` }
