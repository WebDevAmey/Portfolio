/** The game that compacts, played by you or by itself. One piece at a time. Rows count from the bottom. No drawing here, so they can be tested. */
export const WIDE = 10
/** Rows a second: by itself, held down, dropped. */
const FALL = 6.5, SOFT = 30, DROP = 200
/** Seconds a piece can still be moved after it lands, before the next one comes, and between steps while a key is held. */
const SETTLE = 0.35, NEXT = 0.05, NEXT_ROWS = 0.2, WAIT = 0.14, REPEAT = 0.035
/** By itself it plays slowly enough to follow: how fast it drops and falls, the pause before the next piece and after full rows, and the seconds between its presses. A heap taller than BRISK rows plays faster in step, so a full box does not take a minute. */
const SHOW = 26, SHOW_FALL = 4, SHOW_NEXT = 0.18, SHOW_ROWS = 0.6, PRESS = 0.13, BRISK = 7
/** A piece starts this many rows above the box and comes in quickly, then eases into its own speed. */
const ABOVE = 4, ENTER = 12
type Cell = [number, number]
/** I, O, T, S, Z, J, L, each in its own square, so a turn is the same sum for all. */
const SHAPES: [number, Cell[]][] = [[4, [[0, 2], [1, 2], [2, 2], [3, 2]]], [2, [[0, 0], [1, 0], [0, 1], [1, 1]]], [3, [[0, 1], [1, 1], [2, 1], [1, 2]]], [3, [[0, 1], [1, 1], [1, 2], [2, 2]]], [3, [[0, 2], [1, 2], [1, 1], [2, 1]]], [3, [[0, 2], [0, 1], [1, 1], [2, 1]]], [3, [[0, 1], [1, 1], [2, 1], [2, 2]]]]
export type Piece = { size: number; cells: Cell[]; tiles: number[]; x: number; /** falls without steps */ y: number; drop: boolean; still: number; saves: number }
export type Event = { type: 'land'; piece: Piece } | { type: 'rows'; tiles: number[]; walls: number[] } | { type: 'full'; tiles: number[] } | { type: 'done' }

export class Board {
  cells: number[][]; /** which row of the heap stands beside this row, or -1 */ walls: number[]; piece: Piece | null = null; next: Piece; done = false; paused = false; /** It moves the pieces itself, one press every beat. */ auto = false; pace: number
  /** Held left or right, held down, and the column a mouse points at. */ held = 0; soft = false; aim: number | null = null
  private planned: Piece | null = null; private turns = 0; private to = 0; private rested = 0; /** the highest column when the piece came in */ private peak = 0; private left = SHAPES.map((_, i) => i)
  private bag: number[] = []; private due = 0.15; private time = 0
  constructor(public tall: number, rows: number, private take: () => number[], private rand: () => number = Math.random) { this.cells = Array.from({ length: tall + 4 }, () => Array<number>(WIDE).fill(-1)); this.walls = this.cells.map((_, r) => (r < rows ? r : -1)); this.pace = Math.max(1, rows / BRISK); this.next = this.make() }
  private make(): Piece {
    if (!this.bag.length) { this.bag = SHAPES.map((_, i) => i); for (let i = 6; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]] } }
    const [size, cells] = SHAPES[this.bag.pop()!]; return { size, cells, tiles: this.take(), x: Math.floor((WIDE - size) / 2), y: 0, drop: false, still: 0, saves: 0 }
  }
  fits(cells: Cell[], x: number, r: number) { return cells.every(([a, b]) => { const c = a + x, q = b + r; return c >= 0 && c < WIDE && q >= 0 && (q >= this.cells.length || this.cells[q][c] < 0) }) }
  /** Where the piece would come to rest. */
  rest() { const p = this.piece!; let r = Math.floor(p.y); while (this.fits(p.cells, p.x, r - 1)) r--; return r }
  /** Between two rows a piece needs room in both. If only one has room it slips into that one. */
  private put(cells: Cell[], x: number, up = 0) {
    const p = this.piece!, a = Math.floor(p.y) + up, b = Math.ceil(p.y) + up, low = this.fits(cells, x, a), high = this.fits(cells, x, b); if (!low && !high) return false
    p.y = low && high ? p.y + up : low ? a : b; p.x = x; p.cells = cells; if (p.saves++ < 14) p.still = 0; return true
  }
  private get free() { return !!this.piece && !this.piece.drop && !this.paused && !this.done }
  move(d: number) { return this.free && this.put(this.piece!.cells, this.piece!.x + d) }
  turn(way = 1) {
    if (!this.free) return false; const p = this.piece!, n = p.size - 1, cells = p.cells.map(([a, b]): Cell => (way > 0 ? [b, n - a] : [n - b, a]))
    for (const up of [0, 1, -1]) for (const d of [0, 1, -1, 2, -2]) if (this.put(cells, p.x + d, up)) return true
    return false
  }
  drop() { if (this.free) this.piece!.drop = true }
  /** Starts holding left or right: one step now, then more after a moment. */
  hold(d: number) { this.held = d; this.time = 0; if (d) { this.aim = null; this.move(d) } }
  /** How high each column is, how many blocks it holds, and how many each row holds. */
  private count() { const top = Array<number>(WIDE).fill(0), has = Array<number>(WIDE).fill(0); return { top, has, row: this.cells.map((q, r) => q.reduce((n, t, c) => { if (t < 0) return n; top[c] = r + 1; has[c]++; return n + 1 }, 0)) } }
  /** How good it is to leave a piece there: few holes, low and level. It stacks up beside an open column on the right, the way people do, and then fills four rows at once. */
  private worth({ top, has, row }: { top: number[]; has: number[]; row: number[] }, cells: Cell[], x: number, r: number, goal: number) {
    let score = 0, was = -1, full = 0
    for (let c = 0; c < WIDE; c++) { let high = top[c], n = has[c]; for (const [a, b] of cells) if (a + x === c) { n++; if (b + r + 1 > high) high = b + r + 1 } score -= (high - n) * 14 + high * high * 0.12 + (was < 0 || (goal > 1 && c === WIDE - 1) ? 0 : Math.abs(high - was) * 1.6); was = high }
    for (const [, b] of cells) { let n = row[b + r] ?? 0; for (const q of cells) if (q[1] === b) n++; if (n === WIDE) full += 1 / cells.filter((q) => q[1] === b).length }
    full = Math.round(full); return score + (full >= goal ? 30 + full * 6 : full * -4) - (goal > 1 && full < goal ? cells.filter((q) => q[0] + x === WIDE - 1).length * 12 : 0)
  }
  /** Picks the place. A piece that has only just come in may still swap its shape for another one of the seven that has not been used yet, so all shapes come by and the heap still closes well. */
  private think(p: Piece) {
    const from = Math.floor(p.y), fresh = from + Math.min(...p.cells.map((c) => c[1])) >= this.tall - 1; let best = -Infinity, shape = -1, pick: [number, Cell[]] = [p.size, p.cells]; const now = this.count(), goal = (this.peak = Math.max(...now.top)) > this.tall - 5 ? 1 : Math.min(4, this.walls.filter((r) => r >= 0).length); this.planned = p; this.turns = 0; this.to = p.x
    for (const s of fresh ? this.left : [-1]) {
      const [size, first] = s < 0 ? pick : SHAPES[s]; let cells = first
      for (let turn = 0; turn < 4; turn++) {
        for (let x = -2; x < WIDE; x++) { let r = from; if (!this.fits(cells, x, r)) continue; const flat = Math.max(...cells.map(([a, b]) => now.top[a + x] - b)); if (flat <= r) r = flat; else while (this.fits(cells, x, r - 1)) r--; const v = this.worth(now, cells, x, r, goal) + this.rand() * 1.5; if (v > best) { best = v; this.turns = turn; this.to = x; shape = s; pick = [size, first] } }
        cells = cells.map(([a, b]): Cell => [b, size - 1 - a])
      }
    }
    if (shape >= 0) { p.size = pick[0]; p.cells = pick[1]; p.x = Math.floor((WIDE - p.size) / 2); this.left = this.left.filter((q) => q !== shape); if (this.left.length < 2) this.left = SHAPES.map((_, i) => i) }
  }
  private play(p: Piece, dt: number) {
    if (this.planned !== p) { this.aim = null; this.held = 0; this.soft = false; this.think(p); this.rested = 0 }
    if ((this.rested += dt) < PRESS / this.pace) return; this.rested = 0
    let busy = false; if (this.turns > 0) { this.turns--; busy = this.turn() } if (p.x !== this.to && this.move(Math.sign(this.to - p.x))) busy = true; if (!busy) this.drop()
  }
  step(dt: number): Event[] {
    if (this.done || this.paused) return []; const p = this.piece
    if (!p) { if ((this.due -= dt) <= 0) { const q = this.piece = this.next, low = Math.min(...q.cells.map((c) => c[1])); q.y = this.tall - 2 + ABOVE - low; while (!this.fits(q.cells, q.x, q.y)) q.y++; this.next = this.make() } return [] }
    if (this.auto) { if (!p.drop) this.play(p, dt) } else this.planned = null
    if (this.held) { this.time += dt; while (this.time > WAIT + REPEAT) { this.time -= REPEAT; this.move(this.held) } }
    if (this.aim !== null && !p.drop) { const xs = p.cells.map((c) => c[0]), to = Math.round(this.aim - (Math.min(...xs) + Math.max(...xs) + 1) / 2); for (let i = 0; i < WIDE && p.x !== to; i++) if (!this.move(Math.sign(to - p.x))) break }
    let left = dt * (p.drop ? (this.auto ? SHOW * this.pace : DROP) : this.soft ? SOFT : (this.auto ? SHOW_FALL : FALL) + Math.max(0, p.y + Math.min(...p.cells.map((c) => c[1])) - this.tall + 2) * ENTER)
    // By itself it moves slowly, so it waits above the heap until it is in line. Otherwise a full box would catch it halfway.
    if (this.auto && !p.drop) left = Math.min(left, Math.max(0, p.y + Math.min(...p.cells.map((c) => c[1])) - this.peak))
    while (left > 1e-6) { const n = Math.floor(p.y); if (p.y > n) { const d = Math.min(left, p.y - n); p.y = p.y - d - n < 1e-6 ? n : p.y - d; left -= d } else if (this.fits(p.cells, p.x, n - 1)) { const d = Math.min(left, 0.999); p.y -= d; left -= d } else break }
    if (p.y !== Math.floor(p.y) || this.fits(p.cells, p.x, p.y - 1)) return []
    p.still += dt; return p.drop || p.still > SETTLE ? this.land(p) : []
  }
  private land(p: Piece): Event[] {
    const out: Event[] = [{ type: 'land', piece: p }]; let high = false
    p.cells.forEach(([a, b], i) => { const r = p.y + b; if (r >= this.tall) high = true; if (r < this.cells.length) this.cells[r][p.x + a] = p.tiles[i] })
    this.piece = null; this.due = this.auto ? SHOW_NEXT / this.pace : NEXT; const tiles: number[] = [], walls: number[] = []
    for (let r = this.cells.length - 1; r >= 0; r--) if (this.cells[r].every((t) => t >= 0)) { tiles.push(...this.cells[r]); if (this.walls[r] >= 0) walls.push(this.walls[r]); this.cells.splice(r, 1); this.walls.splice(r, 1); this.cells.push(Array<number>(WIDE).fill(-1)); this.walls.push(-1) }
    if (tiles.length) { out.push({ type: 'rows', tiles, walls }); this.due = this.auto ? SHOW_ROWS / this.pace : NEXT_ROWS }
    // Nobody loses. If it gets too high the well is emptied, and the rows already cleared stay cleared.
    else if (high) { out.push({ type: 'full', tiles: this.cells.flat().filter((t) => t >= 0) }); this.cells = this.cells.map((r) => r.map(() => -1)); this.due = 1 }
    if (this.walls.every((r) => r < 0)) { this.done = true; out.push({ type: 'done' }) }
    return out
  }
}
