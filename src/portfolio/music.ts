import { song } from './content'
/** One audio element for the page, with an analyser so the thread and the strings can follow it. */
let el: HTMLAudioElement | null = null, ctx: AudioContext | null = null, an: AnalyserNode | null = null
const wave = new Uint8Array(512), bands = new Uint8Array(256), hear = new Set<() => void>()
export type Song = 'idle' | 'loading' | 'playing' | 'failed'
let state: Song = 'idle'
const say = (s: Song) => { if (s !== state) { state = s; hear.forEach((f) => f()) } }
export const music = {
  get state() { return state },
  get at() { return el && el.duration ? el.currentTime / el.duration : 0 },
  on(f: () => void) { hear.add(f); return () => { hear.delete(f) } },
  async toggle() {
    if (state === 'playing' || state === 'loading') { el?.pause(); say('idle'); return }
    say('loading')
    try {
      if (!el) {
        el = new Audio(); el.crossOrigin = 'anonymous'; el.src = song.clip; el.volume = 0.7
        el.onended = () => { el!.currentTime = 0; say('idle') }; el.onpause = () => { if (state === 'playing') say('idle') }; el.onerror = () => say('failed')
        ctx = new AudioContext(); an = ctx.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = 0.6; ctx.createMediaElementSource(el).connect(an).connect(ctx.destination)
      } else if (el.error) el.load()
      await ctx!.resume(); await el.play(); say('playing')
    } catch (e) { if ((e as Error).name !== 'AbortError') say('failed') }
  },
  /** The sound right now, as a waveform. */
  wave() { an?.getByteTimeDomainData(wave); return wave },
  /** `n` loudness values from low to high, 0 to 1. Each covers a wider slice of pitch than the last, as hearing does. */
  bands(n: number, out: Float32Array) {
    if (!an || state !== 'playing') { out.fill(0); return out } an.getByteFrequencyData(bands)
    for (let i = 0; i < n; i++) { const a = Math.floor(2 * 70 ** (i / n)), b = Math.max(a + 1, Math.floor(2 * 70 ** ((i + 1) / n))); let m = 0; for (let k = a; k < b; k++) m = Math.max(m, bands[k]); out[i] = (Math.max(0, m / 255 - 0.35) / 0.65) ** 2.2 } return out
  },
}
