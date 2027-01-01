import { createRoot } from 'react-dom/client'
import '@fontsource-variable/schibsted-grotesk/wght.css'
import './portfolio.css'
import './tones.css'
import { Portfolio } from './Portfolio'
createRoot(document.getElementById('root')!).render(<Portfolio />)
