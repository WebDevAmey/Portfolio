import '@fontsource-variable/mona-sans'
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Calibre } from './Calibre'

function Page() {
  const [sound, setSound] = useState(false)
  return (
    <main>
      <Calibre storageKey={`calibre${location.search}`} sound={sound} onRing={(a) => { document.title = `${a.title || 'Alarm'} now` }} onStop={() => { document.title = 'Calibre' }} />
      <button className="demo" aria-pressed={sound} onClick={() => setSound(!sound)}>{sound ? 'Clicks on' : 'Clicks off'}</button>
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<Page />)
