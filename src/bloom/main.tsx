import '@fontsource-variable/mona-sans'
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Bloom, type Day } from './Bloom'

const today = (new Date().getDay() + 6) % 7
const SAMPLE: Day[] = [
  { minutes: 95, petals: 7, species: 'cornflower' },
  { minutes: 40, petals: 8, species: 'marigold' },
  { minutes: 135, petals: 5, species: 'camellia' },
  { minutes: 70, petals: 10, species: 'poppy' },
  { minutes: 55, petals: 6, species: 'marigold' },
  { minutes: 25, petals: 5, species: 'cornflower' },
  null,
]

function Page() {
  const [fast, setFast] = useState(true)
  const [sound, setSound] = useState(true)
  return (
    <main>
      <Bloom week={SAMPLE.map((d, i) => (i < today ? d : null))} today={today} speed={fast ? 200 : 1} sound={sound} />
      <div className="demo">
        <button onClick={() => setFast(!fast)}>{fast ? 'Preview speed' : 'Real time'}</button>
        <button onClick={() => setSound(!sound)}>{sound ? 'Sound on' : 'Sound off'}</button>
      </div>
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<Page />)
