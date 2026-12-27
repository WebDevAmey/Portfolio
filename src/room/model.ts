/** What is on the disk, and how to choose what goes. One dot is 0.4 GB, so every size below is a whole number of dots. */
export const DOT = 0.4, DISK = 512
export type Cat = 'apps' | 'dev' | 'photos' | 'films' | 'docs' | 'music' | 'system' | 'cache' | 'trash'
/** 0 rebuilds itself, 1 can be downloaded again, 2 is the only copy, 3 stays. */
export type Grade = 0 | 1 | 2 | 3
export type Item = { id: string; cat: Cat; name: string; gb: number; days: number; grade: Grade }
export const CATS: Record<Cat, { name: string; color: string; glyph: string }> = {
  apps: { name: 'Apps', color: '#4f8dff', glyph: '11011 11011 00000 11011 11011' },
  dev: { name: 'Developer', color: '#22c58b', glyph: '10000 01000 00100 01000 10111' },
  photos: { name: 'Photos', color: '#ff7aa2', glyph: '00011 00011 01000 11100 11111' },
  films: { name: 'Films', color: '#c6e048', glyph: '01000 01100 01110 01100 01000' },
  docs: { name: 'Documents', color: '#43d3ea', glyph: '11111 00000 11110 00000 11100' },
  music: { name: 'Music', color: '#ffc93d', glyph: '00100 00101 10101 10101 11111' },
  system: { name: 'System', color: '#c9ced8', glyph: '01110 10001 10101 10001 01110' },
  cache: { name: 'Caches', color: '#ff9340', glyph: '10101 01010 10101 01010 10101' },
  trash: { name: 'Trash', color: '#ff5340', glyph: '11111 00000 01110 01110 01110' },
}
const it = (id: string, cat: Cat, name: string, gb: number, days: number, grade: Grade): Item => ({ id, cat, name, gb, days, grade })
export const ITEMS: Item[] = [
  it('design', 'apps', 'Design apps', 18.4, 3, 1), it('games', 'apps', 'Games', 26, 240, 1), it('installers', 'apps', 'Old installers', 5.2, 410, 0), it('utils', 'apps', 'Utilities', 7.2, 12, 1),
  it('sims', 'dev', 'Simulators', 21.6, 95, 1), it('builds', 'dev', 'Build leftovers', 12.4, 40, 0), it('projects', 'dev', 'Projects', 9.2, 1, 2),
  it('library', 'photos', 'Photo library', 48, 16, 2), it('dupes', 'photos', 'Duplicate shots', 7.6, 200, 0), it('raws', 'photos', 'Raw imports', 19.2, 520, 2),
  it('screens', 'films', 'Screen recordings', 14.8, 130, 2), it('films', 'films', 'Saved films', 28.4, 300, 1), it('family', 'films', 'Family videos', 16.4, 640, 2),
  it('work', 'docs', 'Work files', 16.8, 0, 2), it('downloads', 'docs', 'Downloads', 13.6, 75, 1), it('backup', 'docs', 'Phone backup', 23.2, 700, 2),
  it('songs', 'music', 'Offline songs', 11.2, 20, 1), it('pods', 'music', 'Podcasts', 6.4, 150, 1), it('memos', 'music', 'Voice memos', 1.6, 260, 2),
  it('macos', 'system', 'System files', 28.8, 0, 3), it('sleep', 'system', 'Sleep image', 8, 0, 3), it('updates', 'system', 'Update leftovers', 5.6, 60, 0),
  it('browser', 'cache', 'Browser cache', 3.6, 0, 0), it('appcache', 'cache', 'App caches', 6, 4, 0),
  it('trash1', 'trash', 'Recent trash', 19.6, 25, 0), it('trash2', 'trash', 'Old trash', 11.2, 190, 0),
]
export const fresh = (n: number): Item => it('new' + n, 'cache', 'New caches', 2.4, 0, 0)
export const dots = (i: Item) => Math.round(i.gb / DOT)
export const sum = (l: Item[]) => Math.round(l.reduce((a, i) => a + i.gb, 0) * 10) / 10
export const free = (l: Item[]) => Math.round((DISK - sum(l)) * 10) / 10
export const ago = (d: number) => (d < 1 ? 'Used today' : d < 2 ? 'Used yesterday' : d < 14 ? `${d} days ago` : d < 60 ? `${Math.round(d / 7)} weeks ago` : d < 365 ? `${Math.round(d / 30)} months ago` : d < 550 ? 'Over a year ago' : '2 years ago')

/** Safest first, then whatever has sat untouched the longest. */
export const order = (l: Item[]) => l.filter((i) => i.grade < 3).sort((a, b) => a.grade - b.grade || b.days - a.days)
/** The files to let go to make this much room. A bigger target only ever adds to a smaller one, so nothing flickers while you pull. */
export function pickFor(l: Item[], gb: number): string[] { const out: string[] = []; let n = 0; for (const i of order(l)) { if (n + i.gb / 2 > gb) break; out.push(i.id); n += i.gb } return out }
export const easy = (l: Item[]) => l.filter((i) => i.grade === 0).map((i) => i.id)

export type View = 'kind' | 'age' | 'size'
export type Group = { id: string; name: string; note?: string; color: string; cat?: Cat; items: Item[] }
const AGES: [string, number, string][] = [['This week', 7, '#eef1f6'], ['This month', 31, '#c4cbd8'], ['6 months', 183, '#9fb0cc'], ['This year', 365, '#ffb884'], ['Older', 1e9, '#ff7a52']]
/** The rows under the dots, for whichever way they are sorted. */
export function groups(l: Item[], view: View, open: Cat | null): Group[] {
  const one = (i: Item): Group => ({ id: i.id, name: i.name, note: i.grade === 3 ? 'Mac needs this' : ago(i.days), color: CATS[i.cat].color, cat: i.cat, items: [i] })
  if (view === 'kind' && open) return l.filter((i) => i.cat === open).map(one)
  if (view === 'size') return [...l].sort((a, b) => b.gb - a.gb).slice(0, 8).map(one)
  if (view === 'age') return AGES.map(([name, max, color], n) => ({ id: 'age' + n, name, color, items: l.filter((i) => i.days <= max && i.days > (n ? AGES[n - 1][1] : -1)) }))
  return (Object.keys(CATS) as Cat[]).map((c) => ({ id: c, name: CATS[c].name, color: CATS[c].color, cat: c, items: l.filter((i) => i.cat === c) }))
}
