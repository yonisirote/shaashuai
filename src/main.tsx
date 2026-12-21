import { StrictMode, Suspense, lazy, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  stopAmbience,
  stopChametz,
  stopHanukkahMusic,
  stopShabbatSounds,
  warmAudio,
} from './engine'
import { stopBrachotAudio } from './games/brachot/audio'
import './styles.css'

const Home = lazy(() => import('./hub/Home'))
const SukkahGame = lazy(() => import('./games/sukkah/SukkahGame'))
const HanukkahGame = lazy(() => import('./games/hanukkah/HanukkahGame'))
const PesachGame = lazy(() => import('./games/pesach/PesachGame'))
const ShabbatGame = lazy(() => import('./games/shabbat/ShabbatGame'))
const BrachotGame = lazy(() => import('./games/brachot/BrachotGame'))

warmAudio()

function stopAllGameAudio() {
  stopAmbience()
  stopChametz()
  stopHanukkahMusic()
  stopShabbatSounds()
  stopBrachotAudio()
}

function Root() {
  const [hash, setHash] = useState(() => window.location.hash)

  useEffect(() => {
    const onHash = () => {
      stopAllGameAudio()
      setHash(window.location.hash)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  let page = <Home />
  if (hash === '#/sukkah') page = <SukkahGame />
  else if (hash === '#/hanukkah') page = <HanukkahGame />
  else if (hash === '#/pesach') page = <PesachGame />
  else if (hash === '#/shabbat') page = <ShabbatGame />
  else if (hash === '#/brachot') page = <BrachotGame />

  return <Suspense fallback={<div className="min-h-screen bg-[#181412]" />}>{page}</Suspense>
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
