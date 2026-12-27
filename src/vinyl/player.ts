/** A record player for the ears: sound follows the position and speed it is given, backwards too. */
const WORKLET = `class V extends AudioWorkletProcessor{
constructor(){super();this.b=null;this.p=0;this.r=0;this.tr=0;this.g=0;this.tg=0;this.c=0;this.port.onmessage=({data:d})=>{if(d.b){this.b=d.b;return}
const L=this.b?this.b.length/sampleRate:1;let e=d.p-this.p;e-=Math.round(e/L)*L;if(Math.abs(e)>.15){this.p=d.p;e=0}this.tr=d.r+e*3;this.tg=d.g}}
process(_,[o]){const a=o[0],b=this.b;if(!b)return true;const n=b.length;for(let i=0;i<a.length;i++){
this.r+=(this.tr-this.r)*.003;this.g+=(this.tg-this.g)*.0012;this.p+=this.r/sampleRate;let f=(this.p*sampleRate)%n;if(f<0)f+=n;const k=f|0,s=b[k]+(b[(k+1)%n]-b[k])*(f-k),v=Math.min(1,Math.abs(this.r)*4);
if(Math.random()<.00012*v)this.c=(Math.random()-.5)*.22;this.c*=.8;a[i]=(s+this.c+(Math.random()-.5)*.004)*v*this.g}
for(let j=1;j<o.length;j++)o[j].set(a);return true}}
registerProcessor('vinyl',V)`

const BEAT = 60 / 72, BARS = 16, hz = (m: number) => 440 * 2 ** ((m - 69) / 12)
/** The record that comes with it: slow electric piano, upright bass and brushes. Written here, so there is nothing to license. */
export const TRACK = BARS * 4 * BEAT
let pressed: Promise<Float32Array<ArrayBuffer>> | null = null
/** Records the built-in track ahead of time, off the main thread. */
export const prepare = () => (pressed ??= press(44100))
async function press(rate: number) {
  const c = new OfflineAudioContext(1, Math.round(TRACK * rate), rate), out = c.createBiquadFilter(), room = c.createConvolver(), wet = c.createGain()
  out.type = 'lowpass'; out.frequency.value = 3600; out.connect(c.destination)
  const ir = c.createBuffer(1, rate * 1.4, rate), d = ir.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3
  room.buffer = ir; wet.gain.value = 0.16; room.connect(wet).connect(out)
  const note = (m: number, t: number, len: number, vol: number, harm = 0.25) => {
    for (const [k, a, l] of [[1, 1, len], [2, harm, len * 0.6], [4, harm * 0.3, len * 0.2]]) {
      const o = c.createOscillator(), g = c.createGain(); o.frequency.value = hz(m) * k; o.detune.value = Math.sin(t * 2) * 5
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * a, t + 0.012); g.gain.exponentialRampToValueAtTime(vol * a * 0.06, t + l * 0.85); g.gain.linearRampToValueAtTime(0, t + l)
      o.connect(g); g.connect(out); g.connect(room); o.start(t); o.stop(t + l)
    }
  }
  const nb = c.createBuffer(1, rate, rate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1
  const brush = (t: number, vol: number, len: number, f: number) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = nb; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 0.8; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(b).connect(g).connect(out); s.start(t); s.stop(t + len) }
  const chords = [[53, 57, 60, 64, 67], [52, 55, 59, 62, 66], [50, 53, 57, 60, 64], [48, 55, 59, 62, 64]], tune = [[0.5, 76], [2, 72], [2.5, 74], [4.5, 71], [6, 67], [8.5, 69], [10, 72], [11.5, 76], [12.5, 74], [14, 71]]
  for (let bar = 0; bar < BARS; bar++) {
    const t = bar * 4 * BEAT, ch = chords[bar % 4]
    ch.forEach((m, i) => { note(m, t + i * 0.022, 3.3, 0.07, 0.32); if (i > 1) note(m, t + 2.5 * BEAT + i * 0.012, 1.4, 0.04, 0.32) })
    note(ch[0] - 12, t, 1.7, 0.11, 0.4); note(ch[0] - 5, t + 2.66 * BEAT, 0.9, 0.075, 0.4)
    for (let b = 0; b < 4; b++) { if (b % 2) brush(t + b * BEAT, 0.2, 0.16, 2100); brush(t + b * BEAT, 0.06, 0.06, 5200); brush(t + (b + 0.64) * BEAT, 0.045, 0.05, 5200) }
  }
  for (let p = 0; p < 4; p++) for (const [b, m] of tune) if (p !== 2 || m < 74) note(m, (p * 16 + b) * BEAT, 1.9, 0.115, 0.35)
  const a = (await c.startRendering()).getChannelData(0), top = a.reduce((m, x) => Math.max(m, Math.abs(x)), 0)
  for (let i = 0; i < a.length; i++) a[i] *= 0.5 / top // an even level to play at
  return a
}

export type Player = { length: number; feed: (pos: number, rate: number, gain: number) => void; thump: () => void; close: () => void }
/** Call from a press: browsers keep sound off until then. */
export async function createPlayer(src?: string): Promise<Player> {
  const c = new AudioContext({ sampleRate: 44100 }), url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }))
  void c.resume()
  await c.audioWorklet.addModule(url); URL.revokeObjectURL(url)
  const data = src ? (await c.decodeAudioData(await (await fetch(src)).arrayBuffer())).getChannelData(0) : await prepare()
  const n = new AudioWorkletNode(c, 'vinyl', { outputChannelCount: [2] }), vol = c.createGain(); vol.gain.value = 0.9
  n.connect(vol).connect(c.destination); n.port.postMessage({ b: data })
  return {
    length: data.length / c.sampleRate,
    feed: (p, r, g) => n.port.postMessage({ p, r, g }),
    thump: () => { const o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.09); g.gain.setValueAtTime(0.22, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13); o.connect(g).connect(vol); o.start(t); o.stop(t + 0.14) },
    close: () => void c.close(),
  }
}
