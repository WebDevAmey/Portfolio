import { expect, test } from 'vitest'
import { DROP, front, World } from './world'
const win = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * t * (t * (t * 6 - 15) + 10) }
test('what you see never lurches from one frame to the next', () => {
  const w = new World(); w.goal = 1; let f = 0, r = 0, df = 0, dr = 0, worstF = 0, worstR = 0, topF = 0, topR = 0, n = 0
  while (!w.night && n++ < 200) { for (let i = 0; i < 4; i++) w.step(1 / 240); if (w.night) break; const a = front(w.s), b = Math.log(7.5 / DROP) * win(0.06, 0.93, w.s) ** 1.35; worstF = Math.max(worstF, Math.abs(a - f - df)); worstR = Math.max(worstR, Math.abs(b - r - dr)); df = a - f; dr = b - r; topF = Math.max(topF, df); topR = Math.max(topR, dr); f = a; r = b }
  console.log(`lands ${(n / 60).toFixed(2)}s, top speed ${topF.toFixed(3)} ${topR.toFixed(3)}, biggest change ${worstF.toFixed(4)} ${worstR.toFixed(4)}`)
  expect(worstF / topF).toBeLessThan(0.25); expect(worstR / topR).toBeLessThan(0.25)
})
