import '@fontsource-variable/mona-sans/wdth.css'
import { MotionConfig } from 'motion/react'
import { createRoot } from 'react-dom/client'
import { Payload } from './Payload'
import './payload.css'
createRoot(document.getElementById('root')!).render(<MotionConfig reducedMotion="user"><main><Payload /></main></MotionConfig>)
