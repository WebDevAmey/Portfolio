import { type Repeat } from './time'

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const FULL = DAYS.join('|'), SHORT = 'sun|mon|tues?|wed|thurs?|fri|sat'
const PARTS: Record<string, [number, 'am' | 'pm']> = { morning: [8, 'am'], afternoon: [14, 'pm'], evening: [18, 'pm'], night: [21, 'pm'], tonight: [20, 'pm'] }

export type Read = { at?: Date; repeat?: Repeat; spans: [number, number][]; title: string }

/** Finds the time in a sentence like "call mum friday at 6". What is left over is the title. `dial` is the time of day to keep when only a day is named. */
export function read(text: string, now: Date, dial = { h: 8, m: 0 }): Read {
  const spans: [number, number][] = []
  const take = (re: RegExp) => {
    const m = re.exec(text)
    if (!m || spans.some(([a, b]) => m.index < b && m.index + m[0].length > a)) return null
    spans.push([m.index, m.index + m[0].length]); return m
  }
  const done = (at?: Date, repeat?: Repeat): Read => {
    spans.sort((a, b) => a[0] - b[0])
    let title = '', i = 0
    for (const [a, b] of spans) { title += text.slice(i, a) + ' '; i = b }
    return { at, repeat, spans, title: (title + text.slice(i)).replace(/\s+/g, ' ').replace(/^[\s,]+|[\s,]+$/g, '') }
  }

  // how long from now
  const half = take(/\bin (half an hour|an hour|a minute)\b/i)
  if (half) return done(new Date(+now + (/half/i.test(half[1]) ? 30 : /hour/i.test(half[1]) ? 60 : 1) * 6e4))
  const d = take(/\bin (?=\d)(?:(\d+(?:\.\d+)?) ?(?:h|hrs?|hours?)\b ?)?(?:(?:and )?(\d+) ?(?:m|mins?|minutes?)\b ?)?(?:(?:and )?(\d+) ?(?:s|secs?|seconds?)\b)?/i)
  if (d && (d[1] || d[2] || d[3])) return done(new Date(+now + (+(d[1] ?? 0) * 3600 + +(d[2] ?? 0) * 60 + +(d[3] ?? 0)) * 1000))
  if (d) spans.pop()

  let repeat: Repeat | undefined, part: string | undefined, dow = -1, date: Date | undefined, off: number | undefined
  const every = take(new RegExp(`\\b(?:every ?day|daily|(?:on |every )?weekdays?|every (morning|afternoon|evening|night|${FULL}|${SHORT}))\\b`, 'i'))
  if (every) {
    const w = every[1]?.toLowerCase()
    if (/weekday/i.test(every[0])) repeat = 'weekdays'
    else if (w && !(w in PARTS)) { repeat = 'weekly'; dow = DAYS.findIndex((x) => x.startsWith(w.slice(0, 3))) }
    else { repeat = 'daily'; part = w }
  }
  const rel = take(/\b(today|tonight|tomorrow|tmrw?)\b/i)?.[1].toLowerCase()
  if (rel) { off = rel.startsWith('to') && rel !== 'tomorrow' ? 0 : 1; if (rel === 'tonight') part = rel }
  else if (dow < 0) {
    const m = take(new RegExp(`\\b(?:(?:on|next|this) )?(${FULL})\\b`, 'i')) ?? take(new RegExp(`\\b(?:on|next|this) (${SHORT})\\b`, 'i'))
    if (m) dow = DAYS.findIndex((x) => x.startsWith(m[1].toLowerCase().slice(0, 3)))
    else {
      const names = MONTHS.join('|')
      const a = take(new RegExp(`\\b(?:on )?(${names})[a-z]* (\\d{1,2})(?:st|nd|rd|th)?\\b`, 'i')), b = a ? null : take(new RegExp(`\\b(?:on )?(\\d{1,2})(?:st|nd|rd|th)? (${names})[a-z]*\\b`, 'i'))
      if (a || b) {
        const mo = MONTHS.indexOf((a ? a[1] : b![2]).toLowerCase()), n = +(a ? a[2] : b![1])
        date = new Date(now.getFullYear(), mo, n)
        if (+date < +now - 864e5) date.setFullYear(date.getFullYear() + 1)
      }
    }
  }
  const p = take(/\b(?:in the |this )?(morning|afternoon|evening)\b/i)?.[1].toLowerCase()
  if (p) { part = p; if (/this/i.test(text) && off === undefined && dow < 0) off = 0 }

  let h: number | undefined, m = 0
  const word = take(/\b(?:at )?(noon|midday|midnight)\b/i)?.[1].toLowerCase()
  if (word) h = word === 'midnight' ? 24 : 12
  else {
    const t = take(/\b(?:at|by) (\d{1,2})(?:[:.](\d{2}))? ?(am|pm)?\b/i) ?? take(/\b(\d{1,2})(?:[:.](\d{2}))? ?(am|pm)\b/i) ?? take(/\b(\d{1,2}):(\d{2})\b/)
    if (t && +t[1] < 24 && +(t[2] ?? 0) < 60) {
      h = +t[1]; m = +(t[2] ?? 0)
      const half = t[3]?.toLowerCase() ?? (part && PARTS[part][1])
      if (half && h <= 12) h = (h % 12) + (half === 'pm' ? 12 : 0)
      else if (h >= 1 && h <= 6 && t[1].length === 1) h += 12 // nobody means six in the morning by "at 6"
    } else if (t) spans.pop()
    if (h === undefined && part) h = PARTS[part][0]
  }
  if (h === undefined && off === undefined && dow < 0 && !date && !repeat) return done()

  const hh = h ?? dial.h, mm = h === undefined ? dial.m : m
  const at = date ?? new Date(now.getFullYear(), now.getMonth(), now.getDate() + (off ?? 0))
  if (dow >= 0) at.setDate(at.getDate() + ((dow - now.getDay() + 7) % 7))
  at.setHours(hh, mm, 0, 0)
  if (+at <= +now) at.setDate(at.getDate() + (dow >= 0 ? 7 : 1))
  if (repeat === 'weekdays') while (at.getDay() % 6 === 0) at.setDate(at.getDate() + 1)
  return done(at, repeat)
}
