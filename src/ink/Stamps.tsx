const holes: [number, number][] = []
for (let i = 0; i <= 8; i++) holes.push([i * 8, 0], [i * 8, 78])
for (let i = 1; i <= 9; i++) holes.push([0, i * 7.8], [64, i * 7.8])

export const stamps = [
  { name: 'Moonrise', bg: '#1f2f5f', art: <><circle cx="32" cy="30" r="11" fill="#f0e2bd" /><circle cx="36.5" cy="27.5" r="9.6" fill="#1f2f5f" /><path d="M8 52c8-7 14-7 22-1s15 5 26-3v18H8Z" fill="#4a5f9c" /><path d="M8 59c10-5 18-3 26 0s14 1 22-2v9H8Z" fill="#12204a" /><path d="M15 18h.1M49 40h.1M20 38h.1M47 15h.1" stroke="#f0e2bd" strokeWidth="1.8" strokeLinecap="round" /></> },
  { name: 'Lighthouse', bg: '#b5802f', art: <><path d="M8 28 27 25v5L8 36ZM56 25l-19 0v5l19 5Z" fill="#f6deA0" opacity=".75" /><path d="M28 32h8l3 28H25Z" fill="#fbf3df" /><path d="M27.4 39h9.3l.7 7H26.6ZM26 52h12.2l.6 6H25.4Z" fill="#8a1c2c" /><path d="M27 23h10v9H27ZM26 23l6-6 6 6Z" fill="#5e2a12" /><path d="M8 60c6-3 10-3 16 0s10 3 16 0 10-3 16 0v6H8Z" fill="#6b3f14" /></> },
  { name: 'Fern', bg: '#5c1f4a', art: <><path d="M22 66C25 46 32 28 46 15" fill="none" stroke="#e9c4d9" strokeWidth="1.8" strokeLinecap="round" />{[0, 1, 2, 3, 4, 5].map((i) => { const x = 24 + i * 3.5, y = 57 - i * 7.6, r = 11 - i * 1.2; return <g key={i} fill="#e9c4d9"><path d={`M${x} ${y}q${-r * 0.9} ${-r * 0.1} ${-r} ${-r * 0.75}q${r * 0.9} ${-r * 0.1} ${r} ${r * 0.75}`} /><path d={`M${x} ${y}q${r * 0.3} ${-r * 0.7} ${r * 1.2} ${-r * 0.45}q${-r * 0.3} ${r * 0.7} ${-r * 1.2} ${r * 0.45}`} /></g> })}</> },
]

export function Stamp({ i }: { i: number }) {
  const s = stamps[i], id = `stamp-${i}`
  return (
    <svg viewBox="0 0 64 78" aria-hidden="true">
      <mask id={id}><rect width="64" height="78" fill="#fff" />{holes.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2.3" fill="#000" />)}</mask>
      <g mask={`url(#${id})`}><rect width="64" height="78" fill="#fbf8f0" /><rect x="7" y="7" width="50" height="64" fill={s.bg} /><svg x="7" y="7" width="50" height="59" viewBox="7 7 50 59">{s.art}</svg><text x="32" y="69" textAnchor="middle" fontSize="4.6" fontWeight="650" letterSpacing="1.4" fill="#fff" opacity=".85">POSTAGE</text></g>
    </svg>
  )
}
