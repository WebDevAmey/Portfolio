import type { Stage, View } from './stage'
export type Nudge = { x: number; y: number; turn: number; size: number }
export interface Scene {
  view: View
  /** Where the bar starts and ends, and how near you its front edge is. The words go under that. */
  bar: [number, number, number]
  tones: number[]
  /** Little sounds waiting to be played. */
  cues: string[]
  step(dt: number, value: number): void
  draw(s: Stage): void
  /** Someone touched it there, in the scene's own measure along the bar. */
  poke(x: number): void
  /** Where the pointer is, along the bar and up the picture, or null. */
  look: [number, number] | null
  /** What the number is up to, in ems and radians. */
  number: Nudge
  /** The bar is full: the number may say 100. A little before `done`. */
  full: boolean
  done: boolean
}
