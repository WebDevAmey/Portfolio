/** The devices as grains. `kind` 0 is the body, 1 the lit screen, 2 the mark on a screen nobody knows. Rows count up from the table. */
export type Grain = { x: number; y: number; kind: 0 | 1 | 2; size: number }
export type Shape = { w: number; h: number; grains: Grain[] }
const MARK = [14, 17, 1, 2, 4, 0, 4]
function panel(w: number, h: number, cut: number, up: number, extra: (x: number, y: number) => 0 | 2 | null = () => null): Grain[] {
  const out: Grain[] = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const cx = Math.min(x, w - 1 - x), cy = Math.min(y, h - 1 - y); if (cx + cy < cut) continue; const rim = !cx || !cy || cx + cy === cut && cut > 1; out.push({ x: x - (w - 1) / 2, y: h - 1 - y + up, kind: rim ? 0 : extra(x, y) ?? 1, size: rim ? 1 : .8 }) } return out
}
const row = (n: number, y: number, size: number): Grain[] => Array.from({ length: n }, (_, i) => ({ x: i - (n - 1) / 2, y, kind: 0, size: size * (i === 0 || i === n - 1 ? .7 : 1) }))
const make = (w: number, h: number, grains: Grain[]): Shape => ({ w, h, grains })
export const SHAPES: Record<'mac' | 'phone' | 'tablet' | 'stranger', Shape> = {
  mac: make(29, 18, [...panel(23, 15, 1, 3, (x, y) => (y === 1 && Math.abs(x - 11) < 2 ? 0 : null)), ...row(27, 2, .55), ...row(29, 1, 1), ...row(25, 0, .6)]),
  tablet: make(15, 20, panel(15, 20, 1, 0)),
  phone: make(9, 17, panel(9, 17, 1, 0, (x, y) => (y === 2 && Math.abs(x - 4) < 2 ? 0 : null))),
  stranger: make(23, 18, [...panel(23, 15, 1, 3, (x, y) => { const c = x - 9, r = y - 4; return c >= 0 && c < 5 && r >= 0 && r < 7 && (MARK[r] >> (4 - c)) & 1 ? 2 : null }), ...row(3, 2, .9), ...row(3, 1, .9), ...row(11, 0, 1)]),
}
