import { create } from 'zustand'

/** `via` is the city in between: traffic enters the tunnel at home, hops once, and comes out at the city you chose. */
export type City = { id: string; name: string; lat: number; lon: number; ip: string; ms: number; via: [lat: number, lon: number] }
export const HOME = { name: 'Mumbai', lat: 19.1, lon: 72.9, ip: '103.21.58.14' }
export const CITIES: City[] = [
  { id: 'zurich', name: 'Zürich', lat: 47.4, lon: 8.5, ip: '185.12.64.9', ms: 118, via: [25.2, 55.3] },
  { id: 'reykjavik', name: 'Reykjavík', lat: 64.1, lon: -21.9, ip: '82.221.107.3', ms: 164, via: [50.1, 8.7] },
  { id: 'tokyo', name: 'Tokyo', lat: 35.7, lon: 139.7, ip: '45.76.201.88', ms: 126, via: [1.35, 103.8] },
  { id: 'nairobi', name: 'Nairobi', lat: -1.3, lon: 36.8, ip: '41.90.12.77', ms: 92, via: [23.6, 58.4] },
  { id: 'sydney', name: 'Sydney', lat: -33.9, lon: 151.2, ip: '103.86.98.40', ms: 152, via: [1.35, 103.8] },
]
export const cityOf = (id: string) => CITIES.find((c) => c.id === id)!

export type Port = { port: number; name: string; /** share of its traffic that is hostile */ bad: number }
export const PORTS: Port[] = [
  { port: 443, name: 'Web', bad: 0 },
  { port: 22, name: 'Remote shell', bad: 0.85 },
  { port: 53, name: 'Name lookup', bad: 0 },
  { port: 3389, name: 'Remote desktop', bad: 0.92 },
]
export type Device = { id: string; name: string; kind: 'mac' | 'phone' | 'tablet' | 'stranger'; how: string }
const MAC: Device = { id: 'mac', name: 'This Mac', kind: 'mac', how: 'Password' }, PAD: Device = { id: 'pad', name: 'iPad', kind: 'tablet', how: 'Password' }
export const PHONE: Device = { id: 'phone', name: 'iPhone', kind: 'phone', how: 'Text code' }
const STRANGER: Device = { id: 'stranger', name: 'Unknown', kind: 'stranger', how: 'Port 3389' }
/** Hostile requests that must slip through remote desktop before someone is in. */
export const BREAK_IN = 5

type Guard = {
  vpn: boolean; city: string; open: number[]; blocked: number; leaked: number; devices: Device[]; finger: boolean; face: boolean
  setVpn: (on: boolean) => void; go: (city: string) => void; flip: (port: number) => void; block: () => void; leak: (port: number) => void
  join: (d: Device) => void; cut: (id: string) => void; setFinger: (on: boolean) => void; setFace: (on: boolean) => void
}
/** One account behind all nine cards, so a change in one shows in the others. */
export const useGuard = create<Guard>((set) => ({
  vpn: false, city: 'zurich', open: [443, 53, 3389], blocked: 1284, leaked: 0, devices: [MAC, PAD, STRANGER], finger: false, face: false,
  setVpn: (vpn) => set({ vpn }),
  go: (city) => set({ city, vpn: true }),
  flip: (port) => set((s) => ({ open: s.open.includes(port) ? s.open.filter((p) => p !== port) : [...s.open, port], leaked: port === 3389 ? 0 : s.leaked })),
  block: () => set((s) => ({ blocked: s.blocked + 1 })),
  // An open door with nobody watching it: after a few hostile requests, a stranger is signed in.
  leak: (port) => set((s) => { if (port !== 3389 || !s.open.includes(port) || s.devices.some((d) => d.id === 'stranger')) return s; const leaked = s.leaked + 1; return leaked >= BREAK_IN ? { leaked: 0, devices: [...s.devices, STRANGER] } : { leaked } }),
  join: (d) => set((s) => (s.devices.some((x) => x.id === d.id) ? s : { devices: [...s.devices.filter((x) => x.id !== 'stranger'), d, ...s.devices.filter((x) => x.id === 'stranger')] })),
  cut: (id) => set((s) => ({ devices: s.devices.filter((d) => d.id !== id), leaked: 0 })),
  setFinger: (finger) => set({ finger }),
  setFace: (face) => set({ face }),
}))
/** What a device used to sign in, given what has been set up since. */
export const howOf = (d: Device, s: { finger: boolean; face: boolean }) => (d.id === 'mac' && s.finger ? 'Touch ID' : d.id === 'phone' && s.face ? 'Face ID' : d.how)
