export type Role = 'edit' | 'view'
export type Person = { email: string; name: string; hue: number }
export type Access = { person: Person; role: Role; state: 'owner' | 'member' | 'invited' | 'joined' }

export const ROLE: Record<Role, string> = { edit: 'Can edit', view: 'Can view' }

/** Light and body of each avatar colour. */
export const HUES = [
  ['#ffab7a', '#fb3d1c'], ['#94bcff', '#2756f5'], ['#ffe48f', '#ff9a0d'], ['#ffb8d3', '#ee2f78'],
  ['#8df0bd', '#09a164'], ['#93e9f2', '#0a8fb5'], ['#ffd0a8', '#c65312'],
] as const

const EMAIL = /[^\s<>,;"']+@[^\s<>,;"']+\.[^\s<>,;"'.]{2,}/
export const domain = (email: string) => email.split('@')[1]?.toLowerCase() ?? ''
export const first = (p: Person) => p.name.split(' ')[0]

export function fromEmail(raw: string, name?: string): Person {
  const email = raw.toLowerCase()
  const guess = email.split('@')[0].split(/[._+-]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ')
  let h = 7
  for (const c of email) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return { email, name: name?.trim() || guess || email, hue: h % HUES.length }
}

/** Resolve one typed entry: an email, `Name <email>`, or the full name of someone we know. */
export function resolve(text: string, known: Person[]): Person | null {
  const t = text.trim(), hit = t.match(EMAIL)?.[0]
  if (hit) {
    const name = t.slice(0, t.indexOf(hit)).replace(/[<"']/g, '').trim()
    return known.find((p) => p.email === hit.toLowerCase()) ?? fromEmail(hit, name)
  }
  return known.find((p) => p.name.toLowerCase() === t.toLowerCase()) ?? null
}

export type Piece = { text: string; person: Person | null }
/** Read a pasted list. Separators are commas, semicolons or new lines; bare emails may also be split by spaces. */
export function read(text: string, known: Person[]): Piece[] {
  return text.split(/[,;\n\t]+/).map((s) => s.trim()).filter(Boolean)
    .flatMap((s) => { const w = s.split(/\s+/); return w.length > 1 && w.every((x) => EMAIL.test(x)) ? w : [s] })
    .map((s) => ({ text: s, person: resolve(s, known) }))
}

export function search(q: string, known: Person[]) {
  const s = q.trim().toLowerCase()
  if (!s) return []
  return known.filter((p) => p.email.startsWith(s) || p.name.toLowerCase().split(' ').some((w) => w.startsWith(s)) || p.name.toLowerCase().startsWith(s))
}
