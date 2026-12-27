import '@fontsource-variable/mona-sans'
import { useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { Access, Person } from './people'
import { Share, type ShareHandle } from './Share'

const team = (name: string, hue: number): Person => ({ name, hue, email: `${name.split(' ')[0].toLowerCase()}@fern.example` })
const maya = team('Maya Lin', 0), sana = team('Sana Qureshi', 4)
const DIRECTORY = [maya, sana, team('Leo Brandt', 1), team('Ines Duarte', 3), team('Theo Park', 2), team('Lena Okafor', 5), team('Jonas Weber', 6)]
const ACCESS: Access[] = [
  { person: maya, role: 'edit', state: 'owner' },
  { person: sana, role: 'edit', state: 'member' },
]
const SAMPLE = 'leo@fern.example, Ana Souza <ana@harbor.example>; Theo Park'

function Page() {
  const [joined, setJoined] = useState<string[]>([])
  const dialog = useRef<ShareHandle>(null)
  return (
    <main>
      <Share handle={dialog} title="Spring launch plan" url="https://fern.example/d/spring-launch-plan" org={{ name: 'Fern', domain: 'fern.example' }} directory={DIRECTORY} access={ACCESS} joined={joined}
        onInvite={async (people) => {
          await new Promise((r) => setTimeout(r, 650))
          // stand-in for people opening their invites
          people.slice(0, 2).forEach((p, i) => setTimeout(() => setJoined((j) => [...j, p.email]), 3200 + i * 1700))
        }} />
      <button className="demo" onClick={() => dialog.current?.paste(SAMPLE)}>Paste a sample list</button>
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<Page />)
