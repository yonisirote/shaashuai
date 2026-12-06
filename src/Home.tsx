import type { ComponentType } from 'react'
import { HanukkahPreview } from './home/HanukkahPreview'
import { PesachPreview } from './home/PesachPreview'
import { ScenePreview } from './home/ScenePreview'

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
]

/** Version A: a sky-blue hero. Games sit in a gallery of small cards. */
export default function Home() {
  return (
    <div className="fixed inset-0 overflow-y-auto bg-gradient-to-b from-[#8ed0f0] via-[#cdeefa] to-[#fff4d6] text-[#3a2a1d]">
      <main className="mx-auto flex min-h-full max-w-5xl flex-col items-center gap-10 px-6 py-10">
        <header className="flex items-center gap-4">
          <span className="text-5xl">☀️</span>
          <h1 lang="he" dir="rtl" className="font-[Heebo] text-6xl font-extrabold tracking-tight text-white [text-shadow:0_4px_0_#3a6f8f]">
            שַׁעֲשֻׁעָי
          </h1>
        </header>

        <section className="grid w-full grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {GAMES.map(({ href, title, preview: Preview, accent }) => (
            <a
              key={href}
              href={href}
              className="group relative block overflow-hidden rounded-[26px] bg-white shadow-[0_16px_36px_rgba(30,70,100,.3)] ring-4 ring-white/60 transition hover:-translate-y-1 hover:shadow-[0_22px_44px_rgba(30,70,100,.38)]"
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
  )
}
