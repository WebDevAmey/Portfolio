/** The sound of the plate, worked out as numbers, so what you hear, what you save and what is tested are the same thing. */
export type Kind = 'glass' | 'brass' | 'wood'
export type Tone = { kind: Kind; hz: number; mix: number; hits: number[] }
const RING: Record<Kind, { parts: [ratio: number, level: number, seconds: number][]; knock: number; long: number }> = {
  glass: { parts: [[1, 1, 0.85], [2.32, 0.34, 0.5], [4.25, 0.13, 0.26], [6.63, 0.05, 0.12]], knock: 0.02, long: 2.6 },
  brass: { parts: [[1, 0.9, 1.15], [2, 0.42, 0.9], [2.76, 0.3, 0.7], [5.4, 0.12, 0.34], [8.93, 0.05, 0.14]], knock: 0.03, long: 3.4 },
  wood: { parts: [[1, 1, 0.17], [3.93, 0.3, 0.07], [9.2, 0.1, 0.025]], knock: 0.16, long: 0.9 },
}
export function synth(t: Tone, rate = 44100): Float32Array {
  const k = RING[t.kind], last = (t.hits.at(-1) ?? 0) / 1000, out = new Float32Array(Math.ceil((last + k.long) * rate)), split = 0.0011 + 0.0012 * Math.abs(Math.sin(2 * t.mix)); let seed = 3
  t.hits.forEach((ms, h) => {
    const from = Math.floor((ms / 1000) * rate), loud = 0.92 ** h
    k.parts.forEach(([ratio, level, sec], i) => {
      const hz = t.hz * ratio; if (hz > rate * 0.45) return
      const g = loud * level * (1 + 0.45 * Math.cos(2 * t.mix + i * 2.1)), a = (2 * Math.PI * hz * (1 - split)) / rate, b = (2 * Math.PI * hz * (1 + split)) / rate, n = Math.min(out.length - from, Math.ceil(sec * 7 * rate))
      for (let j = 0; j < n; j++) out[from + j] += g * Math.exp(-j / (sec * rate)) * Math.min(1, j / (rate * 0.002)) * 0.5 * (Math.sin(a * j) + Math.sin(b * j))
    })
    for (let j = 0, n = Math.min(out.length - from, rate * 0.012); j < n; j++) { seed = (seed * 1664525 + 1013904223) >>> 0; out[from + j] += k.knock * loud * (seed / 2147483648 - 1) * (1 - j / (rate * 0.012)) ** 2 }
  })
  const fade = Math.floor(rate * 0.08); let top = 0; for (let j = 0; j < fade; j++) out[out.length - 1 - j] *= j / fade
  for (const v of out) top = Math.max(top, Math.abs(v)); if (top) for (let j = 0; j < out.length; j++) out[j] *= 0.72 / top
  return out
}
/** 16 bit mono WAV. */
export function wav(s: Float32Array, rate = 44100) {
  const b = new ArrayBuffer(44 + s.length * 2), v = new DataView(b), w = (o: number, t: string) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)) }
  w(0, 'RIFF'); v.setUint32(4, 36 + s.length * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, s.length * 2, true)
  for (let i = 0; i < s.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s[i])) * 32767, true)
  return b
}

/** Plays it. It stays silent until the first touch, because browsers insist on that. */
export function speaker() {
  let ctx: AudioContext | null = null, out: GainNode, hum: { o: OscillatorNode[]; g: GainNode } | null = null; const kept = new Map<string, AudioBuffer>(), playing = new Set<GainNode>()
  const make = () => { if (ctx) return ctx; ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = 0.55; const c = ctx.createDynamicsCompressor(); c.threshold.value = -14; out.connect(c).connect(ctx.destination); return ctx }
  const on = () => { const ctx = make(); if (ctx.state === 'suspended') void ctx.resume(); return ctx }
  const cut = (c: AudioContext, kind: Kind, hz: number, mix: number) => { const key = `${kind}${hz.toFixed(1)}${mix.toFixed(1)}`; let b = kept.get(key); if (!b) { const s = synth({ kind, hz, mix, hits: [0] }, c.sampleRate); b = c.createBuffer(1, s.length, c.sampleRate); b.getChannelData(0).set(s); if (kept.size > 60) kept.clear(); kept.set(key, b) } return b }
  return {
    /** Starting the sound of a page takes a tenth of a second, so it is done before anything moves, not under the first tap. */
    warm(kind: Kind, hz: number, mix: number) { make(); cut(ctx!, kind, hz, mix) },
    strike(kind: Kind, hz: number, mix: number, level = 1) {
      const c = on(), b = cut(c, kind, hz, mix), s = c.createBufferSource(), g = c.createGain(); g.gain.value = level; s.buffer = b; s.connect(g).connect(out); s.start(); playing.add(g); s.onended = () => playing.delete(g)
      if (playing.size > 6) { const old = playing.values().next().value!; old.gain.setTargetAtTime(0, c.currentTime, 0.04); playing.delete(old) }
    },
    /** The held note of a finger drawn over the plate. Level 0 lets it die away. */
    hold(hz: number, level: number) {
      if (!level && !hum) return; const c = on()
      if (!hum) { const g = c.createGain(); g.gain.value = 0; hum = { g, o: [1, 1.003, 2.32].map((r, i) => { const o = c.createOscillator(), q = c.createGain(); q.gain.value = [0.5, 0.5, 0.1][i]; o.frequency.value = hz * r; o.connect(q).connect(g); o.start(); return o }) }; g.connect(out) }
      hum.o.forEach((o, i) => o.frequency.setTargetAtTime(hz * [1, 1.003, 2.32][i], c.currentTime, 0.02)); hum.g.gain.setTargetAtTime(level * 0.16, c.currentTime, level ? 0.05 : 0.22)
    },
    close() { void ctx?.close(); ctx = null },
  }
}
