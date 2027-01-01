/** Draws what a file looks like, from its own contents. */
const TEXT = /\.(txt|md|csv|tsv|json|js|ts|tsx|jsx|css|html?|xml|ya?ml|log|py|rb|go|rs|c|h|sh|sql|toml|ini)$/i, IMG = /\.(png|jpe?g|webp|gif|avif|svg|bmp)$/i
const HUE: Record<string, string> = { pdf: '#c0392b', doc: '#1d5fd1', docx: '#1d5fd1', xls: '#1f8a4c', xlsx: '#1f8a4c', ppt: '#c85a17', pptx: '#c85a17', mp4: '#4a3a8c', mov: '#4a3a8c', mp3: '#a3195b', zip: '#6d727d', dmg: '#3d4350' }
export const ext = (n: string) => (n.includes('.') ? n.split('.').pop()!.toLowerCase() : '')
const font = (w: number, s: number) => `${w} ${s}px 'Mona Sans Variable',system-ui,sans-serif`
const sheet = (w: number, h: number, c = '#fdfdfb') => { const e = document.createElement('canvas'); e.width = w; e.height = h; const g = e.getContext('2d')!; g.fillStyle = c; g.fillRect(0, 0, w, h); return { e, g } }
export async function preview(name: string, bytes: Uint8Array<ArrayBuffer>): Promise<HTMLCanvasElement> {
  const x = ext(name)
  if (IMG.test(name)) try {
    const url = URL.createObjectURL(new Blob([bytes], x === 'svg' ? { type: 'image/svg+xml' } : {})), i = new Image(); i.src = url; await i.decode(); URL.revokeObjectURL(url)
    const iw = i.naturalWidth || 400, ih = i.naturalHeight || 400, k = 600 / Math.max(iw, ih), w = Math.max(150, iw * k), h = Math.max(150, ih * k), { e, g } = sheet(Math.round(w + 40), Math.round(h + 40)); g.drawImage(i, 20 + (w - iw * k) / 2, 20 + (h - ih * k) / 2, iw * k, ih * k); return e
  } catch { /* drawn as a plain sheet below */ }
  if (x === 'wav' && bytes.length > 100) {
    const { e, g } = sheet(640, 380, '#f3ede2'), v = new DataView(bytes.buffer, bytes.byteOffset), n = (bytes.length - 44) >> 1; g.fillStyle = '#a3195b'
    for (let i = 0; i < 68; i++) { let m = 0; const a = Math.floor((i * n) / 68), z = Math.floor(((i + 1) * n) / 68); for (let k = a; k < z; k += 7) m = Math.max(m, Math.abs(v.getInt16(44 + k * 2, true))); const h = 6 + (m / 32768) * 230; g.beginPath(); g.roundRect(36 + i * 8.4, 170 - h / 2, 4.6, h, 2.3); g.fill() }
    g.fillStyle = '#2a2024'; g.font = font(600, 30); g.fillText(name.replace(/\.\w+$/, ''), 36, 344); return e
  }
  const { e, g } = sheet(480, 620); g.textBaseline = 'top'
  if (x === 'csv' || x === 'tsv') {
    const rows = new TextDecoder().decode(bytes.subarray(0, 4000)).split(/\r?\n/).slice(0, 19).map((r) => r.split(x === 'tsv' ? '\t' : ',')), n = Math.min(4, rows[0].length), w = 432 / n
    rows.forEach((r, j) => { const y = 26 + j * 30; if (!j) { g.fillStyle = '#1f8a4c'; g.fillRect(0, 0, 480, 52) } else { g.fillStyle = '#e3e6e3'; g.fillRect(24, y + 24, 432, 1.5) } g.fillStyle = j ? '#23262c' : '#fff'; g.font = font(j ? 480 : 680, 17); for (let c = 0; c < n; c++) { const t = (r[c] ?? '').slice(0, 14), num = j > 0 && /^[\d.,-]+$/.test(t); g.textAlign = num ? 'right' : 'left'; g.fillText(t, 24 + c * w + (num ? w - 14 : 0), y - (j ? 0 : 8), w - 8) } }); return e
  }
  if (TEXT.test(name)) {
    let y = 36; for (const raw of new TextDecoder().decode(bytes.subarray(0, 3000)).split(/\r?\n/)) {
      const big = raw.startsWith('#') && x === 'md', s = big ? 34 : 18; g.font = font(big ? 680 : 440, s); g.fillStyle = big ? '#14161b' : '#4a4e57'; let line = ''
      for (const word of raw.replace(/^#+ /, '').split(' ')) { const t = line ? `${line} ${word}` : word; if (g.measureText(t).width > 416 && line) { g.fillText(line, 32, y, 416); y += s * 1.45; line = word } else line = t }
      g.fillText(line, 32, y, 416); y += line ? s * 1.5 : 14; if (y > 590) break
    } return e
  }
  g.fillStyle = HUE[x] ?? '#50545e'; g.fillRect(0, 430, 480, 190); g.fillStyle = '#fff'; g.font = font(700, 78); g.fillText((x || 'file').toUpperCase().slice(0, 5), 34, 484, 412); g.fillStyle = '#23262c'; g.font = font(560, 30); name.replace(/\.\w+$/, '').match(/.{1,24}/g)?.slice(0, 4).forEach((l, i) => g.fillText(l, 34, 44 + i * 40, 412)); return e
}
/** The files that are there when you open the page. All of them are real and can be saved. */
export async function samples(): Promise<[string, Uint8Array<ArrayBuffer>][]> {
  const t = (s: string) => new TextEncoder().encode(s), get = async (p: string) => new Uint8Array(await (await fetch(p)).arrayBuffer()), what = ['Candles', 'Honey', 'Mittens', 'Wreaths', 'Pottery', 'Prints', 'Fudge', 'Soap'], who = ['Asha', 'Tom', 'Lena', 'Omar', 'Ruth', 'Kai']
  const csv = 'Stall,Host,Sold,Total\n' + Array.from({ length: 24000 }, (_, i) => `${what[i % 8]},${who[(i * 5) % 6]},${3 + ((i * 7) % 41)},${((3 + ((i * 7) % 41)) * (4 + (i % 8))).toFixed(2)}`).join('\n')
  const notes = '# Winter fair\n\nDoors open at ten on Saturday. Tables go up on Friday evening.\n\nBring the extension leads, the cash tin and the big kettle.\n\nAsha has the keys to the hall. Tom is picking up the tree.\n\n' + Array.from({ length: 160 }, (_, i) => `Stall ${i + 1}: ${what[i % 8].toLowerCase()} with ${who[i % 6]}, table ${1 + (i % 24)}, set up by nine.`).join('\n')
  const rate = 16000, n = rate * 7, wav = new Uint8Array(44 + n * 2), v = new DataView(wav.buffer), tag = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0))); tag(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); tag(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); tag(36, 'data'); v.setUint32(40, n * 2, true)
  const tune = [523, 659, 784, 659, 880, 784, 659, 523, 587, 698, 880, 1047, 784, 523]; for (let i = 0; i < n; i++) { const s = i / rate, k = Math.floor(s * 2), a = s * 2 - k; v.setInt16(44 + i * 2, Math.sin(2 * Math.PI * tune[k % 14] * s) * Math.exp(-a * 3.2) * (0.45 + 0.4 * Math.sin(k * 2.1) ** 2) * 26000, true) }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" width="600" height="800"><rect width="600" height="800" fill="#c8402a"/><g fill="#f6e7c8">${Array.from({ length: 160 }, (_, i) => `<circle cx="${(i * 137) % 600}" cy="${(i * 71) % 520}" r="${2 + (i % 4)}"/>`).join('')}<path d="M300 90 410 270H350L450 420H335V500H265V420H150L250 270H190Z"/></g><g fill="#f6e7c8" font-family="Helvetica,Arial,sans-serif" font-weight="700"><text x="40" y="640" font-size="92">Winter</text><text x="40" y="730" font-size="92">fair</text><text x="560" y="730" font-size="34" text-anchor="end">Sat 10–4</text></g></svg>`
  const [a, b] = await Promise.all([get('/zip/mittens.webp'), get('/zip/postbox.webp')])
  return [['Notes.md', t(notes)], ['Poster.svg', t(svg)], ['Mittens.webp', a], ['Takings.csv', t(csv)], ['Postbox.webp', b], ['Jingle.wav', wav]]
}
