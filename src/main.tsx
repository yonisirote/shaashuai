import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  stopAmbience,
  stopChametz,
  stopHanukkahMusic,
  stopShabbatSounds,
  warmAudio,
} from './engine'
import { stopBrachotAudio } from './games/brachot/audio'
import BrachotGame from './games/brachot/BrachotGame'
import HanukkahGame from './games/hanukkah/HanukkahGame'
import PesachGame from './games/pesach/PesachGame'
import ShabbatGame from './games/shabbat/ShabbatGame'
import SukkahGame from './games/sukkah/SukkahGame'
import Home from './hub/Home'
import { getInitialRoute, subscribeNavigation, type Route } from './navigation'
import './styles.css'

warmAudio()

function stopAllGameAudio() {
  stopAmbience()
  stopChametz()
  stopHanukkahMusic()
  stopShabbatSounds()
  stopBrachotAudio()
}

function Root() {
  const [route, setRoute] = useState<Route>(() => getInitialRoute())

  useEffect(() => {
    return subscribeNavigation((next) => {
      stopAllGameAudio()
      setRoute(next)
    })
  }, [])

  let page = <Home />
  if (route === '/sukkah') page = <SukkahGame />
  else if (route === '/hanukkah') page = <HanukkahGame />
  else if (route === '/pesach') page = <PesachGame />
  else if (route === '/shabbat') page = <ShabbatGame />
  else if (route === '/brachot') page = <BrachotGame />

  return page
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
