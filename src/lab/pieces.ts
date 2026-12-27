export type Rect = { x: number; y: number; w: number; h: number }
/** `page` is the component's own page. `tint` is that page's background, shown until it is ready. `css` is added to the preview only. */
export type Piece = Rect & { id: string; name: string; page: string; tint: string; css?: string }
const G = 100, noNav = '#root{grid-template-rows:minmax(0,1fr)!important}#root>nav{display:none!important}'
type Seed = Omit<Piece, 'x' | 'y'>
const p = (id: string, name: string, w: number, h: number, tint: string, page = `${id}.html`, css?: string): Seed => ({ id, name, w, h, tint, page, css })
/** A wall of three rows. A nested list is a column; a list inside that is a row again. */
type Wall = Seed | Wall[]
const rows: Wall[] = [
  [p('calibre', 'Calibre', 600, 900, '#dcd7cd', 'calibre.html?lab'), p('calendar', 'Calendar', 1440, 900, '#4a0622', import.meta.env.VITE_QUEST ?? 'index.html'), p('letter', 'Letter', 760, 900, '#ffffff', 'ink.html#letter', noNav), p('bloom', 'Bloom', 600, 900, '#f1f1ee')],
  [p('till', 'Card checkout', 600, 1000, '#d9dcd4'), p('ember', 'Ember', 1480, 1000, '#ffffff'), p('stay', 'Stay', 760, 1000, '#ffffff', 'ink.html#stay', noNav), p('quiet', 'Quiet', 560, 1000, '#ffffff', 'ink.html#quiet', noNav)],
  [
    [p('swipe', 'Gesture buttons', 900, 600, '#f3f3f0'), p('brand', 'Brand buttons', 900, 520, '#f3f3f0')],
    [p('room', 'Headroom', 1060, 660, '#dfe2e6'), [p('crumple', 'Hold to delete', 420, 460, '#e9e8e4'), p('vinyl', 'Vinyl toggle', 540, 460, '#dcdedd')]],
    p('coffee', 'Coffee order', 760, 1220, '#1e3932'),
    [p('share', 'Share', 680, 560, '#f4f4f5'), p('snooze', 'Snooze', 680, 560, '#f4f4f5')],
  ],
]
/** The butterfly buttons stand beside the three rows, as tall as all of them. */
const wall: Wall[] = [[rows, [p('morpho', 'Morpho', 1000, 1610, '#ffffff'), p('flight', 'Flight', 1000, 1610, '#ffffff')]]]
function lay(n: Wall, x: number, y: number, down: boolean, out: Piece[]): { w: number; h: number } {
  if (!Array.isArray(n)) { out.push({ ...n, x, y }); return n }
  let w = 0, h = 0
  for (const c of n) { const s = lay(c, down ? x : x + w, down ? y + h : y, !down, out); if (down) { h += s.h + G; w = Math.max(w, s.w) } else { w += s.w + G; h = Math.max(h, s.h) } }
  return down ? { w, h: h - G } : { w: w - G, h }
}
export const pieces: Piece[] = []
lay(wall, 0, 0, true, pieces)
