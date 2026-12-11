import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import Home from './Home'
import HanukkahGame from './hanukkah/HanukkahGame'
import PesachGame from './pesach/PesachGame'
import ShabbatGame from './shabbat/ShabbatGame'
import { warmAudio } from './lib/sound'
import './styles.css'

warmAudio()

function Root() {
  const [hash, setHash] = useState(window.location.hash)

  useEffect(() => {
    const onHash = () => setHash(window.location.hash)
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  if (hash === '#/sukkah') return <App />
  if (hash === '#/hanukkah') return <HanukkahGame />
  if (hash === '#/pesach') return <PesachGame />
  if (hash === '#/shabbat') return <ShabbatGame />
  return <Home />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
