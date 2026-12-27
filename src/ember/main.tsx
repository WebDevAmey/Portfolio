import '@fontsource-variable/mona-sans/wdth.css'
import { createRoot } from 'react-dom/client'
import { Ember } from './Ember'
import './ember.css'
// rate 15 plays a 25 minute session in 100 seconds so the motion is easy to see; use 1 for real time.
createRoot(document.getElementById('root')!).render(<Ember label="Focus session" minutes={25} start={37} rate={15} />)
