/** The snake that eats what the scan found. It lives on the same grid as the disk and moves cell by cell, like the game. No drawing here. */
export type Cell = { c: number; r: number }
const DIRS: Cell[] = [{ c: 1, r: 0 }, { c: 0, r: 1 }, { c: -1, r: 0 }, { c: 0, r: -1 }]
export const same = (a: Cell, b: Cell) => a.c === b.c && a.r === b.r
export class Snake {
  /** cells[0] is where the head is going, the rest is where it has been */
  cells: Cell[]; /** how far the head is between cells[1] and cells[0] */ f = 0; /** how long it is, and how long it will be */ len: number; full: number; dir = DIRS[0]; /** red lumps on their way down the body, in cells from the head */ lumps: number[] = []; /** a key was pressed: go there next */ want: Cell | null = null
  constructor(public cols: number, public rows: number, row: number, len = 8) { this.len = this.full = len; this.cells = Array.from({ length: len + 14 }, (_, i) => ({ c: -1 - i, r: row })) }
  inside = (p: Cell) => p.c >= 0 && p.r >= 0 && p.c < this.cols && p.r < this.rows
  /** Where the piece `k` cells behind the head is right now. */
  at(k: number): Cell { const x = Math.max(0, k + 1 - this.f), i = Math.min(this.cells.length - 2, Math.floor(x)), m = Math.min(1, x - i), a = this.cells[i], b = this.cells[i + 1]; return { c: a.c + (b.c - a.c) * m, r: a.r + (b.r - a.r) * m } }
  /** Steps from every cell to the goal, walking round the body and whatever else is in the way. */
  map(goal: Cell, avoid: Cell[] = []) {
    const { cols, rows } = this, far = new Int16Array(cols * rows).fill(-1), id = (p: Cell) => p.r * cols + p.c, list = [goal]; for (const p of [...this.cells.slice(1, Math.ceil(this.full)), ...avoid]) if (this.inside(p) && !same(p, goal)) far[id(p)] = -2
    far[id(goal)] = 0; for (let i = 0; i < list.length; i++) for (const d of DIRS) { const n = { c: list[i].c + d.c, r: list[i].r + d.r }; if (this.inside(n) && far[id(n)] === -1) { far[id(n)] = far[id(list[i])] + 1; list.push(n) } }
    return far
  }
  /** The way to go from the head: the shortest, and straight on when that is just as short. */
  turn(goal: Cell | null, avoid: Cell[] = []): Cell {
    const h = this.cells[0], back = { c: -this.dir.c, r: -this.dir.r }, w = this.want; this.want = null
    if (w && !same(w, back) && this.inside({ c: h.c + w.c, r: h.r + w.r })) return w
    if (!goal || !this.inside(h)) return this.dir
    if (same(h, goal) && h.c === this.cols - 1) return DIRS[0] // at the exit: straight out
    for (const list of [avoid, []]) { const far = this.map(goal, list); let best: Cell | null = null, least = 1e9; for (const d of [this.dir, ...DIRS]) { if (same(d, back)) continue; const n = { c: h.c + d.c, r: h.r + d.r }; if (!this.inside(n)) continue; const k = far[n.r * this.cols + n.c]; if (k >= 0 && k < least) { least = k; best = d } } if (best) return best }
    return DIRS.find((d) => !same(d, back) && this.inside({ c: h.c + d.c, r: h.r + d.r })) ?? this.dir
  }
  /** Moves on. Calls `enter` for every cell the head arrives in. */
  step(dt: number, speed: number, goal: () => Cell | null, avoid: () => Cell[], enter: (p: Cell) => void) {
    this.f += dt * speed; while (this.f >= 1) { this.f -= 1; enter(this.cells[0]); this.dir = this.turn(goal(), avoid()); const h = this.cells[0]; this.cells.unshift({ c: h.c + this.dir.c, r: h.r + this.dir.r }); this.cells.length = Math.min(this.cells.length, 40) }
    this.len += (this.full - this.len) * Math.min(1, dt * 4); this.lumps = this.lumps.map((k) => k + dt * 11).filter((k) => k < this.len + 1)
  }
  eat() { this.full = Math.min(22, this.full + 3); this.lumps.push(0) }
  /** The whole body has left the grid. */
  get out() { return !this.inside(this.at(0)) && !this.inside(this.at(this.len)) && this.cells[0].c > 0 }
}
