import { useEffect, useRef, useState } from 'react'
import { email } from './content'

/** The mail and tick from my own Glazed Icons (MIT, glyphs by Tabler), with the tile in the colour the site is wearing. */
const Glazed = ({ id, children }: { id: string; children: React.ReactNode }) => (
  <svg className="glazed" viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id={`${id}-f`} x1="16" y1="0" x2="16" y2="32" gradientUnits="userSpaceOnUse"><stop className="hi" /><stop className="lo" offset="1" /></linearGradient>
      <linearGradient id={`${id}-g`} x1="16" y1="0" x2="16" y2="18" gradientUnits="userSpaceOnUse"><stop stopColor="#fff" stopOpacity=".252" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
      <linearGradient id={`${id}-r`} x1="16" y1="1" x2="16" y2="31" gradientUnits="userSpaceOnUse"><stop stopColor="#fff" stopOpacity=".42" /><stop offset=".5" stopColor="#fff" stopOpacity=".112" /><stop offset="1" stopColor="#fff" stopOpacity=".196" /></linearGradient>
    </defs>
    <rect width="32" height="32" rx="8" fill={`url(#${id}-f)`} /><rect width="32" height="32" rx="8" fill={`url(#${id}-g)`} /><rect x="1.5" y="1.5" width="29" height="29" rx="6.5" stroke={`url(#${id}-r)`} /><rect x=".5" y=".5" width="31" height="31" rx="7.5" stroke="#000" strokeOpacity=".1" />
    <g transform="translate(7.5 7.5) scale(.7083)">{children}</g>
  </svg>
)
const mail = <g fill="#fff"><path d="M22 7.535v9.465a3 3 0 0 1 -2.824 2.995l-.176 .005h-14a3 3 0 0 1 -2.995 -2.824l-.005 -.176v-9.465l9.445 6.297l.116 .066a1 1 0 0 0 .878 0l.116 -.066l9.445 -6.297z" /><path d="M19 4c1.08 0 2.027 .57 2.555 1.427l-9.555 6.37l-9.555 -6.37a2.999 2.999 0 0 1 2.354 -1.42l.201 -.007h14z" /></g>
const tick = <path d="M5 12l5 5l10 -10" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
const faces = [[false, mail, 'Get my email'], [true, tick, 'Email copied']] as const
/** Copies the email address, and says so on the button itself. */
export function GetEmail() {
  const [copied, setCopied] = useState(false), [failed, setFailed] = useState(false), back = useRef(0)
  useEffect(() => () => clearTimeout(back.current), [])
  const copy = async () => { try { await navigator.clipboard.writeText(email); setFailed(false); setCopied(true); clearTimeout(back.current); back.current = window.setTimeout(() => setCopied(false), 2400) } catch { setFailed(true) } }
  return (
    <>
      <button className="act" onClick={() => void copy()}>{faces.map(([on, art, text]) => <span key={text} aria-hidden={copied !== on}><Glazed id={on ? 'gz-tick' : 'gz-mail'}>{art}</Glazed>{text}</span>)}</button>
      <p className="note after" role="status" hidden={!failed}>{failed && `Your browser blocked copying. The address is ${email}`}</p>
      <p className="hush" role="status">{copied ? 'Email address copied' : ''}</p>
    </>
  )
}
