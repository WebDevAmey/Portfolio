import { PauseIcon, PlayIcon } from '@phosphor-icons/react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { song } from './content'
import { music, player_url } from './music'

export const useSong = () => useSyncExternalStore(music.on, () => music.state)
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
export function Song() {
  const state = useSong(), bar = useRef<HTMLElement>(null), on = state === 'playing' || state === 'loading', [time, setTime] = useState('')
  useEffect(() => { if (state === 'idle') setTime(''); if (state !== 'playing') return; let f = 0; const step = () => { const l = music.length, t = music.time; if (bar.current && l) bar.current.style.transform = `scaleX(${t / l})`; setTime(l ? `${clock(t)} of ${clock(l)}` : ''); f = requestAnimationFrame(step) }; step(); return () => cancelAnimationFrame(f) }, [state])
  return (
    <div className="song" data-on={state === 'playing' || state === 'paused' || undefined}>
      <button onClick={music.toggle} aria-label={`${on ? 'Pause' : 'Play'} ${song.title} by ${song.by}`}>
        <img src={song.art} alt="" width="44" height="44" /><span aria-hidden="true" key={String(on)}>{on ? <PauseIcon weight="fill" /> : <PlayIcon weight="fill" />}</span>
      </button>
      <p><b>{song.title}</b><small>{song.by}</small></p>
      <small className="time">{time || 'Full song'}</small>
      <i ref={bar} aria-hidden="true" />
    </div>
  )
}
/** Runs each time the player appears, so pressing play again after a failed load tries again. */
const join = (f: HTMLIFrameElement | null) => { if (f) void music.open(f) }
/** SoundCloud's own small player, which is where the sound comes from. It sits in the footer, so it carries on while you move around the site. */
export function Source() {
  const state = useSong(), [on, setOn] = useState(false)
  useEffect(() => { if (state === 'loading') setOn(true) }, [state])
  if (!on) return null
  return <div className="source">{state === 'failed' ? <p>The song did not load. <a className="link" href={song.href} target="_blank" rel="noreferrer">Play it on SoundCloud</a></p> : <iframe ref={join} src={player_url} title={`${song.title} on SoundCloud`} allow="autoplay" height="20" />}</div>
}
