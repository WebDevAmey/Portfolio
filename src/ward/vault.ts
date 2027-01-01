const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
/** Sealed copies of one message, written one after another as letters. `parts` holds what is needed to open each. */
export type Box = { key: CryptoKey; text: string; parts: { iv: Uint8Array<ArrayBuffer>; from: number; to: number }[] }
/** Really encrypted with AES-GCM, with a key that never leaves this page. Repeated until it fills the space. */
export async function seal(text: string, room: number): Promise<Box> {
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']), parts: Box['parts'] = []; let out = ''
  while (out.length < room) { const iv = crypto.getRandomValues(new Uint8Array(12)), b = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(text))), s = btoa(String.fromCharCode(...b)).replace(/=/g, ''); parts.push({ iv, from: out.length, to: out.length + s.length }); out += s }
  return { key, text: out, parts }
}
/** Flips one bit of one letter. */
export const tamper = (code: string, i: number) => code.slice(0, i) + ABC[ABC.indexOf(code[i]) ^ 32] + code.slice(i + 1)
/** Opens every copy. A single changed bit makes the seal wrong, and then there is nothing to read: null. */
export async function open(box: Box, code: string): Promise<string | null> {
  try { let text = ''; for (const { iv, from, to } of box.parts) text = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, box.key, Uint8Array.from(atob(code.slice(from, to)), (c) => c.charCodeAt(0)))); return text } catch { return null }
}
