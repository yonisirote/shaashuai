import type { ComponentType } from 'react'
import { HanukkahPreview } from './home/HanukkahPreview'
import { PesachPreview } from './home/PesachPreview'
import { ScenePreview } from './home/ScenePreview'
import { ShabbatPreview } from './home/ShabbatPreview'

type Game = {
  href: string
  title: string
  preview: ComponentType
  /** The play button's colour, so each game keeps its own accent. */
  accent: string
}

const GAMES: Game[] = [
  { href: '#/sukkah', title: 'Build a Sukkah', preview: ScenePreview, accent: 'bg-emerald-500' },
  { href: '#/hanukkah', title: 'Light the Menorah', preview: HanukkahPreview, accent: 'bg-amber-500' },
  { href: '#/pesach', title: 'Find the Chametz', preview: PesachPreview, accent: 'bg-teal-600' },
  { href: '#/shabbat', title: 'Run to Shul', preview: ShabbatPreview, accent: 'bg-orange-500' },
]

/** A sunny hillside with clouds and grass. The games sit in a gallery of small cards. */
export default function Home() {
  return (
    <div className="fixed inset-0 overflow-y-auto bg-gradient-to-b from-[#8ed0f0] via-[#cdeefa] to-[#fff4d6] text-[#3a2a1d]">
      <div className="relative flex min-h-full flex-col items-center justify-center">
        <Scenery />

        <main className="relative z-10 flex w-full max-w-5xl flex-col items-center gap-10 px-6 py-10">
          <header className="flex items-center gap-4 sm:gap-6">
            <Sun className="h-16 w-16 shrink-0 sm:h-24 sm:w-24" />
            <h1
              lang="he"
              dir="rtl"
              className="font-[Heebo] text-6xl font-extrabold tracking-tight text-white [text-shadow:0_4px_0_#3a6f8f,0_12px_28px_rgba(30,70,100,.25)] sm:text-7xl"
            >
              שַׁעֲשֻׁעָי
            </h1>
          </header>

          <section className="grid w-full grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-4">
            {GAMES.map(({ href, title, preview: Preview, accent }) => (
              <a
                key={href}
                href={href}
                className="game-preview group relative block overflow-hidden rounded-[26px] bg-white shadow-[0_16px_36px_rgba(30,70,100,.3)] ring-4 ring-white/60 transition hover:-translate-y-1 hover:shadow-[0_22px_44px_rgba(30,70,100,.38)]"
              >
                <Preview />
                <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 bg-gradient-to-t from-black/65 to-transparent p-3 pt-12">
                  <span className="text-lg font-extrabold leading-tight text-white drop-shadow-sm sm:text-xl">
                    {title}
                  </span>
                  <span
                    className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${accent} text-lg text-white shadow-md ring-2 ring-white transition group-hover:scale-110`}
                  >
                    ▶
                  </span>
                </div>
              </a>
            ))}
          </section>
        </main>
      </div>
    </div>
  )
}

type Letter = { ch: string; x: number; y: number; size: number; rot: number; opacity: number }

/** Hebrew letters scattered over the sky and grass, placed by hand to keep clear of the clouds, title and cards. */
const LETTERS: Letter[] = [
  { ch: 'ש', x: 8, y: 5, size: 72, rot: -12, opacity: 0.6 },
  { ch: 'ה', x: 30, y: 6, size: 40, rot: 8, opacity: 0.5 },
  { ch: 'ו', x: 88, y: 6, size: 56, rot: -8, opacity: 0.6 },
  { ch: 'כ', x: 56, y: 15, size: 32, rot: 6, opacity: 0.45 },
  { ch: 'י', x: 72, y: 22, size: 36, rot: -4, opacity: 0.55 },
  { ch: 'ב', x: 23, y: 28, size: 44, rot: 14, opacity: 0.5 },
  { ch: 'ל', x: 4, y: 40, size: 34, rot: -16, opacity: 0.55 },
  { ch: 'מ', x: 7, y: 52, size: 62, rot: 6, opacity: 0.5 },
  { ch: 'ת', x: 3, y: 64, size: 48, rot: 10, opacity: 0.6 },
  { ch: 'ר', x: 93, y: 26, size: 44, rot: -10, opacity: 0.5 },
  { ch: 'ט', x: 95, y: 44, size: 40, rot: 8, opacity: 0.55 },
  { ch: 'ד', x: 91, y: 62, size: 40, rot: -12, opacity: 0.6 },
  { ch: 'ג', x: 90, y: 80, size: 46, rot: 8, opacity: 0.6 },
  { ch: 'נ', x: 24, y: 78, size: 40, rot: -6, opacity: 0.6 },
  { ch: 'ס', x: 46, y: 84, size: 40, rot: 4, opacity: 0.6 },
  { ch: 'ק', x: 66, y: 88, size: 36, rot: 12, opacity: 0.6 },
  { ch: 'ח', x: 8, y: 88, size: 42, rot: -8, opacity: 0.6 },
  { ch: 'ע', x: 36, y: 93, size: 34, rot: 10, opacity: 0.55 },
]

/** Clouds, rolling hills and Hebrew letters, behind everything and kept off the title. */
function Scenery() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <Cloud className="home-cloud absolute left-[5%] top-[14%] w-36 sm:w-48" />
      <Cloud className="home-cloud home-cloud--slow absolute right-[7%] top-[30%] w-44 sm:w-60" />
      <svg className="absolute inset-x-0 bottom-0 h-40 w-full sm:h-56" viewBox="0 0 1440 240" preserveAspectRatio="none">
        <path d="M0 120C260 40 520 60 760 110S1240 60 1440 100V240H0Z" fill="#a8dc90" />
        <path d="M0 170C320 110 620 130 900 170S1300 140 1440 165V240H0Z" fill="#6fbd6a" />
      </svg>
      {/* The top row would sit behind the title on a phone, so it only shows from the sm breakpoint. */}
      {LETTERS.map((l, i) => (
        <span
          key={i}
          className={`absolute font-[Heebo] font-extrabold leading-none text-white [text-shadow:0_3px_0_rgba(58,111,143,.2)] ${l.y < 16 ? 'hidden sm:block' : ''}`}
          style={{ left: `${l.x}%`, top: `${l.y}%`, fontSize: l.size, opacity: l.opacity, transform: `rotate(${l.rot}deg)` }}
        >
          {l.ch}
        </span>
      ))}
    </div>
  )
}

function Cloud({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 200 110" className={className} fill="#fff" aria-hidden="true">
      <rect x="20" y="62" width="164" height="40" rx="20" />
      <circle cx="62" cy="66" r="36" />
      <circle cx="112" cy="56" r="46" />
      <circle cx="152" cy="70" r="28" />
    </svg>
  )
}

function Sun({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="home-sun-core" cx="40%" cy="36%" r="70%">
          <stop offset="0" stopColor="#fff9d6" />
          <stop offset="0.5" stopColor="#ffd55a" />
          <stop offset="1" stopColor="#f2a33a" />
        </radialGradient>
      </defs>
      <g className="home-sun__rays" stroke="#ffd55a" strokeWidth="7" strokeLinecap="round">
        {Array.from({ length: 12 }, (_, i) => (
          <line key={i} x1="60" y1="8" x2="60" y2="20" transform={`rotate(${i * 30} 60 60)`} />
        ))}
      </g>
      <circle cx="60" cy="60" r="30" fill="url(#home-sun-core)" />
    </svg>
  )
}
