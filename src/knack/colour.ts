export type RGB = [number, number, number]
/** Hue in degrees, saturation and brightness from 0 to 1. */
const raw = (h: number, s: number, v: number): RGB => { const k = (n: number) => { const a = (n + h / 60) % 6; return (v - v * s * Math.max(0, Math.min(a, 4 - a, 1))) * 255 }; return [k(5), k(3), k(1)] }
export const rgb = (h: number, s: number, v: number) => raw(h, s, v).map(Math.round) as RGB
export const hex = (c: RGB) => `#${c.map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase()}`
const lin = (x: number) => { x /= 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4 }
/** WCAG contrast of white text on this colour. */
export const onWhite = (c: RGB) => 1.05 / (.2126 * lin(c[0]) + .7152 * lin(c[1]) + .0722 * lin(c[2]) + .05)
/** Worked out before rounding, so the edge is smooth. The brightest value at which white text still reads, for one hue and saturation. */
export function limit(h: number, s: number, need = 4.54) { if (onWhite(raw(h, s, 1)) >= need) return 1; let a = 0, b = 1; for (let i = 0; i < 14; i++) { const c = (a + b) / 2; onWhite(raw(h, s, c)) >= need ? a = c : b = c } return a }
