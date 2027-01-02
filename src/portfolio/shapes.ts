import { fit, measure, type Line } from './path'
type Box = [number, number, number, number]
/** Every drawing is one unbroken stroke that finishes where the needle has room to point. */
const art: Record<string, [string, Box, number?]> = {
  hello: ['M24 192C60 172 100 112 102 60C103 20 78 18 72 52C64 98 62 150 58 202C64 152 80 104 106 104C132 104 118 158 116 182C115 206 138 208 158 188C186 162 216 150 214 124C212 98 174 98 172 148C172 202 218 212 244 182C274 146 298 98 298 54C298 14 268 14 264 56C260 100 256 150 260 176C264 210 294 208 312 182C342 144 362 98 362 54C362 14 332 14 328 56C324 100 320 150 324 176C328 210 362 212 384 176C394 128 416 102 446 106C486 112 486 202 440 205C394 206 390 126 436 107C462 128 496 124 530 104C556 90 578 78 604 64', [19, 14, 650, 200], 3],
  name: ['M118 118C98 88 44 98 38 150C34 196 68 212 92 186C108 168 114 138 117 114C119 96 135 96 134 114C131 142 118 202 144 202C164 202 176 146 183 115C187 97 202 98 200 115C197 142 189 172 187 189C186 206 201 207 203 190C207 158 216 104 238 104C258 104 246 160 243 189C242 206 257 207 259 190C263 158 272 104 294 104C316 104 303 160 305 184C306 208 330 204 348 184C372 160 408 146 406 118C404 92 362 98 359 150C357 204 404 214 434 180C448 162 453 132 457 115C461 97 476 98 474 115C469 146 456 202 484 202C510 202 524 150 529 115C533 97 548 98 546 115C540 176 530 240 510 278C491 314 450 304 460 270C470 238 534 222 604 168', [33, 92, 640, 222], 4],
  hoveraui: ['M196 178L102 178A58 58 0 0 1 102 62L298 62A58 58 0 0 1 298 178L276 179C264 172 236 146 222 133L222 264L252 235L276 286L301 274L279 226L322 223C330 222 328 216 318 208', [42, 58, 360, 232], 9],
  'flight-deck': ['M50 250L50 96A24 24 0 0 1 98 96L98 226A24 24 0 0 0 146 226L146 66A24 24 0 0 1 194 66L194 238A24 24 0 0 0 242 238L242 80A24 24 0 0 1 290 80L290 206C290 246 326 250 352 214', [46, 38, 360, 228], 2],
  textlab: ['M322 262C262 226 186 134 164 96C144 58 164 24 200 24C238 24 250 62 228 92C200 128 116 142 114 206C113 256 164 276 206 262C256 244 292 196 306 142', [110, 20, 250, 250], 2],
  glazed: ['M200 84C205 130 220 145 264 150C220 155 205 170 200 216C195 170 180 155 136 150C180 145 195 130 199 88C200 60 206 32 236 31C306 32 320 50 320 150C320 250 300 270 200 270C100 270 80 250 80 150C80 50 96 30 176 31', [76, 26, 260, 250], 16],
  researchgraph: ['M238 192A88 88 0 1 1 250 177L238 192L304 262', [84, 38, 320, 236], 2],
  minikv: ['M90 86C90 48 310 48 310 86C310 124 90 124 90 86L90 166C90 204 310 204 310 166C310 204 90 204 90 166L90 246C90 284 310 284 310 246L310 150', [86, 54, 320, 224], 2],
}
/** All drawings stand on the left edge of the column, like the text below them. */
export const draw = (id: string, needle: number) => (w: number, h: number): Line => id === 'wave' ? taut(w, h, needle) : fit(art[id][0], art[id][1], w, h, art[id][2], 0)

/** Hangs from the top of the window, then turns to point at `y`. With no room beside the text it just hangs, and the needle points down. */
export const plumb = (x: number, y: number, to: number | null): Line => {
  const p = [x, -160], r = 22, foot = to === null ? y : y - r
  for (let k = 1; k <= 60; k++) p.push(x, -160 + ((foot + 160) * k) / 60)
  if (to !== null) { for (let k = 1; k <= 14; k++) { const a = (k / 14) * Math.PI * 0.5; p.push(x + r - r * Math.cos(a), foot + r * Math.sin(a)) } p.push(Math.max(to, x + r + 1), y) }
  return measure(new Float32Array(p))
}
/** The line you sign on, pulled straight. */
export const taut = (w: number, h: number, needle: number): Line => measure(new Float32Array(Array.from({ length: 41 }, (_, k) => [((w - needle) * k) / 40, h / 2]).flat()))

/** Before the page opens, the thread waits off the left edge. */
export const offstage = (w: number, h: number): Line => measure(new Float32Array([-w * 1.6 - 600, h * 0.7, -w * 0.9 - 500, h * 0.66, -w * 0.25 - 260, h * 0.62]))
