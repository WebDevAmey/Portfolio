import '@fontsource-variable/mona-sans'
import { createRoot } from 'react-dom/client'
import { GestureButton } from './GestureButton'
import { buttons } from './buttons'
createRoot(document.getElementById('root')!).render(<main><div className="set">{buttons.map((b) => <GestureButton key={b.id} kind={b} />)}</div></main>)
