import { useEffect, useRef } from 'react'
import {
  prefersReducedMotion,
  sfx,
  stopAmbience,
  stopChametz,
  stopHavdalahSounds,
  stopHanukkahMusic,
  stopRegalimSounds,
  stopShabbatSounds,
  unlockAudio,
} from '../engine'
import { stopBrachotAudio } from '../games/brachot/audio'
import { navigate, type Route } from '../navigation'
import { startHubCanvas } from './hubCanvas'
import { PREVIEW_H, PREVIEW_W, startPreview, type PreviewKind } from './previews'

interface GameCardSpec {
  route: Route
  kind: PreviewKind
  title: string
  accent: string
}

const GAME_CARDS: readonly GameCardSpec[] = [
  { route: '/sukkah', kind: 'sukkah', title: 'Build a Sukkah', accent: 'bg-emerald-500' },
  { route: '/hanukkah', kind: 'hanukkah', title: 'Light the Menorah', accent: 'bg-amber-500' },
  { route: '/pesach', kind: 'pesach', title: 'Find the Chametz', accent: 'bg-teal-600' },
  { route: '/shabbat', kind: 'shabbat', title: 'Run to Shul', accent: 'bg-orange-500' },
  { route: '/brachot', kind: 'brachot', title: 'Match the Bracha', accent: 'bg-violet-500' },
  { route: '/havdalah', kind: 'havdalah', title: 'Make Havdalah', accent: 'bg-indigo-500' },
  { route: '/regalim', kind: 'regalim', title: 'Road to Jerusalem', accent: 'bg-sky-500' },
]

function SunCrest({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <svg
      viewBox="0 0 88 88"
      aria-hidden="true"
      className={`h-14 w-14 shrink-0 drop-shadow-[0_4px_12px_rgba(164,96,18,0.34)] sm:h-16 sm:w-16 ${
        reducedMotion ? '' : 'transition-transform duration-500 hover:rotate-6'
      }`}
    >
      <defs>
        <radialGradient id="hub-sun-wash" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff8d2" stopOpacity="0.95" />
          <stop offset="56%" stopColor="#ffd262" stopOpacity="0.52" />
          <stop offset="100%" stopColor="#ffaa33" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="hub-sun-core" cx="40%" cy="34%" r="64%">
          <stop offset="0%" stopColor="#fffdf0" />
          <stop offset="48%" stopColor="#ffe07d" />
          <stop offset="86%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#d97706" />
        </radialGradient>
        <linearGradient id="hub-sun-petal" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffea92" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.72" />
        </linearGradient>
      </defs>

      <circle cx="44" cy="44" r="42" fill="url(#hub-sun-wash)" />

      <g opacity="0.78">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
          <path
            key={deg}
            d="M44 8 C49 16 50 22 44 26 C38 22 39 16 44 8 Z"
            fill="url(#hub-sun-petal)"
            transform={`rotate(${deg} 44 44)`}
          />
        ))}
      </g>

      <g opacity="0.58">
        {[22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5].map((deg) => (
          <path
            key={deg}
            d="M44 13 C47.5 19.5 48 24 44 27.5 C40 24 40.5 19.5 44 13 Z"
            fill="#fcd34d"
            transform={`rotate(${deg} 44 44)`}
          />
        ))}
      </g>

      <circle
        cx="44"
        cy="44"
        r="19.5"
        fill="url(#hub-sun-core)"
        stroke="#fff9e6"
        strokeWidth="2.2"
        strokeOpacity="0.9"
      />
      <ellipse cx="38" cy="37" rx="7.5" ry="4.5" transform="rotate(-24 38 37)" fill="#ffffff" opacity="0.48" />
    </svg>
  )
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="relative h-3.5 w-3.5 translate-x-[0.5px] fill-current">
      <path d="M4.8 3.2c0-.62.68-1 1.21-.68l7.35 4.42c.52.31.52 1.07 0 1.38l-7.35 4.42c-.53.32-1.21-.06-1.21-.68V3.2Z" />
    </svg>
  )
}

function GameCard({ card }: { card: GameCardSpec }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const tappedRef = useRef(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    return startPreview(canvas, card.kind)
  }, [card.kind])

  function handlePointerDown() {
    tappedRef.current = true
    unlockAudio()
    sfx.uiTap()
  }

  function handleClick() {
    unlockAudio()
    if (tappedRef.current) {
      tappedRef.current = false
    } else {
      sfx.uiTap()
    }
    navigate(card.route)
  }

  return (
    <button
      type="button"
      onPointerDown={handlePointerDown}
      onClick={handleClick}
      className="group relative flex w-full cursor-pointer flex-col overflow-hidden rounded-[26px] border-[2.5px] border-[#fff9ec]/95 bg-[#24160d] text-left shadow-[0_14px_32px_rgba(40,24,10,0.24),0_4px_10px_rgba(40,24,10,0.14)] ring-1 ring-amber-950/10 transition-all duration-200 ease-out hover:-translate-y-1.5 hover:scale-[1.02] hover:border-white hover:shadow-[0_22px_44px_rgba(40,24,10,0.32)] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#fff6dc] sm:w-[calc(50%-10px)] lg:w-[calc(33.333%-14px)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:hover:scale-100 motion-reduce:active:scale-100"
    >
      <div className="relative w-full overflow-hidden bg-[#2b1d12]">
        <canvas
          ref={canvasRef}
          width={PREVIEW_W}
          height={PREVIEW_H}
          aria-hidden="true"
          className="pointer-events-none block aspect-video w-full"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-7 bg-gradient-to-t from-[#26170d]/85 to-transparent"
        />
      </div>

      <div className="flex w-full items-center justify-between gap-2.5 bg-gradient-to-b from-[#332013] via-[#27180e] to-[#1e120a] px-4 py-3">
        <span className="truncate text-[17px] font-extrabold tracking-tight text-[#fffaf0] drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]">
          {card.title}
        </span>

        <span
          aria-hidden="true"
          className={`relative inline-flex h-8 w-11 shrink-0 items-center justify-center rounded-full ${card.accent} text-white shadow-[0_4px_12px_rgba(0,0,0,0.35),0_0_14px_rgba(255,224,150,0.34),inset_0_1.5px_1px_rgba(255,255,255,0.65)] transition-transform duration-200 group-hover:scale-110 motion-reduce:transition-none motion-reduce:group-hover:scale-100`}
        >
          <span className="pointer-events-none absolute inset-x-1.5 top-0.5 h-2.5 rounded-full bg-white/35" />
          <PlayIcon />
        </span>
      </div>
    </button>
  )
}

export function Home() {
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const reducedMotion = prefersReducedMotion()

  useEffect(() => {
    stopAmbience()
    stopChametz()
    stopShabbatSounds()
    stopHavdalahSounds()
    stopRegalimSounds()
    stopHanukkahMusic()
    stopBrachotAudio()
  }, [])

  useEffect(() => {
    const canvas = bgCanvasRef.current
    if (!canvas) return
    return startHubCanvas(canvas)
  }, [])

  return (
    <div className="relative h-full w-full overflow-hidden">
      <canvas
        ref={bgCanvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 block h-full w-full"
      />

      <main
        className="relative z-10 h-full w-full overflow-y-auto overscroll-y-contain"
        style={{
          paddingTop: 'max(14px, env(safe-area-inset-top))',
          paddingBottom: 'max(18px, env(safe-area-inset-bottom))',
          paddingLeft: 'max(14px, env(safe-area-inset-left))',
          paddingRight: 'max(14px, env(safe-area-inset-right))',
        }}
      >
        <div className="mx-auto flex min-h-full w-full max-w-6xl flex-col items-center justify-center gap-6 px-2 py-3 sm:gap-8 sm:px-4 sm:py-4">
          <header className="flex items-center justify-center gap-3.5 sm:gap-4">
            <SunCrest reducedMotion={reducedMotion} />
            <h1
              lang="he"
              dir="rtl"
              className="text-[2.7rem] leading-none tracking-[0.015em] text-[#fffdf6] sm:text-5xl md:text-[3.5rem]"
              style={{
                fontFamily: "'Secular One', Heebo, sans-serif",
                paintOrder: 'stroke fill',
                WebkitTextStroke: '3.2px rgba(102, 56, 14, 0.74)',
                textShadow:
                  '0 3px 0 rgba(102, 56, 14, 0.68), 0 8px 24px rgba(72, 38, 8, 0.48), 0 0 28px rgba(255, 228, 130, 0.72)',
              }}
            >
              שַׁעֲשֻׁעָי
            </h1>
          </header>

          <nav aria-label="Games" className="w-full">
            <div className="flex flex-wrap justify-center gap-4 sm:gap-5">
              {GAME_CARDS.map((card) => (
                <GameCard key={card.route} card={card} />
              ))}
            </div>
          </nav>
        </div>
      </main>
    </div>
  )
}

export default Home
