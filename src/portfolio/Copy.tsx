import { CheckIcon, CopySimpleIcon } from '@phosphor-icons/react'
import { useRef, useState } from 'react'
/** Copies text. The icon blurs into a tick, then back. */
export function Copy({ text, label }: { text: string; label: string }) {
  const [state, set] = useState<'' | 'done' | 'failed'>(''), back = useRef(0)
  const copy = async () => { try { await navigator.clipboard.writeText(text); set('done') } catch { set('failed') } clearTimeout(back.current); back.current = window.setTimeout(() => set(''), 1800) }
  return (
    <button className="copy" onClick={copy} data-done={state === 'done' || undefined}>
      <span className="swap" aria-hidden="true"><CopySimpleIcon /><CheckIcon weight="bold" /></span>{label}
      <span className="hush" role="status">{state === 'done' ? 'Copied' : state === 'failed' ? 'Your browser blocked copying. Select the text instead.' : ''}</span>
    </button>
  )
}
