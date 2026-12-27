import type { Ink } from '../brand/gl'
import type { Kind } from '../swipe/buttons'
import { pour, season } from './moves'
import { H, POUR, SEASON, W } from './shaders'
type C = CanvasRenderingContext2D
const say = (c: C, s: string, x: number, y = 1, size = 29, weight = 650) => { c.font = `${weight} ${size}px 'Mona Sans Variable', system-ui, sans-serif`; c.letterSpacing = `${-size * 0.018}px`; c.fillText(s, x, y) }
/** The old words are kept 150px higher in the same picture. */
const words = (a: string, b: string, size = 29): Ink => (c, l) => { if (l === 'before') say(c, a, 35, -149, size); else if (l === 'after') say(c, b, 35, 1, size) }
const base = { size: [W, H] as [number, number], sharp: 4 }
export const latte: Kind = { ...base, id: 'pour', frag: POUR, move: () => pour('One tall latte', 'So, a small'), how: 'Tap to pour, or swipe left to pour it yourself', ink: words('One tall latte', 'So, a small') }
export const fall: Kind = { ...base, id: 'season', frag: SEASON, move: () => season('Is it fall yet?', 'It’s PSL season'), how: 'Tap to make one, swipe to blow the season away', ink: words('Is it fall yet?', 'It’s PSL season', 28) }
