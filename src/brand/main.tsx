import '@fontsource-variable/mona-sans'
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrandButton } from './BrandButton'
import { buttons } from './buttons'
function Page() {
  const [sound, setSound] = useState(true)
  return <main><div className="set">{buttons.map((b) => <BrandButton key={b.id} kind={b} sound={sound} />)}</div><button className="demo" aria-pressed={sound} onClick={() => setSound(!sound)}>{sound ? 'Sound on' : 'Sound off'}</button></main>
}
createRoot(document.getElementById('root')!).render(<Page />)
