import '@fontsource-variable/mona-sans/wdth.css'
import { MotionConfig } from 'motion/react'
import { createRoot } from 'react-dom/client'
import { Rollout } from './Rollout'
import './rollout.css'
void document.fonts.load('440 16px "Mona Sans Variable"').finally(() => createRoot(document.getElementById('root')!).render(<MotionConfig reducedMotion="user"><Rollout from="4.1" to="4.2" /></MotionConfig>))
