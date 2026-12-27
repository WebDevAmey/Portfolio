let ac: AudioContext | null = null
// starting audio takes a moment, so do it while the page is idle, not during the first animation
setTimeout(() => { ac ??= new AudioContext() }, 400)
/** A short dry click, pitched. Silent until the page has been touched. */
export const tick = (freq?: number, vol?: number, len?: number) => { if (navigator.userActivation?.hasBeenActive) sounds.click(freq, vol, len) }
export const sounds = { click }
function click(freq = 1700, vol = 0.05, len = 0.018) {
  ac ??= new AudioContext(); if (ac.state === 'suspended') void ac.resume()
  const t = ac.currentTime, n = Math.ceil(ac.sampleRate * len * 4), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0)
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ac.sampleRate * len * 0.5))
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain()
  s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 2.4; g.gain.value = vol * 6
  s.connect(f).connect(g).connect(ac.destination); s.start(t)
}
