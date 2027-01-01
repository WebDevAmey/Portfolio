export type Photo = { id: string; place: string; when: string; alt: string; at?: string }
/** The camera roll, oldest first. The two dogs are what you want to show; what comes right after them is not. */
export const roll: Photo[] = [
  { id: 'fish', place: 'Porto', when: 'Thursday 13:02', alt: 'a tiled shop front' },
  { id: 'disco', place: 'Porto', when: 'Friday 00:48', alt: 'a mirror ball' },
  { id: 'party', place: 'Porto', when: 'Friday 02:16', alt: 'people dancing, blurred' },
  { id: 'tram', place: 'Lisbon', when: 'Friday 16:20', alt: 'a yellow tram on a steep street', at: '30% 50%' },
  { id: 'lunch', place: 'Nazaré', when: 'Saturday 13:31', alt: 'grilled sardines and potatoes', at: '40% 50%' },
  { id: 'bay', place: 'Nazaré', when: 'Saturday 15:07', alt: 'a bay with small boats' },
  { id: 'dog1', place: 'Nazaré', when: 'Saturday 17:42', alt: 'a dachshund on the rocks', at: '34% 50%' },
  { id: 'dog2', place: 'Nazaré', when: 'Saturday 17:43', alt: 'the same dachshund with a stick', at: '42% 50%' },
  { id: 'tattoo', place: 'Lisbon', when: 'Sunday 12:10', alt: 'a forearm with a new arrow tattoo' },
  { id: 'needle', place: 'Lisbon', when: 'Sunday 11:26', alt: 'a tattoo artist at work', at: '30% 50%' },
  { id: 'dance', place: 'Lisbon', when: 'Sunday 23:54', alt: 'friends in a club' },
  { id: 'beer', place: 'Lisbon', when: 'Monday 14:15', alt: 'beer and fries' },
  { id: 'night', place: 'Lisbon', when: 'Monday 20:33', alt: 'a tram at dusk' },
]
/** What is waiting behind the last photo, each time they pull. */
const words = ['That’s all.', 'Still all.', 'Mum.', 'Mum, please.', 'Give it back.']
export const wall = (tries: number) => words[Math.min(tries, words.length - 1)]
export const photos = (n: number) => `${n} photo${n === 1 ? '' : 's'}`
export const times = (n: number) => n === 0 ? 'Never' : n === 1 ? 'Once' : n === 2 ? 'Twice' : `${n} times`
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
/** How much of photo i is inside the range from a to b, 0 to 1. */
export const inside = (i: number, a: number, b: number) => Math.max(0, Math.min(i + 1, b) - Math.max(i, a))
/** The photo just past the side they pulled hardest on, or -1 when they never pulled or nothing is there. */
export function nearest(left: number, right: number, a: number, b: number) { if (!left && !right) return -1; const i = right >= left ? b : a - 1; if (i >= 0 && i < roll.length) return i; const j = right >= left && left ? a - 1 : left > right && right ? b : -1; return j >= 0 && j < roll.length ? j : -1 }
