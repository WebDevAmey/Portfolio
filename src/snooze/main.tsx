import '@fontsource-variable/mona-sans'
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Snooze, type Message } from './Snooze'

const MESSAGES: Message[] = [
  { id: 'sana', from: 'Sana Qureshi', subject: 'Venue deposit is due', at: '9:52 AM', hue: 4 },
  { id: 'leo', from: 'Leo Brandt', subject: 'Slides for Monday', at: '9:30 AM', hue: 1 },
  { id: 'ines', from: 'Ines Duarte', subject: 'Photos from the shoot', at: '8:47 AM', hue: 3 },
  { id: 'theo', from: 'Theo Park', subject: 'Can you check this quote?', at: '8:15 AM', hue: 2 },
]
function Page() {
  const [now, setNow] = useState(() => { const d = new Date(); d.setHours(10, 0, 0, 0); return d })
  const [due, setDue] = useState<Record<string, Date>>({})
  const [sound, setSound] = useState(false)
  const times = Object.values(due)
  return (
    <main>
      <Snooze messages={MESSAGES} now={now} sound={sound}
        onSnooze={(id, until) => setDue((d) => ({ ...d, [id]: until }))}
        onWake={(id) => setDue(({ [id]: _, ...rest }) => rest)} />
      <div className="demo">
        <button disabled={!times.length} onClick={() => setNow(new Date(Math.min(...times.map(Number))))}>Skip to the next wake-up</button>
        <button aria-pressed={sound} onClick={() => setSound(!sound)}>{sound ? 'Sound on' : 'Sound off'}</button>
      </div>
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<Page />)
