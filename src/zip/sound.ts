/** Every sound is made here from noise and a few tones. Silent until the first press, because browsers insist on that.
    Starting the engine takes about 0.2 s, so it is built ahead of time while nothing moves, and the first press only switches it on. */
export function speaker() {
  let c: AudioContext | null = null, live = false, out: GainNode, hiss: AudioBuffer
  const make = () => { if (!c) { c = new AudioContext(); out = c.createGain(); out.gain.value = 0.5; out.connect(c.destination); hiss = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = hiss.getChannelData(0); let s = 7; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 1073741824) - 1 } } }
  const noise = (level: number, long: number, hz: number, q: number, type: BiquadFilterType = 'bandpass', slide = 1, rise = 0.002) => { if (!c || !live) return; const t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = hiss; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(hz, t); f.frequency.exponentialRampToValueAtTime(hz * slide, t + long); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(level, t + rise); g.gain.exponentialRampToValueAtTime(0.0001, t + long); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.6, long + 0.02) }
  const tone = (level: number, long: number, hz: number, to: number) => { if (!c || !live) return; const t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(to, t + long); g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(0.0001, t + long); o.connect(g).connect(out); o.start(t); o.stop(t + long) }
  return {
    ready: make,
    wake: () => { make(); live = true; if (c!.state === 'suspended') void c!.resume() },
    /** One tooth. Faster pulls sound higher. */
    tooth: (speed: number) => noise(0.10 + 0.12 * speed, 0.022, 2300 + 2600 * speed, 3.2),
    /** Something sticks. */
    touch: () => { tone(0.10, 0.07, 240, 420); noise(0.035, 0.05, 1400, 1.5) },
    /** A strand tears. */
    snap: () => { tone(0.16, 0.09, 720, 170); noise(0.12, 0.03, 2600, 1.4) },
    /** Swallows a file. Each one sounds a little higher. */
    gulp: (n: number) => { tone(0.34, 0.13, 150 + n * 22, 330 + n * 46); noise(0.05, 0.06, 700, 0.8, 'lowpass') },
    pop: (n: number) => { tone(0.24, 0.09, 420 + n * 40, 190); noise(0.05, 0.03, 1800, 1) },
    /** Something inside pushes against the skin. */
    push: (k: number) => { tone(0.2 * k, 0.2, 92, 168); noise(0.07 * k, 0.16, 420, 0.9, 'lowpass', 1.8, 0.03) },
    lock: () => { noise(0.3, 0.03, 4200, 2); tone(0.24, 0.12, 190, 80) },
    air: () => noise(0.13, 0.3, 1700, 0.7, 'bandpass', 2.2, 0.03),
    close: () => { void c?.close(); c = null; live = false },
  }
}
