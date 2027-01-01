import { useEffect, useRef, useState } from 'react'
import { mount } from './mount'
import type { Kind } from './types'
/** A button drawn by its material. The label stays real text, so it reads and works like any other button. */
export function TouchButton({ kind }: { kind: Kind }) {
  const b = useRef<HTMLButtonElement>(null), c = useRef<HTMLCanvasElement>(null), [text, set] = useState(kind.label)
  useEffect(() => mount(b.current!, c.current!, kind, set), [kind])
  return <button ref={b} type="button" id={kind.id} style={{ touchAction: kind.drag ?? 'manipulation' }}><canvas ref={c} aria-hidden="true" /><span aria-live="polite">{text}</span></button>
}
