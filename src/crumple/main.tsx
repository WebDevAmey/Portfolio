import '@fontsource-variable/mona-sans'
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { HoldToDelete } from './HoldToDelete'
function Page() {
  const [sound, setSound] = useState(true)
  return <main><HoldToDelete sound={sound} /><button className="demo" aria-pressed={sound} onClick={() => setSound(!sound)}>{sound ? 'Sound on' : 'Sound off'}</button></main>
}
createRoot(document.getElementById('root')!).render(<Page />)
