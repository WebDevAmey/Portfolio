const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)

/**
 * Carry a node from where it was to wherever `target` is, frame by frame, with two soft echoes behind it.
 * The target is measured live, so it can still be moving while the panel resizes.
 */
export function fly(node: HTMLElement, from: DOMRect, target: () => Element | null, delay: number, done: () => void) {
  const layers = [0, 1, 2].map((i) => {
    const c = node.cloneNode(true) as HTMLElement
    c.style.cssText = `position:fixed;left:0;top:0;margin:0;width:${from.width}px;height:${from.height}px;transform-origin:0 0;pointer-events:none;z-index:${90 - i};opacity:${[1, 0.3, 0.14][i]};filter:blur(${[0, 2, 5][i]}px);transform:translate(${from.x}px,${from.y}px)`
    c.ariaHidden = 'true'
    document.body.append(c)
    return c
  })
  const t0 = performance.now() + delay, T = 520
  const step = (now: number) => {
    const to = target()?.getBoundingClientRect()
    if (!to) { layers.forEach((l) => l.remove()); done(); return }
    layers.forEach((l, i) => {
      const e = ease(Math.max(0, Math.min(1, (now - t0 - i * 24) / T)))
      const k = 1 + (to.width / from.width - 1) * e
      const x = from.x + (to.x - from.x) * e - Math.sin(e * Math.PI) * 14
      const y = from.y + (to.y - from.y) * e
      l.style.transform = `translate(${x}px,${y}px) scale(${k})`
    })
    if (now < t0 + T) { requestAnimationFrame(step); return }
    layers.forEach((l) => l.remove())
    done()
  }
  requestAnimationFrame(step)
}
