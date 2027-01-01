/** The colours, in the order they sit on the button. `thread` is the same colour as numbers, for the silk. The page colours live in tones.css. */
type Rgb = readonly [number, number, number]
export type Tone = { id: string; name: string; slice: string; thread: Rgb }
export const tones: Tone[] = [
  { id: 'tomato', name: 'Red', slice: '#ff3126', thread: [255, 49, 38] },
  { id: 'mango', name: 'Orange', slice: '#ff8800', thread: [255, 136, 0] },
  { id: 'lemon', name: 'Yellow', slice: '#ffd60a', thread: [255, 214, 10] },
  { id: 'basil', name: 'Green', slice: '#16c746', thread: [22, 199, 70] },
  { id: 'mint', name: 'Teal', slice: '#00d1c4', thread: [0, 209, 196] },
  { id: 'sky', name: 'Blue', slice: '#0a84ff', thread: [10, 132, 255] },
  { id: 'grape', name: 'Purple', slice: '#8b3dff', thread: [139, 61, 255] },
  { id: 'berry', name: 'Pink', slice: '#ff2d92', thread: [255, 45, 146] },
]
export const tone = (id?: string | null) => tones.find((t) => t.id === id)
export const STEP = 360 / tones.length
/** Which slice sits under the pointer when the wheel is turned by `deg`. */
export const under = (deg: number) => (((Math.round(-deg / STEP) % tones.length) + tones.length) % tones.length)
/** Turns forward at least `turns` times and stops somewhere inside slice `i`. `off` runs from -1 to 1, edge to edge. */
export const landing = (from: number, i: number, turns: number, off: number) => {
  const to = -i * STEP + off * STEP * 0.36, least = from + turns * 360; return to + Math.ceil((least - to) / 360) * 360
}
