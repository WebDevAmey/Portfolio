import { expect, it, vi } from 'vitest'
it('runs one loop, however often a frame asks for more, and stops when still', async () => {
  let queue: FrameRequestCallback[] = [], now = 0
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => queue.push(f)); vi.stubGlobal('cancelAnimationFrame', () => { queue = [] })
  const { Motion } = await import('./motion'); let live = true
  const m = new Motion(() => { if (live) m.keep(60) }); m.wake()
  for (let i = 0; i < 50; i++) { expect(queue.length).toBe(1); const q = queue; queue = []; now += 16; q.forEach((f) => f(now)) }
  live = false; for (let i = 0; i < 10; i++) { const q = queue; queue = []; now += 16; q.forEach((f) => f(now)) }
  expect(queue.length).toBe(0); m.spring(0).set(1); expect(queue.length).toBe(1); vi.unstubAllGlobals()
})
