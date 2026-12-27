import type { Ink } from '../brand/gl'
import { binge, cord, drum, lens, peel, sling, type Move } from './moves'
import { BINGE, CORD, DRUM, LENS, PEEL, SLING } from './shaders'
type C = CanvasRenderingContext2D
const say = (c: C, s: string, x: number, y = 1, size = 27, weight = 650) => { c.font = `${weight} ${size}px 'Mona Sans Variable', system-ui, sans-serif`; c.letterSpacing = `${-size * 0.018}px`; c.fillText(s, x, y) }
const en = (c: C, x: number, y: number, h: number) => { const w = h * 0.55, b = h * 0.19; c.fillRect(x - w / 2, y - h / 2, b, h); c.fillRect(x + w / 2 - b, y - h / 2, b, h); c.beginPath(); c.moveTo(x - w / 2, y - h / 2); c.lineTo(x - w / 2 + b, y - h / 2); c.lineTo(x + w / 2, y + h / 2); c.lineTo(x + w / 2 - b, y + h / 2); c.fill() }
const inks = (r?: (c: C) => void, g?: (c: C) => void, b?: (c: C) => void): Ink => (c, l) => (l === 'before' ? r : l === 'after' ? g : b)?.(c)
const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export type Kind = { id: string; frag: string; ink: Ink; move: () => Move; /** What to do with it, for screen readers. */ how: string; /** Picture size, when it needs more room than usual. */ size?: [number, number]; /** Text sharpness: texture pixels per CSS pixel. */ sharp?: number }
export const buttons: Kind[] = [
  { id: 'sling', frag: SLING, move: () => sling('Pull to ship', 'Shipped'), how: 'Pull back and let go', ink: inks((c) => say(c, 'Pull to ship', 22), (c) => say(c, 'Shipped', -18)) },
  { id: 'peel', frag: PEEL, move: () => peel('Peel the deal', '40% off'), how: 'Swipe left to peel', ink: inks((c) => say(c, 'Peel the deal', -4), (c) => say(c, '40% off', 0, 1, 34, 750)) },
  { id: 'drum', frag: DRUM, move: () => drum(days), how: 'Delivery day. Swipe or use the arrow keys', ink: inks((c) => days.forEach((d, i) => say(c, d, ((i % 2) - 0.5) * 230, (Math.floor(i / 2) - 1) * 76, 27))) },
  { id: 'cord', frag: CORD, move: () => cord('Lights on', 'Movie night'), how: 'Pull the cord down', ink: inks((c) => say(c, 'Lights on', 6), (c) => say(c, 'Movie night', 6), (c) => en(c, -112, 0, 27)) },
  { id: 'binge', frag: BINGE, move: () => binge('Hold to binge', (n) => `Episode ${n}`, 'All of it'), how: 'Hold, swipe or use the arrow keys', ink: inks((c) => { say(c, 'Hold to binge', 8); say(c, 'All of it', 8, 83, 29, 700) }, (c) => say(c, 'Episode', 8), (c) => { for (let i = 1; i < 8; i++) say(c, String(i), (i - 4) * 44); en(c, 0, -82, 25) }) },
  { id: 'lens', frag: LENS, move: () => lens('One episode', 'Whole season'), how: 'Swipe right to tilt', ink: inks((c) => say(c, 'One episode', 16), (c) => say(c, 'Whole season', 16), (c) => en(c, -112, 0, 27)) },
]
