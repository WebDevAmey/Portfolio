/** SHA-256 written out so that every round can be shown. The answer is checked against the browser's own in ward.test.ts. */
const root = (n: number, p: number) => { const x = n ** (1 / p); return Math.floor((x - Math.floor(x)) * 2 ** 32) >>> 0 }
const primes = (() => { const l: number[] = []; for (let n = 2; l.length < 64; n++) if (l.every((p) => n % p)) l.push(n); return l })()
const K = primes.map((p) => root(p, 3)), START = primes.slice(0, 8).map((p) => root(p, 2)), turn = (x: number, n: number) => (x >>> n) | (x << (32 - n))
export type Run = { /** Register a after each round, oldest first. b, c and d are only a from one, two and three rounds ago. */ a: number[]; /** The same for e, f, g and h. */ e: number[]; out: number[] }
export function sha256(m: Uint8Array): Run {
  const len = ((m.length + 8) >> 6) * 64 + 64, b = new Uint8Array(len); b.set(m); b[m.length] = 128; const v = new DataView(b.buffer); v.setUint32(len - 4, m.length * 8)
  let H = [...START], A: number[] = [], E: number[] = []
  for (let o = 0; o < len; o += 64) {
    const w = Array.from({ length: 64 }, (_, i) => (i < 16 ? v.getUint32(o + i * 4) : 0)); for (let i = 16; i < 64; i++) { const x = w[i - 15], y = w[i - 2]; w[i] = (w[i - 16] + (turn(x, 7) ^ turn(x, 18) ^ (x >>> 3)) + w[i - 7] + (turn(y, 17) ^ turn(y, 19) ^ (y >>> 10))) >>> 0 }
    A = [H[3], H[2], H[1], H[0]]; E = [H[7], H[6], H[5], H[4]]
    for (let i = 0; i < 64; i++) {
      const n = A.length, a = A[n - 1], c1 = A[n - 2], c2 = A[n - 3], e = E[n - 1], f = E[n - 2], g = E[n - 3]
      const t = (E[n - 4] + (turn(e, 6) ^ turn(e, 11) ^ turn(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) >>> 0, u = ((turn(a, 2) ^ turn(a, 13) ^ turn(a, 22)) + ((a & c1) ^ (a & c2) ^ (c1 & c2))) >>> 0
      E.push((A[n - 4] + t) >>> 0); A.push((t + u) >>> 0)
    }
    const n = A.length; H = [0, 1, 2, 3].map((i) => (H[i] + A[n - 1 - i]) >>> 0).concat([0, 1, 2, 3].map((i) => (H[4 + i] + E[n - 1 - i]) >>> 0))
  }
  return { a: A, e: E, out: H }
}
export const bytes = (w: number[]) => { const b = new Uint8Array(w.length * 4), v = new DataView(b.buffer); w.forEach((x, i) => v.setUint32(i * 4, x)); return b }
/** How a password should be stored: salted, and hashed so many times that every guess costs an attacker the same work. */
export const TIMES = 600_000
export async function stretch(text: string, salt: Uint8Array<ArrayBuffer>) { const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(text), 'PBKDF2', false, ['deriveBits']), v = new DataView(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: TIMES }, key, 256)); return Array.from({ length: 8 }, (_, i) => v.getUint32(i * 4)) }
