import { song } from './content'
/** Plays the whole song, sound only, from Martin Garrix's own SoundCloud. The player also tells us how loud each moment is, so the page can move with it. */
export type Song = 'idle' | 'loading' | 'playing' | 'paused' | 'failed'
type Sound = { waveform_url?: string }
type Widget = { bind(e: string, f: (x: { currentPosition: number }) => void): void; play(): void; pause(): void; getDuration(f: (ms: number) => void): void; getCurrentSound(f: (s: Sound | null) => void): void }
type Api = { Widget: (el: HTMLIFrameElement) => Widget }
declare global { interface Window { SC?: Api } }
let state: Song = 'idle', player: Widget | null = null, api: Promise<Api> | null = null, seen = 0, seenAt = 0, length = 0, loud: number[] = [], slow = 0
const hear = new Set<() => void>(), say = (s: Song) => { if (s !== state) { state = s; hear.forEach((f) => f()) } }
const load = () => (api ??= new Promise<Api>((ok, no) => { const s = document.createElement('script'); s.src = 'https://w.soundcloud.com/player/api.js'; s.onload = () => (window.SC ? ok(window.SC) : no(new Error('empty'))); s.onerror = () => { api = null; s.remove(); no(new Error('blocked')) }; document.head.append(s) }))
const now = () => (state === 'playing' ? seen + Math.min(1, (performance.now() - seenAt) / 1000) : seen)
export const player_url = `https://w.soundcloud.com/player/?${new URLSearchParams({ url: song.href, color: '#9e1234', auto_play: 'false', buying: 'false', sharing: 'false', download: 'false', show_artwork: 'false', show_playcount: 'false', show_user: 'false', show_comments: 'false', visual: 'false' })}`
export const music = {
  get state() { return state },
  get time() { return now() },
  get length() { return length },
  /** How loud this moment is, 0 to 1. */
  get loud() { return this.heard(0) },
  /** How loud it was `ago` seconds back. */
  heard(ago: number) { if (!loud.length || !length) return 0.7; const x = (Math.max(0, now() - ago) / length) * loud.length, i = Math.max(0, Math.min(loud.length - 2, Math.floor(x))); return loud[i] + (loud[i + 1] - loud[i]) * (x - i) },
  /** How far through the current beat we are, 0 to 1, and which beat it is. */
  beat() { const b = (now() * song.bpm) / 60; return { at: b % 1, n: Math.floor(b) } },
  on(f: () => void) { hear.add(f); return () => { hear.delete(f) } },
  toggle() { if (state === 'playing') player?.pause(); else if (state === 'paused') player?.play(); else if (state !== 'loading') { if (player) { say('loading'); player.play() } else say('loading') } },
  /** Connects to the small SoundCloud player once it is on the page, then starts it. */
  async open(frame: HTMLIFrameElement) {
    try {
      const w = (await load()).Widget(frame); if (!frame.isConnected) return
      w.bind('ready', () => { player = w; w.getDuration((ms) => { length = ms / 1000 }); w.getCurrentSound((s) => { if (s?.waveform_url) void fetch(s.waveform_url).then((r) => r.json()).then((j: { samples: number[] }) => { const top = Math.max(...j.samples); loud = j.samples.map((x) => Math.max(0, Math.min(1, (x / top - 0.35) / 0.6))) }).catch(() => {}) }); w.play() })
      const mark = (x: { currentPosition: number }) => { seen = x.currentPosition / 1000; seenAt = performance.now() }
      w.bind('play', (x) => { mark(x); clearTimeout(slow); say('playing') }); w.bind('playProgress', mark); w.bind('seek', mark); w.bind('pause', (x) => { mark(x); say('paused') }); w.bind('finish', () => { seen = 0; say('idle') }); w.bind('error', () => say('failed'))
      // Some phones refuse to start sound until you press the player itself.
      slow = window.setTimeout(() => { if (state === 'loading') say(player ? 'paused' : 'failed') }, 12000)
    } catch { say('failed') }
  },
}
