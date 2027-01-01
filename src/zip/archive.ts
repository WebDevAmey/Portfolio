/** Reads and writes real .zip files with what the browser already has. */
export type Packed = { name: string; raw: number; crc: number; method: 0 | 8; data: Uint8Array<ArrayBuffer>; at: Date }
export const LIMIT = 400e6
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0 })
export const crc32 = (b: Uint8Array) => { let c = ~0; for (let i = 0; i < b.length; i++) c = TABLE[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0 }
const run = async (b: Uint8Array<ArrayBuffer>, s: CompressionStream | DecompressionStream) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(s)).arrayBuffer())

/** Squeezes one file. A file that would not get smaller is stored as it is. */
export async function pack(name: string, bytes: Uint8Array<ArrayBuffer>, at = new Date()): Promise<Packed> {
  const small = bytes.length ? await run(bytes, new CompressionStream('deflate-raw')) : bytes, wins = small.length < bytes.length
  return { name, raw: bytes.length, crc: crc32(bytes), method: wins ? 8 : 0, data: wins ? small : bytes, at }
}
export async function unpack(p: Packed) {
  const out = p.method ? await run(p.data, new DecompressionStream('deflate-raw')) : p.data
  if (out.length !== p.raw || crc32(out) !== p.crc) throw new Error('damaged')
  return out
}
const enc = new TextEncoder()
const stamp = (d: Date) => [(d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), ((Math.min(2107, Math.max(1980, d.getFullYear())) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()]
/** How many bytes the finished .zip takes. */
export const weigh = (l: Packed[]) => l.reduce((n, p) => n + p.data.length + 76 + 2 * enc.encode(p.name).length, l.length ? 22 : 0)

export function write(files: Packed[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(files.length ? weigh(files) : 22), v = new DataView(out.buffer), n16 = (o: number, ...x: number[]) => x.forEach((k, i) => v.setUint16(o + i * 2, k, true)), n32 = (o: number, ...x: number[]) => x.forEach((k, i) => v.setUint32(o + i * 4, k, true)), starts: number[] = []
  let o = 0
  for (const f of files) { // each file with a short label in front
    const name = enc.encode(f.name), [t, d] = stamp(f.at); starts.push(o); n32(o, 0x04034b50); n16(o + 4, 20, 0x800, f.method, t, d); n32(o + 14, f.crc, f.data.length, f.raw); n16(o + 26, name.length, 0); out.set(name, o + 30); out.set(f.data, o + 30 + name.length); o += 30 + name.length + f.data.length
  }
  const dir = o
  files.forEach((f, i) => { const name = enc.encode(f.name), [t, d] = stamp(f.at); n32(o, 0x02014b50); n16(o + 4, 20, 20, 0x800, f.method, t, d); n32(o + 16, f.crc, f.data.length, f.raw); n16(o + 28, name.length, 0, 0, 0, 0); n32(o + 38, 0, starts[i]); out.set(name, o + 46); o += 46 + name.length })
  n32(o, 0x06054b50); n16(o + 4, 0, 0, files.length, files.length); n32(o + 12, o - dir, dir); n16(o + 20, 0)
  return out
}
/** Lists what is inside a .zip. Folders are skipped, and a path keeps only its last part. */
export function read(b: Uint8Array<ArrayBuffer>): Packed[] {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), out: Packed[] = []; let e = b.length - 22
  while (e >= Math.max(0, b.length - 65557) && v.getUint32(e, true) !== 0x06054b50) e--
  if (e < 0 || v.getUint32(e, true) !== 0x06054b50) throw new Error('not a zip')
  let o = v.getUint32(e + 16, true), total = 0
  for (let i = v.getUint16(e + 10, true); i > 0; i--) {
    if (v.getUint32(o, true) !== 0x02014b50) throw new Error('damaged')
    const flag = v.getUint16(o + 8, true), method = v.getUint16(o + 10, true), t = v.getUint16(o + 12, true), d = v.getUint16(o + 14, true), crc = v.getUint32(o + 16, true), size = v.getUint32(o + 20, true), raw = v.getUint32(o + 24, true), n = v.getUint16(o + 28, true), at = v.getUint32(o + 42, true), path = new TextDecoder().decode(b.subarray(o + 46, o + 46 + n))
    o += 46 + n + v.getUint16(o + 30, true) + v.getUint16(o + 32, true); if (path.endsWith('/') || path.startsWith('__MACOSX')) continue
    if (flag & 1) throw new Error('locked')
    if (method !== 0 && method !== 8) throw new Error('unknown')
    if ((total += raw) > LIMIT) throw new Error('too big')
    const from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true); if (from + size > b.length) throw new Error('damaged')
    out.push({ name: single(path.split(/[\\/]/).pop()!, out.map((p) => p.name)), raw, crc, method, data: b.slice(from, from + size), at: new Date(1980 + (d >> 9), ((d >> 5) & 15) - 1, d & 31, t >> 11, (t >> 5) & 63, (t & 31) * 2) })
  }
  return out
}
/** A second notes.txt becomes notes 2.txt. */
export const single = (name: string, taken: string[]) => { const dot = name.lastIndexOf('.'), a = dot > 0 ? name.slice(0, dot) : name, z = dot > 0 ? name.slice(dot) : ''; let n = 1, out = name; while (taken.includes(out)) out = `${a} ${++n}${z}`; return out }
export const tidy = (s: string) => s.trim().replace(/\.zip$/i, '').replace(/[\\/:*?"<>|]/g, '').trim() || 'Archive'
export const size = (n: number): [string, string] => { const u = ['bytes', 'KB', 'MB', 'GB']; let i = 0; while (n >= 999.5 && i < 3) { n /= 1000; i++ } return [i && n < 99.95 ? n.toFixed(n < 9.995 ? 2 : 1) : String(Math.round(n)), u[i]] }
