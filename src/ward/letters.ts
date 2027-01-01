/** Letters of three by five dots. Each digit is one row, read as three bits. */
const SET: Record<string, string> = { a: '25755', b: '65656', c: '34443', d: '65556', e: '74647', f: '74644', g: '34553', h: '55755', i: '72227', j: '11152', k: '55655', l: '44447', m: '57755', n: '65555', o: '25552', p: '65644', q: '25563', r: '65655', s: '34216', t: '72222', u: '55557', v: '55552', w: '55775', x: '55255', y: '55222', z: '71247', 0: '75557', 1: '26227', 2: '61247', 3: '61216', 4: '55711', 5: '74616', 6: '34652', 7: '71122', 8: '25252', 9: '25316', '.': '00002', '-': '00700', _: '00007', '!': '22202', '@': '75743', '#': '57575', $: '36763', '&': '25257', '+': '02720', '=': '07070', '/': '11244', ' ': '00000', '•': '00200' }
export const dotAt = (c: string, x: number, y: number) => x >= 0 && x < 3 && y >= 0 && y < 5 && !!((+(SET[c.toLowerCase()] ?? '61202')[y] >> (2 - x)) & 1)
/** How many columns a word takes, with one empty column after each letter. */
export const wide = (s: string) => Math.max(0, s.length * 4 - 1)
export const wordAt = (s: string, x: number, y: number) => { const i = Math.floor(x / 4); return i >= 0 && i < s.length && dotAt(s[i], x - i * 4, y) }
