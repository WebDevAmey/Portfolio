/** Small ceramic taps and three short loops, all made here. The volume slider rules both. */
type Tune = { name: string; bpm: number; chords: number[][]; bass: number[]; lead: (number | null)[]; swing: number; bright: number }
const _ = null
export const TUNES: Tune[] = [
  { name: 'Low tide', bpm: 84, swing: 0.16, bright: 1.2, bass: [38, 43, 36, 41], chords: [[57, 60, 65, 69], [57, 59, 65, 71], [55, 59, 64, 67], [57, 60, 64, 72]],
    lead: [_, _, 81, _, 79, _, 76, _, _, 74, _, 76, _, _, _, _, _, _, 79, _, 77, _, 74, _, _, 71, _, 74, _, _, _, _, _, _, 76, _, 79, _, 83, _, _, 81, _, 79, _, _, 76, _, _, _, 77, _, 76, _, 72, _, 74, _, _, _, _, _, _, _] },
  { name: 'Pocket sun', bpm: 106, swing: 0, bright: 2.2, bass: [41, 45, 46, 48], chords: [[60, 65, 69, 72], [60, 64, 69, 76], [58, 62, 65, 74], [58, 64, 67, 72]],
    lead: [84, _, _, 81, _, _, 77, _, 79, _, 81, _, _, _, _, _, 84, _, _, 81, _, _, 76, _, 79, _, 76, _, _, _, _, _, 82, _, _, 79, _, _, 77, _, 74, _, 77, _, _, _, _, _, 79, _, 82, _, 84, _, 86, _, 84, _, _, _, 79, _, _, _] },
  { name: 'Night bus', bpm: 92, swing: 0.1, bright: 1.6, bass: [33, 33, 29, 31], chords: [[57, 60, 64, 71], [55, 60, 64, 69], [57, 60, 64, 65], [55, 59, 62, 69]],
    lead: [76, _, _, _, _, _, 74, 71, _, _, 72, _, _, _, _, _, _, _, 69, _, 71, _, 72, _, 76, _, _, _, 74, _, _, _, 72, _, _, _, _, _, 69, 67, _, _, 65, _, _, _, _, _, _, _, 67, _, 69, _, 71, _, 74, _, 71, _, 67, _, _, _] },
]
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12)
export class Sound {
  private ctx?: AudioContext; private out!: GainNode; private song!: GainNode; private ear!: AnalyserNode; private hiss!: AudioBuffer
  private bins = new Uint8Array(128); private timer = 0; private step = 0; private next = 0; private from = 0
  playing = false; tune = 0; private vol = 0.6
  /** Browsers allow sound only after a touch or a key, so this waits for the first one. */
  wake() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return this.ctx }
    if (typeof AudioContext === 'undefined') return
    const c = (this.ctx = new AudioContext()), press = c.createDynamicsCompressor()
    this.out = c.createGain(); this.out.gain.value = this.vol ** 2; this.song = c.createGain(); this.ear = c.createAnalyser(); this.ear.fftSize = 256; this.ear.smoothingTimeConstant = 0.72
    this.song.connect(this.ear); this.song.connect(press); press.connect(this.out); this.out.connect(c.destination)
    this.hiss = c.createBuffer(1, c.sampleRate * 0.2, c.sampleRate); const d = this.hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    return c
  }
  volume(v: number) { this.vol = v; if (this.ctx) this.out.gain.setTargetAtTime(v ** 2, this.ctx.currentTime, 0.02) }
  private note(n: number, t: number, len: number, gain: number, to: AudioNode, bright = 1.4, ratio = 2) {
    const c = this.ctx!, a = c.createOscillator(), m = c.createOscillator(), mg = c.createGain(), g = c.createGain(), f = hz(n)
    a.frequency.value = f; m.frequency.value = f * ratio; mg.gain.setValueAtTime(f * bright, t); mg.gain.exponentialRampToValueAtTime(f * 0.05, t + len * 0.5); m.connect(mg); mg.connect(a.frequency)
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0004, t + len); a.connect(g); g.connect(to); a.start(t); m.start(t); a.stop(t + len); m.stop(t + len)
  }
  private noise(t: number, len: number, freq: number, gain: number, to: AudioNode, type: BiquadFilterType = 'bandpass') {
    const c = this.ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.hiss; f.type = type; f.frequency.value = freq; f.Q.value = 1.2
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0004, t + len); s.connect(f); f.connect(g); g.connect(to); s.start(t, 0, len)
  }
  tap(n = 72, gain = 0.16) { const c = this.wake(); if (!c) return; const t = c.currentTime + 0.002; this.note(n, t, 0.09, gain, this.out, 0.5, 2.76); this.noise(t, 0.018, 2600, gain * 0.9, this.out) }
  pop() { const c = this.wake(); if (!c) return; const t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(980, t + 0.07); g.gain.setValueAtTime(0.26, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.11); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + 0.12) }
  /** Only for sounds nobody touched for: stays silent when the page has not been used yet. */
  chime(notes: number[], gap = 0.11, gain = 0.2) { if (this.ctx?.state !== 'running') return; notes.forEach((n, i) => this.note(n, this.ctx!.currentTime + 0.01 + i * gap, 0.9, gain, this.out, 0.9, 3.01)) }
  play(on: boolean) {
    const c = this.wake(); if (!c) return
    this.playing = on; clearInterval(this.timer); this.song.gain.cancelScheduledValues(c.currentTime); this.song.gain.setTargetAtTime(on ? 1 : 0, c.currentTime, on ? 0.01 : 0.05)
    if (on) { this.next = c.currentTime + 0.06; this.from = this.next - this.step * this.beat; this.timer = window.setInterval(() => this.fill(), 40); this.fill() }
  }
  skip(by: number) { this.tune = (this.tune + by + TUNES.length) % TUNES.length; this.step = 0; if (this.playing) { this.play(false); window.setTimeout(() => this.play(true), 130) } }
  private get beat() { return 15 / TUNES[this.tune].bpm }
  private fill() {
    const c = this.ctx!, T = TUNES[this.tune], b = this.beat
    // A sleeping tab stops the clock of this loop, so pick up from now instead of playing everything missed at once.
    if (this.next < c.currentTime - 0.2) { this.next = c.currentTime + 0.05; this.from = this.next - this.step * b }
    while (this.next < c.currentTime + 0.16) {
      const s = this.step, i = s % 16, bar = s >> 4, t = this.next + (s % 2 ? T.swing * b : 0), q = this.song
      if (i === 0 || i === 10) { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(128, t); o.frequency.exponentialRampToValueAtTime(44, t + 0.09); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22); o.connect(g); g.connect(q); o.start(t); o.stop(t + 0.24) }
      if (i === 4 || i === 12) this.noise(t, 0.12, 1900, 0.2, q); if (i % 2 === 0) this.noise(t, 0.035, 8000, i % 4 ? 0.09 : 0.05, q, 'highpass')
      if (i === 0 || i === 6 || i === 10) this.note(T.bass[bar], t, b * 3.6, 0.3, q, 0.8, 1); if (i === 0 || i === 7) T.chords[bar].forEach((n, k) => this.note(n, t + k * 0.012, b * 9, 0.065, q, T.bright * 0.6))
      const n = T.lead[s]; if (n !== null) this.note(n, t, b * 5, 0.13, q, T.bright)
      this.step = (s + 1) % 64; this.next += b
    }
  }
  /** How far round the loop we are, 0 to 1. */
  get at() { const L = this.beat * 64; if (!this.ctx || !this.playing) return this.step / 64; return ((((this.ctx.currentTime - this.from) % L) + L) % L) / L }
  /** Eight loudness bands, low to high. */
  bands(into: Float32Array) {
    if (!this.ctx || !this.playing) return into.fill(0); this.ear.getByteFrequencyData(this.bins)
    const edge = [0, 1, 2, 3, 5, 8, 13, 24, 60]; for (let i = 0; i < 8; i++) { let m = 0; for (let j = edge[i]; j < edge[i + 1]; j++) m = Math.max(m, this.bins[j]); into[i] = Math.max(0, m / 255 - 0.3) * 1.45 } return into
  }
  free() { clearInterval(this.timer); void this.ctx?.close(); this.ctx = undefined }
}
