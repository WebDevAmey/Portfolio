const TURN = Math.PI * 2
/** The angle that points at dx, dy (y up), reached the short way round from `from`. Anti-clockwise, as rot() in the shader draws it. */
export function toward(dx: number, dy: number, from: number) { const a = Math.atan2(-dx, dy); return from + ((((a - from + Math.PI) % TURN) + TURN) % TURN) - Math.PI }
/** Where a thing at that angle points. */
export function heading(a: number) { return [-Math.sin(a), Math.cos(a)] as const }
/** Which of the sun's ten rays is under a point, counted as the shader counts them. */
export function rayUnder(dx: number, dy: number, spin: number) { return ((Math.floor((Math.atan2(dy, dx) - spin) / (TURN / 10) + 0.5) % 10) + 10) % 10 }
