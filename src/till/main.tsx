import '@fontsource-variable/mona-sans'
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { CardTill } from './CardTill'
const items = [{ name: 'Garden roses', price: 3200 }, { name: 'Eucalyptus', price: 900 }, { name: 'Gift wrap', price: 700 }]
// ?declined shows what happens when the bank says no
const onPay = () => new Promise<boolean>((r) => setTimeout(() => r(!location.search.includes('declined')), 900))
function Page() {
  const [sound, setSound] = useState(true)
  return <main><CardTill shop="Marlow Flowers" items={items} sound={sound} onPay={onPay} /><button className="demo" aria-pressed={sound} onClick={() => setSound(!sound)}>{sound ? 'Sound on' : 'Sound off'}</button></main>
}
createRoot(document.getElementById('root')!).render(<Page />)
