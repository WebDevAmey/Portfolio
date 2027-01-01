export type Shot = { src: string; name: string; when: string; size: string; reply: string; right?: true }
export const files: Shot[] = [
  { src: '/attached/tiles-1.webp', name: 'tiles-final.jpg', when: 'Tuesday', size: '2.1 MB', reply: 'Isn’t this the one we said no to?' },
  { src: '/attached/tiles-2.webp', name: 'tiles-final-2.jpg', when: 'Yesterday', size: '1.8 MB', reply: 'These are the bathroom ones.' },
  { src: '/attached/tiles-3.webp', name: 'tiles-FINAL-really.jpg', when: '4 min ago', size: '2.4 MB', reply: 'Perfect. Ordering 14 boxes now.', right: true },
]
export const body = ['Hi Maya,', 'I’ve attached the green tiles we picked. Could you order 14 boxes before Friday? They sell out fast.', 'Thanks,']
/** The order at the end: this many boxes, laid like a wall, so together they show the photo you sent. */
export const boxes = { across: 7, down: 2 }
/** The word that promises a file. */
export const promise = /^(attached|attaching|attachment|enclosed)$/i
/** An upload that starts quickly, drags in the middle and finishes, like real ones. `t` runs from 0 to 1. */
export const upload = (t: number) => t <= 0 ? 0 : t >= 1 ? 1 : t < .3 ? t / .3 * .46 : t < .62 ? .46 + (t - .3) / .32 * .14 : .6 + (t - .62) / .38 * .4
type Corner = [x: number, y: number, r: number]
/** An outline through the corners with each one rounded, inward corners too. A corner never takes more than half of its shorter side, so the shape can shrink to nothing without folding over itself. */
export function rounded(c: Corner[]) {
  const f = (n: number) => n.toFixed(2), n = c.length; let d = ''
  c.forEach(([x, y, r], i) => {
    const [px, py] = c[(i + n - 1) % n], [nx, ny] = c[(i + 1) % n], a = Math.hypot(px - x, py - y), b = Math.hypot(nx - x, ny - y), q = Math.min(r, a / 2, b / 2)
    const ax = a ? x + (px - x) / a * q : x, ay = a ? y + (py - y) / a * q : y, bx = b ? x + (nx - x) / b * q : x, by = b ? y + (ny - y) / b * q : y
    d += `${i ? 'L' : 'M'}${f(ax)} ${f(ay)}Q${f(x)} ${f(y)} ${f(bx)} ${f(by)}`
  })
  return d + 'Z'
}
