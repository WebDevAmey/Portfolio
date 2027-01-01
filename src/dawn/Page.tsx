import { useEffect, useState } from 'react'
import { Dawn } from './Dawn'
import './page.css'

/** A made-up load: quick bursts, slow stretches, one real wait near the middle. */
const pace = (v: number) => (v < 18 ? 13 : v < 46 ? 9 : v < 50 ? 2.2 : v < 82 ? 13 : 8)

export function Page() {
  const [value, setValue] = useState(0), [done, setDone] = useState(false), [run, setRun] = useState(0)
  useEffect(() => {
    let v = 0, id = 0
    const wait = setTimeout(() => { id = window.setInterval(() => { v = Math.min(100, v + pace(v) * 0.05); setValue(v); if (v >= 100) clearInterval(id) }, 50) }, run ? 3900 : 1200)
    return () => { clearTimeout(wait); clearInterval(id) }
  }, [run])
  const again = () => { setDone(false); setValue(0); setRun((n) => n + 1) }
  return (
    <main>
      <h1>Dawn, a progress bar</h1>
      <Dawn value={value} onDone={() => setDone(true)} />
      <button type="button" className="again" onClick={again} data-on={done || undefined} disabled={!done}>Load again</button>
    </main>
  )
}
