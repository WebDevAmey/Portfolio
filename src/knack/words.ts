/** The parts that are only sums and words, kept apart so they can be tested on their own. */
export const NOW = 18 * 60 + 20
export const clock = (min: number) => { const t = (NOW + Math.round(min / 5) * 5) % 1440, h = Math.floor(t / 60) % 12 || 12, q = t % 60; return { h, q, text: `${h}:${String(q).padStart(2, '0')} PM` } }

export const comma = (n: number) => Math.round(n).toLocaleString('en-US')
/** Every honest way to write an amount, longest first, with the number each one really says. */
export function forms(v: number): { text: string; says: number }[] {
  const K = v / 1e3, M = v / 1e6, out = [{ text: `$${comma(v)}`, says: v }], add = (n: number, d: number, u: 'K' | 'M') => out.push({ text: `$${u === 'K' && d === 0 ? comma(n) : n.toFixed(d)}${u}`, says: +n.toFixed(d) * (u === 'K' ? 1e3 : 1e6) })
  if (v >= 1e6) { add(K, 0, 'K'); add(M, 2, 'M'); add(M, 1, 'M') } else if (v >= 1e5) add(K, 0, 'K'); else { add(K, 1, 'K'); add(K, 0, 'K') }
  return out
}

/** The same request, six times, each one using words the longer one already had. */
export const drafts = [
  { text: 'Hi Tom, I hope you’re doing well! I just wanted to quickly check in and see if you’ve maybe had a chance to look at the contract I sent over last Tuesday. No rush at all, but if possible it would be really great to get it back signed by Friday. Thanks so much in advance!', tone: 'Rambling', reply: 'Looks long. I’ll read it tonight.' },
  { text: 'Hi Tom, I wanted to see if you’ve had a chance to look at the contract I sent Tuesday. No rush, but it would be great to get it back signed by Friday. Thanks!', tone: 'Polite', reply: 'Will do it this week.' },
  { text: 'Hi Tom, had a chance to look at the contract? It would be great to get it back signed by Friday. Thanks!', tone: 'Clear', reply: 'Signed, just sent it back.' },
  { text: 'Hi Tom, can I get the contract back signed by Friday? Thanks!', tone: 'Direct', reply: 'Signed.' },
  { text: 'Tom, contract signed by Friday?', tone: 'Short', reply: 'On it!' },
  { text: 'Contract. Friday.', tone: 'Rude', reply: 'Are you mad at me?' },
]
export const bare = (w: string) => w.toLowerCase().replace(/[^a-z0-9’]/g, '')
/** Which word of the longer text each word of the shorter one is. */
export function follow(a: string[], b: string[]) {
  const n = a.length, k = b.length, t = Array.from({ length: n + 1 }, () => new Array<number>(k + 1).fill(0))
  for (let i = n - 1; i >= 0; i--) for (let j = k - 1; j >= 0; j--) t[i][j] = bare(a[i]) === bare(b[j]) ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1])
  const out = b.map(() => -1); for (let i = 0, j = 0; i < n && j < k;) if (bare(a[i]) === bare(b[j])) { out[j++] = i++ } else if (t[i + 1][j] >= t[i][j + 1]) i++; else j++
  return out
}
