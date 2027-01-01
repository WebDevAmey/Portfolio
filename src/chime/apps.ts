import type { Kind } from './sound'
/** What an alert sounds like. `note` counts along the ruler, `mix` is the figure, `hits` is the rhythm in ms. */
export type Ring = { kind: Kind; note: number; mix: number; hits: number[] }
export type Item = { id: string; name: string; color: string; title: string; text: string; secs?: number }
export type Tab = 'apps' | 'timers'
export const APPS: Item[] = [
  { id: 'messages', name: 'Messages', color: '#1f8a4c', title: 'Maya', text: 'Running five minutes late, order me a flat white?' },
  { id: 'mail', name: 'Mail', color: '#1d5fd1', title: 'Contract signed', text: 'Everyone has signed. Your copy is attached.' },
  { id: 'calendar', name: 'Calendar', color: '#b3261e', title: 'Design review', text: 'Starts in 10 minutes, Room 4.' },
  { id: 'phone', name: 'Missed calls', color: '#0f7a6c', title: 'Missed call', text: 'Dad, just now.' },
  { id: 'team', name: 'Team chat', color: '#6b2a72', title: 'Jonas in #launch', text: 'The build is green. Ready when you are.' },
  { id: 'bank', name: 'Bank', color: '#1b2f5b', title: 'Card payment', text: '€12.40 at Corner Bakery.' },
  { id: 'parcel', name: 'Deliveries', color: '#9a5b12', title: 'Out for delivery', text: 'Your parcel arrives between 2 and 4.' },
  { id: 'door', name: 'Doorbell', color: '#3d4350', title: 'Front door', text: 'Someone is at the door.' },
  { id: 'battery', name: 'Battery', color: '#4d6b12', title: 'Battery low', text: '10% left. Time to plug in.' },
]
export const TIMERS: Item[] = [
  { id: 'tea', name: 'Tea', color: '#5c6e1c', title: 'Tea is ready', text: 'Three minutes are up.', secs: 180 },
  { id: 'focus', name: 'Focus', color: '#7a1f3d', title: 'Take a break', text: 'That was 25 minutes of focus.', secs: 1500 },
  { id: 'laundry', name: 'Laundry', color: '#1d5f8f', title: 'Laundry is done', text: 'Time to hang it up.', secs: 2700 },
  { id: 'eggs', name: 'Eggs', color: '#a8690a', title: 'Eggs are done', text: 'Seven minutes, soft in the middle.', secs: 420 },
  { id: 'standup', name: 'Stand-up', color: '#4a3a8c', title: 'Stand-up is over', text: '15 minutes are up.', secs: 900 },
  { id: 'stretch', name: 'Stretch', color: '#0f7a6c', title: 'Good stretch', text: 'Thirty seconds are up.', secs: 30 },
]
export const ALL = [...APPS, ...TIMERS], find = (id: string) => ALL.find((i) => i.id === id)!
const q = Math.PI / 4
export const RINGS: Record<string, Ring> = {
  messages: { kind: 'glass', note: 5, mix: -q, hits: [0, 170] }, mail: { kind: 'glass', note: 1, mix: -q, hits: [0] }, calendar: { kind: 'brass', note: 6, mix: q, hits: [0, 260, 520] },
  phone: { kind: 'brass', note: 9, mix: -q, hits: [0, 120, 480, 600] }, team: { kind: 'wood', note: 7, mix: -q, hits: [0, 140, 280] }, bank: { kind: 'glass', note: 10, mix: q, hits: [0] },
  parcel: { kind: 'wood', note: 4, mix: q, hits: [0, 220] }, door: { kind: 'brass', note: 2, mix: q, hits: [0, 420] }, battery: { kind: 'wood', note: 0, mix: -q, hits: [0, 300] },
  tea: { kind: 'glass', note: 8, mix: q, hits: [0, 200, 400] }, focus: { kind: 'brass', note: 3, mix: -q, hits: [0] }, laundry: { kind: 'glass', note: 6, mix: q, hits: [0, 300, 450, 600] },
  eggs: { kind: 'wood', note: 11, mix: -q, hits: [0, 130, 260, 390] }, standup: { kind: 'brass', note: 5, mix: -q, hits: [0, 240] }, stretch: { kind: 'glass', note: 12, mix: -q, hits: [0, 160] },
}
export type Rings = Record<string, Ring>
/** Hands the tone of one alert to another. Nothing changes when it already has that tone. */
export const give = (r: Rings, from: string, to: string): Rings => (from === to || same(r[from], r[to]) ? r : { ...r, [to]: { ...r[from], hits: [...r[from].hits] } })
export const same = (a: Ring, b: Ring) => a.kind === b.kind && a.note === b.note && Math.abs(a.mix - b.mix) < 0.01 && a.hits.join() === b.hits.join()

/** A countdown. While it runs only its end is kept, so it stays right when the tab sleeps. */
export type Timer = { left: number; end: number | null }
export const fresh = (secs: number): Timer => ({ left: secs * 1000, end: null })
export const left = (t: Timer, now: number) => (t.end === null ? t.left : Math.max(0, t.end - now))
export const press = (t: Timer, secs: number, now: number): Timer => { const l = left(t, now); return t.end !== null && l > 0 ? { left: l, end: null } : { left: l || secs * 1000, end: now + (l || secs * 1000) } }
export const clock = (ms: number) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }
