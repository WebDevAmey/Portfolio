// Runs a scene inside an element: wakes when it is seen, sleeps when there is nothing to do, softens on slow machines.
import { crayon } from './crayon'
import { clamp } from './maths'
import type { Nudge, Scene } from './scene'
import { Stage } from './stage'
import { tin } from './tin'

export const KINDS = { sardines: tin, crayon }
export type Kind = keyof typeof KINDS
export type Loader = { set(value: number): void; poke(x: number): void; look(at: [number, number] | null): void; destroy(): void; step(ms: number): void; hold(on: boolean): void; scene: Scene; stage: Stage }
export function createLoader(el: HTMLElement, kind: Kind, o: { onDone?: () => void; onFull?: () => void; onCue?: (name: string) => void; onNumber?: (n: Nudge) => void; still?: boolean } = {}): Loader | null {
  const scene = (KINDS[kind] as () => Scene)(); let stage: Stage
  try { stage = new Stage(scene.view) } catch (e) { if (import.meta.env.DEV) console.error(e); return null }
  stage.tones.set(scene.tones)
  const c = stage.canvas; c.setAttribute('aria-hidden', 'true'); el.append(c)
  let value = 0, told = false, said = false, raf = 0, before = 0, seen = true, held = false, sharp = Math.min(devicePixelRatio || 1, 2, 1900 / Math.max(1, el.clientWidth)), gone = false, calm = 0
  const gaps: number[] = []
  const move = (dt: number) => { const n = Math.max(1, Math.ceil(dt * 120)); for (let i = 0; i < n; i++) scene.step(dt / n, value); for (const c of scene.cues.splice(0)) o.onCue?.(c); tell() }
  const tell = () => { if (!scene.full) said = false; else if (!said) { said = true; o.onFull?.() } if (!scene.done) told = false; else if (!told) { told = true; o.onDone?.() } }
  const draw = (whole = false) => { stage.begin(); scene.draw(stage); stage.draw(kind === 'crayon' ? 1 : sharp < 1.2 ? 5 : 8, whole); o.onNumber?.(scene.number) }
  const fit = () => { const w = el.clientWidth, h = (w * scene.view.high) / scene.view.wide; if (w) stage.size(Math.round(w * sharp), Math.round(h * sharp)) }
  const settle = () => { for (let i = 0; i < 480 || (value >= 100 && !scene.done && i < 1200); i++) scene.step(1 / 120, value); scene.cues.length = 0; tell(); draw(true) }
  const tick = (now: number) => {
    raf = 0; const gap = Math.min((now - before) / 1000, 0.05); before = now
    if (gap > 0) { move(gap); calm += gap; if (calm > 1 && gaps.push(gap) >= 40) { gaps.sort((a, b) => a - b); if (gaps[20] > 0.021 && sharp > 1) { sharp = Math.max(1, sharp * 0.8); fit() } gaps.length = 0 } }
    draw(); wake()
  }
  const wake = () => { if (!raf && seen && !held && !gone && !o.still) raf = requestAnimationFrame((n) => { if (n - before > 200) before = n - 16; tick(n) }) }
  const size = new ResizeObserver(() => { fit(); if (o.still) settle(); else if (!raf) draw(true) }), eyes = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); else { cancelAnimationFrame(raf); raf = 0 } })
  fit(); size.observe(el); eyes.observe(el); wake()
  return {
    scene, stage,
    set(v) { const n = clamp(v, 0, 100); if (n === value) return; const next = Math.floor(n) !== Math.floor(value); value = n; if (!o.still) wake(); else if (next) settle() },
    poke(x) { if (!o.still) scene.poke(x) }, look(at) { scene.look = at },
    step(ms) { move(ms / 1000); draw(true) }, hold(on) { held = on; if (on) { cancelAnimationFrame(raf); raf = 0 } else wake() },
    destroy() { gone = true; cancelAnimationFrame(raf); size.disconnect(); eyes.disconnect(); stage.destroy() },
  }
}
