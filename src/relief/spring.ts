export class Spring {
  v = 0; to: number
  /** `damp` 1 lands without passing the mark, less than 1 bounces. */
  constructor(public x: number, public k = 260, public damp = 0.7) { this.to = x }
  get awake() { return this.x !== this.to || this.v !== 0 }
  set(x: number) { this.x = this.to = x; this.v = 0 }
  step(dt: number) {
    if (!this.awake) return
    dt = Math.min(dt, 0.05); const n = Math.ceil(dt / 0.004), h = dt / n, c = 2 * this.damp * Math.sqrt(this.k)
    for (let i = 0; i < n; i++) { this.v += (this.k * (this.to - this.x) - c * this.v) * h; this.x += this.v * h }
    if (Math.abs(this.x - this.to) < 4e-4 && Math.abs(this.v) < 4e-3) this.set(this.to)
  }
}
