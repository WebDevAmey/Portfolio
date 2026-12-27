/** Where things sit on the deck, in em. The deck is 40 by 15. */
export const A = 7.5, B = 24.6, MID = 7.5, R = 6.1, PIVOT = [35.4, 4.2] as const, ARM = 9
const OUT = 5.2, IN = 2.8, dx = PIVOT[0] - B, dy = MID - PIVOT[1], D = Math.hypot(dx, dy), C = Math.atan2(dx, dy), deg = 180 / Math.PI
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
/** Arm angle in degrees, from hanging straight down, that puts the needle `p` (0 to 1) of the way through the record. */
export const angleAt = (p: number) => { const r = OUT + (IN - OUT) * p; return (C - Math.acos((ARM ** 2 + D ** 2 - r ** 2) / (2 * ARM * D))) * deg }
/** The other way round: how far through the record the needle is at this angle. */
export const progressAt = (a: number) => { const r = Math.sqrt(ARM ** 2 + D ** 2 - 2 * ARM * D * Math.cos(C - a / deg)); return clamp((OUT - r) / (OUT - IN), 0, 1) }
export const time = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
