import '@fontsource-variable/mona-sans/wdth.css'
import { Pause, Play, SpeakerSimpleHigh, SpeakerSimpleSlash } from '@phosphor-icons/react'
import { MotionConfig } from 'motion/react'
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Code } from './Code'
import { Devices } from './Devices'
import { Face } from './Face'
import { Firewall } from './Firewall'
import { setOn, setPaused, soundOn } from './kit'
import { Message } from './Message'
import { Password } from './Password'
import { Route } from './Route'
import { Scan } from './Scan'
import { Touch } from './Touch'
import './ward.css'

function Ward() {
  const [sound, set] = useState(soundOn), [held, hold] = useState(false)
  return <main><h1 className="sr">Ward</h1><Scan /><Code /><Touch /><Face /><Password /><Route /><Firewall /><Devices /><Message />
    <div className="mute"><button type="button" aria-label={held ? 'Play motion' : 'Pause motion'} onClick={() => { setPaused(!held); hold(!held) }}>{held ? <Play /> : <Pause />}</button><button type="button" aria-pressed={sound} aria-label="Sound" onClick={() => { setOn(!sound); set(!sound) }}>{sound ? <SpeakerSimpleHigh /> : <SpeakerSimpleSlash />}</button></div></main>
}
void document.fonts.load('440 16px "Mona Sans Variable"').finally(() => createRoot(document.getElementById('root')!).render(<MotionConfig reducedMotion="user"><Ward /></MotionConfig>))
