export type Species = 'poppy' | 'camellia' | 'marigold' | 'cornflower'
type Rgb = [number, number, number]
const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Rgb

/** deep = throat of the petal, mid = body, tip = where light comes through. */
const make = (name: string, deep: string, mid: string, tip: string, core: string, pollen: string) => ({
  name,
  css: { deep, mid, tip },
  gl: { deep: rgb(deep), mid: rgb(mid), tip: rgb(tip), core: rgb(core), pollen: rgb(pollen) },
})

export const SPECIES: Record<Species, ReturnType<typeof make>> = {
  poppy: make('Poppy', '#a80a22', '#ff3d1f', '#ffa27a', '#2b0a12', '#ffd589'),
  camellia: make('Camellia', '#a30f50', '#f4458a', '#ffc0d6', '#c9761a', '#ffe38f'),
  marigold: make('Marigold', '#cf4a00', '#ffa012', '#ffe48a', '#7d2c05', '#ffc861'),
  cornflower: make('Cornflower', '#1c2296', '#3c68fb', '#b0d6ff', '#c98a10', '#fff0a8'),
}
export const SPECIES_KEYS = Object.keys(SPECIES) as Species[]
