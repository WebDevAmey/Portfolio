import { expect, test } from 'vitest'
import { read } from './words'
const now = new Date(2026, 11, 25, 10, 0) // Friday
const at = (s: string) => { const r = read(s, now); return [r.at && `${r.at.getMonth() + 1}/${r.at.getDate()} ${r.at.getHours()}:${String(r.at.getMinutes()).padStart(2, '0')}`, r.repeat, r.title] }
test.each([
  ['bread out in 20 min', '12/25 10:20', undefined, 'bread out'],
  ['in 1h 30m tea', '12/25 11:30', undefined, 'tea'],
  ['stretch in half an hour', '12/25 10:30', undefined, 'stretch'],
  ['call mum sunday at 6', '12/27 18:00', undefined, 'call mum'],
  ['gym every weekday 7am', '12/28 7:00', 'weekdays', 'gym'],
  ['water plants every tue at 9', '12/29 9:00', 'weekly', 'water plants'],
  ['tomorrow 7:15 wake up', '12/26 7:15', undefined, 'wake up'],
  ['movie tonight at 9', '12/25 21:00', undefined, 'movie'],
  ['dentist jan 5 at 2:30pm', '1/5 14:30', undefined, 'dentist'],
  ['lunch at noon', '12/25 12:00', undefined, 'lunch'],
  ['pills every day at 9am', '12/26 9:00', 'daily', 'pills'],
  ['run tomorrow morning', '12/26 8:00', undefined, 'run'],
  ['call the gallery', undefined, undefined, 'call the gallery'],
  ['buy sun cream', undefined, undefined, 'buy sun cream'],
  ['book table for 2', undefined, undefined, 'book table for 2'],
])('%s', (s, when, repeat, title) => { expect(at(s)).toEqual([when, repeat, title]) })
