import { PauseIcon, PlayIcon } from '@phosphor-icons/react'
import { useEffect, useRef, useSyncExternalStore } from 'react'
import { song } from './content'
import { music } from './music'

export const useSong = () => useSyncExternalStore(music.on, () => music.state)
export function Song() {
  const state = useSong(), bar = useRef<HTMLElement>(null), on = state === 'playing' || state === 'loading'
  useEffect(() => { if (state !== 'playing') return; let f = 0; const step = () => { if (bar.current) bar.current.style.transform = `scaleX(${music.at})`; f = requestAnimationFrame(step) }; step(); return () => cancelAnimationFrame(f) }, [state])
  return (
    <div className="song" data-on={on || undefined}>
      <button onClick={() => void music.toggle()} aria-label={`${on ? 'Pause' : 'Play'} ${song.title} by ${song.by}`}>
        <img src={song.art} alt="" width="44" height="44" /><span aria-hidden="true" key={String(on)}>{on ? <PauseIcon weight="fill" /> : <PlayIcon weight="fill" />}</span>
      </button>
      <p><b>{song.title}</b><small role="status">{state === 'failed' ? 'The preview did not load' : song.by}</small></p>
      <a href={song.href} target="_blank" rel="noreferrer" aria-label="Hear the full song on Apple Music">Full song</a>
      <i ref={bar} aria-hidden="true" />
    </div>
  )
}
