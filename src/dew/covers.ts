import type { Ctx } from './kit'
const { PI, sin, cos } = Math
const wash = (c: Ctx, stops: [number, string][]) => { const g = c.createLinearGradient(0, 0, 0, 460); for (const [a, b] of stops) g.addColorStop(a, b); c.fillStyle = g; c.fillRect(-20, -20, 500, 500) }
/** Three record covers, drawn. `t` runs only while the song does, so the picture moves with the music and stops with it. */
export const SONGS: { name: string; by: string; long: number; /** `px`, `py`: where you stand, -1 to 1. Near layers move further than far ones. */ draw(c: Ctx, t: number, px?: number, py?: number): void }[] = [
  { name: 'Low Tide', by: 'Marlow Reyes', long: 214, draw(c, t, px = 0, py = 0) {
    wash(c, [[0, '#ffc98f'], [0.5, '#ff7e55'], [1, '#7c1f3f']]); const g = c.createLinearGradient(0, 50, 0, 260); g.addColorStop(0, '#fffbe9'); g.addColorStop(1, '#ffd15e'); c.fillStyle = g; c.beginPath(); c.arc(230 + px * 5, 176 + py * 4, 104 + 3 * sin(t * 2.4), 0, 7); c.fill()
    for (let i = 0; i < 8; i++) { const y = 196 + i * i * 4.4 + i * 9 - py * i * 2, p = t * 0.55 + i * 0.8; c.beginPath(); c.moveTo(-20, 480); for (let x = -20; x <= 480; x += 12) c.lineTo(x, y + sin((x + px * (i + 1) * 9) * 0.011 + p) * (7 + i * 2) + sin(x * 0.023 - p * 1.3) * (3 + i)); c.lineTo(480, 480); c.closePath(); c.fillStyle = `hsl(${14 - i * 5} ${88 - i * 4}% ${60 - i * 6.2}%)`; c.fill() }
  } },
  { name: 'Paper Lanterns', by: 'Isla Moreau', long: 187, draw(c, t, px = 0, py = 0) {
    wash(c, [[0, '#0d3b34'], [0.6, '#0b2c2b'], [1, '#061a1c']])
    for (let k = 0; k < 2; k++) for (let i = 0; i < 4 - k; i++) { const x = 71 + i * 106 + k * 53 - px * (k ? 16 : 5), y = 76 + k * 96 - py * (k ? 9 : 3) + sin(t * 0.9 + i * 1.3 + k) * 8, r = 42 + 2 * sin(t * 2.2 + i); const g = c.createRadialGradient(x, y + 8, 2, x, y, r); g.addColorStop(0, '#fff3c4'); g.addColorStop(0.55, '#ffbf4d'); g.addColorStop(1, k ? '#e2571f' : '#f2802b'); c.fillStyle = '#04211f'; c.fillRect(x - 0.75, -20, 1.5, y); c.fillStyle = g; c.beginPath(); c.ellipse(x, y, r, r * 0.86, 0, 0, 7); c.fill(); c.strokeStyle = 'rgb(150 52 10 / .28)'; c.lineWidth = 1.5; for (const q of [0.36, 0.74]) { c.beginPath(); c.ellipse(x, y, r * q, r * 0.86, 0, 0, 7); c.stroke() } c.fillStyle = '#7a2410'; for (const q of [-1, 1]) { c.beginPath(); c.roundRect(x - 11, y + q * r * 0.86 - 3.5, 22, 7, 2.5); c.fill() } }
  } },
  { name: 'Northbound', by: 'Theo Lind', long: 243, draw(c, t, px = 0, py = 0) {
    wash(c, [[0, '#f3e7da'], [0.55, '#e9b9a4'], [1, '#5a2338']])
    for (let i = 11; i >= 0; i--) { const r = 34 + i * 27 + 2.5 * sin(t * 2.4 - i * 0.5); c.beginPath(); c.arc(230 + cos(t * 0.25) * i * 1.5 + px * (8 - i) * 5, 300 + py * (8 - i) * 1.5, r, PI, 2 * PI); c.lineWidth = 15; c.strokeStyle = `hsl(${350 - i * 3} ${64 - i * 2}% ${26 + i * 4.6}%)`; c.stroke() }
    const g = c.createLinearGradient(0, 296, 0, 460); g.addColorStop(0, '#7d2f44'); g.addColorStop(1, '#2d0f20'); c.fillStyle = g; c.fillRect(-20, 298, 500, 200)
  } },
]
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
