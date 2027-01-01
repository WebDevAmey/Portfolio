const COMMON = ['password', 'qwerty', 'letmein', 'welcome', 'dragon', 'monkey', 'football', 'baseball', 'iloveyou', 'admin', 'login', 'master', 'sunshine', 'princess', 'shadow', 'summer', 'winter', 'secret', 'hello', 'superman', 'batman', 'trustno1', 'starwars', 'computer', 'michael', 'charlie', 'ashley', 'daniel', 'access', 'pass']
const ROWS = ['abcdefghijklmnopqrstuvwxyz', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm', '01234567890']
const WORDS = 'amber anchor apricot autumn badger bamboo barley basil beacon birch bramble bronze butter candle canyon cedar cherry cinder clover cobalt copper coral cotton cricket dahlia denim ember falcon feather fennel fiddle flint forest fossil garnet ginger glacier granite harbor hazel heron hollow honey indigo island ivory jasper juniper kettle lagoon lantern lemon linen lotus lunar magnet mango maple marble meadow mellow mint mosaic nectar nickel nutmeg oasis olive onyx orbit orchid otter paper pebble pepper pigeon planet plum pollen poppy quartz quill raven ribbon river rocket saffron sage sailor salmon sandal scarlet shadow silver sparrow spruce sugar sunset tangerine teapot thistle thunder tiger timber topaz tulip tunnel umber valley velvet violet walnut willow window winter yarrow zephyr zinnia'.split(' ')
const plain = (s: string) => s.toLowerCase().replace(/[@4]/g, 'a').replace(/3/g, 'e').replace(/[1!]/g, 'i').replace(/0/g, 'o').replace(/[$5]/g, 's')
/** Bits an attacker has to guess. Words, runs like 1234 and repeats are worth far less than their length suggests. */
export function bits(pw: string) {
  if (!pw) return 0
  let rest = pw, sum = 0; const low = pw.toLowerCase(), soft = plain(pw)
  const eat = (at: number, n: number, worth: number) => { sum += worth; rest = [...rest].map((c, i) => (i >= at && i < at + n ? '\0' : c)).join('') }
  for (const [list, worth] of [[COMMON, 7], [WORDS, 12.9]] as const) for (const w of [...list].sort((a, b) => b.length - a.length)) for (const text of [low, soft]) { const at = text.indexOf(w); if (at >= 0 && !rest.slice(at, at + w.length).includes('\0')) eat(at, w.length, worth + (pw.slice(at, at + w.length) === w ? 0 : 1.5)) }
  for (let i = 0; i < low.length; i++) for (const row of ROWS) for (let n = low.length - i; n >= 3; n--) { const run = low.slice(i, i + n); if (!rest.slice(i, i + n).includes('\0') && (row.includes(run) || [...row].reverse().join('').includes(run))) { eat(i, n, 6); break } }
  const left = [...rest].filter((c) => c !== '\0'), all = left.join('')
  const pool = (/[a-z]/.test(all) ? 26 : 0) + (/[A-Z]/.test(all) ? 26 : 0) + (/\d/.test(all) ? 10 : 0) + (/[^a-zA-Z0-9]/.test(all) ? 33 : 0)
  left.forEach((c, i) => { sum += c === left[i - 1] ? 1 : Math.log2(pool) })
  return sum
}
/** Guesses a second for one stolen, badly stored database and one rack of graphics cards. */
export const RATE = 1e11
const UNITS: [number, string][] = [[60, 'second'], [3600, 'minute'], [86400, 'hour'], [2.63e6, 'day'], [3.156e7, 'month'], [3.156e9, 'year'], [3.156e13, 'century'], [1.58e17, 'million years'], [Infinity, '']]
/** Time to try half of all the guesses, in the largest unit that fits. */
export function crack(b: number, /** how many hashes one guess costs */ work = 1): { n: number | null; unit: string; level: number } {
  const s = 2 ** (b - 1) / RATE * work, level = Math.min(1, Math.max(0, (b + (b ? Math.log2(work) : 0)) / 75))
  if (!b) return { n: 0, unit: 'seconds', level: 0 }
  if (s < 1) return { n: 0, unit: 'seconds', level }
  const i = UNITS.findIndex(([top]) => s < top); if (i === 8) return { n: null, unit: 'Longer than the Sun has left', level }
  const n = Math.max(1, Math.floor(s / (i ? UNITS[i - 1][0] : 1))), unit = UNITS[i][1]
  return { n, unit: n === 1 || i === 7 ? unit : unit === 'century' ? 'centuries' : `${unit}s`, level }
}
const pick = (n: number) => { const top = 2 ** 32 - (2 ** 32 % n), a = new Uint32Array(1); do crypto.getRandomValues(a); while (a[0] >= top); return a[0] % n }
const ABC = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
/** Sixteen characters drawn fairly from letters and digits: 95 bits, with nothing in it to guess at. */
export const invent = (): string => { const s = Array.from({ length: 16 }, () => ABC[pick(62)]).join(''); return /[a-z]/.test(s) && /[A-Z]/.test(s) && /\d/.test(s) && bits(s) > 90 ? s : invent() }
export const sixDigits = () => Array.from({ length: 6 }, () => pick(10)).join('')
