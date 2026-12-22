import { useCallback, useEffect, useRef, useState } from 'react'
import { GameHud } from '../../components/GameHud'
import {
  ParticlePool,
  isSoundMuted,
  loadImage,
  mulberry32,
  setMuted,
  setupCanvas,
  sfx,
  stopAmbience,
  unlockAudio,
  useViewport,
} from '../../engine'
import { playBrachaName, preloadBrachotAudio, stopBrachotAudio } from './audio'
import {
  BRACHOT,
  BRACHOT_BG_SRC,
  BRACHOT_PLATE_SRC,
  BRACHA_BY_ID,
  dealBrachotDeck,
  type BrachaId,
  type BrachotFood,
} from './data'
import { SpeakerIcon, StarIcon } from './icons'

export default function BrachotGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const { viewportRef } = useViewport(canvasRef)

  const particlesRef = useRef<ParticlePool | null>(null)
  if (!particlesRef.current) particlesRef.current = new ParticlePool(400)
  const rngRef = useRef<() => number>(mulberry32((Math.random() * 1e9) | 0))

  const [deck, setDeck] = useState<BrachotFood[]>(() => dealBrachotDeck())
  const [deckIdx, setDeckIdx] = useState(0)
  const [turn, setTurn] = useState(0)
  const [score, setScore] = useState(0)
  const [wrongIds, setWrongIds] = useState<Set<BrachaId>>(() => new Set())
  const [shakingId, setShakingId] = useState<BrachaId | null>(null)
  const [celebratingId, setCelebratingId] = useState<BrachaId | null>(null)
  const [speakingId, setSpeakingId] = useState<BrachaId | null>(null)
  const [foodBouncing, setFoodBouncing] = useState(false)
  const [muted, setMutedState] = useState(() => isSoundMuted())
  const [statusMessage, setStatusMessage] = useState('')

  const advanceTimerRef = useRef<number | null>(null)
  const shakeTimerRef = useRef<number | null>(null)
  const bounceTimerRef = useRef<number | null>(null)
  const kickParticlesRef = useRef<() => void>(() => {})

  const currentFood = deck[deckIdx] ?? deck[0]
  const locked = celebratingId !== null

  const clearTimers = useCallback(() => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current)
      advanceTimerRef.current = null
    }
    if (shakeTimerRef.current !== null) {
      window.clearTimeout(shakeTimerRef.current)
      shakeTimerRef.current = null
    }
    if (bounceTimerRef.current !== null) {
      window.clearTimeout(bounceTimerRef.current)
      bounceTimerRef.current = null
    }
  }, [])

  const burstAtStage = useCallback(
    (accent: string, count = 28) => {
      const pool = particlesRef.current
      const vp = viewportRef.current
      if (!pool) return

      let wx = 640
      let wy = 280
      const stageEl = stageRef.current
      const canvasEl = canvasRef.current
      if (stageEl && canvasEl && vp.scale > 0) {
        const sr = stageEl.getBoundingClientRect()
        const cr = canvasEl.getBoundingClientRect()
        wx = (sr.left + sr.width / 2 - cr.left - vp.offsetX) / vp.scale
        wy = (sr.top + sr.height / 2 - cr.top - vp.offsetY) / vp.scale
      }

      const rnd = rngRef.current
      const colors = ['#fde047', '#fbbf24', '#fff7d6', accent]

      pool.burst(count, (i) => {
        const ang = (i / count) * Math.PI * 2 + (rnd() - 0.5) * 0.4
        const spd = 90 + rnd() * 210
        return {
          kind: i % 3 === 0 ? 'star' : 'sparkle',
          x: wx + (rnd() - 0.5) * 44,
          y: wy + (rnd() - 0.5) * 28,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 70,
          ay: 240,
          size: 5 + rnd() * 5.5,
          life: 0.85 + rnd() * 0.55,
          color: colors[i % colors.length],
          rot: rnd() * Math.PI * 2,
          vrot: (rnd() - 0.5) * 8,
          alpha: 0.96,
        }
      })
      kickParticlesRef.current()
    },
    [viewportRef],
  )

  // Foreground sparkle & star particle overlay loop (on-demand: stops when idle)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    stopAmbience()
    preloadBrachotAudio()

    let raf = 0
    let last = performance.now()
    let time = 0

    const frame = (now: number) => {
      raf = 0
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      time += dt

      const vp = viewportRef.current
      setupCanvas(canvas, ctx, vp)
      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.restore()

      const pool = particlesRef.current
      if (!pool) return
      pool.update(dt)
      pool.draw(ctx, time)
      if (pool.activeCount === 0) {
        // Canvas was just cleared and nothing was drawn; idle until the next burst.
        raf = 0
        return
      }
      raf = requestAnimationFrame(frame)
    }

    const kick = () => {
      if (raf) return
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
    kickParticlesRef.current = kick

    return () => {
      kickParticlesRef.current = () => {}
      cancelAnimationFrame(raf)
      raf = 0
      clearTimers()
      stopBrachotAudio()
    }
  }, [clearTimers, viewportRef])

  // Preload background, plate, and the next 3 upcoming foods for zero-pop-in switching.
  useEffect(() => {
    const urls = new Set<string>([BRACHOT_BG_SRC, BRACHOT_PLATE_SRC])
    if (deck.length > 0) {
      for (let step = 1; step <= 3; step++) {
        const upcoming = deck[(deckIdx + step) % deck.length]
        if (upcoming) urls.add(upcoming.src)
      }
    }
    for (const url of urls) {
      void loadImage(url).catch(() => {})
    }
  }, [deck, deckIdx])

  const advanceToNextFood = useCallback(
    (foodJustPlayed: BrachotFood, currentIdx: number, deckLen: number) => {
      setCelebratingId(null)
      setWrongIds(new Set())
      setShakingId(null)
      setTurn((t) => t + 1)
      if (currentIdx >= deckLen - 1) {
        setDeck(dealBrachotDeck(Math.random, foodJustPlayed))
        setDeckIdx(0)
      } else {
        setDeckIdx(currentIdx + 1)
      }
    },
    [],
  )

  const restart = useCallback(() => {
    clearTimers()
    stopBrachotAudio()
    particlesRef.current?.clear()
    const canvas = canvasRef.current
    if (canvas) {
      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.save()
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.restore()
      }
    }
    setDeck(dealBrachotDeck())
    setDeckIdx(0)
    setTurn((t) => t + 1)
    setScore(0)
    setWrongIds(new Set())
    setShakingId(null)
    setCelebratingId(null)
    setSpeakingId(null)
    setStatusMessage('Score reset')
  }, [clearTimers])

  const toggleMute = useCallback(() => {
    setMutedState((prev) => {
      const next = !prev
      setMuted(next)
      if (next) {
        stopBrachotAudio()
        setSpeakingId(null)
      }
      return next
    })
  }, [])

  const handleSpeak = useCallback((id: BrachaId) => {
    unlockAudio()
    setSpeakingId(id)
    playBrachaName(id, () => {
      setSpeakingId((cur) => (cur === id ? null : cur))
    })
  }, [])

  const handleFoodTap = useCallback(() => {
    if (locked) return
    unlockAudio()
    sfx.brachaPop()
    setFoodBouncing(true)
    if (bounceTimerRef.current !== null) window.clearTimeout(bounceTimerRef.current)
    bounceTimerRef.current = window.setTimeout(() => setFoodBouncing(false), 420)
  }, [locked])

  const handleChoose = useCallback(
    (id: BrachaId) => {
      if (locked || !currentFood) return
      unlockAudio()
      stopBrachotAudio()
      setSpeakingId(null)

      if (id === currentFood.bracha) {
        setCelebratingId(id)
        const nextScore = score + 1
        setScore(nextScore)
        const bracha = BRACHA_BY_ID[id]
        setStatusMessage(`Correct! ${currentFood.label} is ${bracha.translit}. Score ${nextScore}.`)
        sfx.brachaCorrect()
        burstAtStage(bracha.accent, 32)

        advanceTimerRef.current = window.setTimeout(() => {
          advanceToNextFood(currentFood, deckIdx, deck.length)
        }, 950)
      } else {
        sfx.wrong()
        setWrongIds((prev) => {
          const next = new Set(prev)
          next.add(id)
          return next
        })
        setShakingId(id)
        setStatusMessage(`Try another blessing for ${currentFood.label}.`)
        if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current)
        shakeTimerRef.current = window.setTimeout(() => {
          setShakingId((cur) => (cur === id ? null : cur))
        }, 440)
      }
    },
    [locked, currentFood, score, deckIdx, deck.length, burstAtStage, advanceToNextFood],
  )

  // Keyboard shortcuts 1–6 for quick desktop play
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
      const idx = Number(e.key) - 1
      if (idx >= 0 && idx < BRACHOT.length) {
        handleChoose(BRACHOT[idx].id)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleChoose])

  // Clean endless golden star score pill in GameHud leftSlot
  const scoreBadge = (
    <div
      role="img"
      aria-label={`Score ${score}`}
      className="flex items-center gap-2 rounded-full px-4 py-1.5"
      style={{
        background: 'rgba(255, 250, 238, 0.94)',
        border: '1.5px solid rgba(255, 255, 255, 0.9)',
        boxShadow: '0 6px 18px rgba(32, 24, 16, 0.16)',
      }}
    >
      <span key={score} className={`flex items-center gap-1.5 ${score > 0 ? 'hud-badge-bump' : ''}`}>
        <StarIcon className="h-6 w-6 shrink-0 drop-shadow-[0_1px_2px_rgba(180,83,9,0.3)]" />
        <span className="min-w-[1.2ch] text-center text-[1.35rem] leading-none font-extrabold text-[#6b3a12] tabular-nums">
          {score}
        </span>
      </span>
    </div>
  )

  return (
    <div className="fixed inset-0 overflow-hidden select-none bg-[#d8b482]">
      <img
        src={BRACHOT_BG_SRC}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="pointer-events-none fixed inset-0 h-full w-full object-cover object-center"
      />
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-20 block h-full w-full"
      />

      <GameHud
        tone="light"
        muted={muted}
        onToggleMute={toggleMute}
        onRestart={restart}
        leftSlot={scoreBadge}
        statusMessage={statusMessage}
      />

      <main
        className="relative z-10 flex h-full w-full flex-col items-center justify-between px-3 pb-3 pt-16 sm:px-6 sm:pb-5 sm:pt-18"
        style={{
          paddingTop: 'max(66px, calc(env(safe-area-inset-top) + 58px))',
          paddingBottom: 'max(14px, env(safe-area-inset-bottom))',
          paddingLeft: 'max(12px, env(safe-area-inset-left))',
          paddingRight: 'max(12px, env(safe-area-inset-right))',
        }}
      >
        {/* Upper / Center Table Stage: Food seated on the sunlit linen table runner */}
        <section
          aria-label={currentFood.label}
          className="flex w-full max-w-4xl flex-1 flex-col items-center justify-end pb-5 sm:pb-7"
        >
          <div ref={stageRef} className="relative flex flex-col items-center justify-center">
            {/* Soft sunlit halo behind the food */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-6 rounded-full opacity-75"
              style={{
                background: celebratingId
                  ? `radial-gradient(circle, ${BRACHA_BY_ID[celebratingId].tint}cc 0%, rgba(255,244,200,0.45) 45%, transparent 72%)`
                  : 'radial-gradient(circle, rgba(255,250,232,0.72) 0%, rgba(255,236,184,0.22) 52%, transparent 74%)',
                transition: 'background 260ms ease',
              }}
            />

            {/* Painted plate (for solid foods) or soft linen shadow (for drinks) */}
            {currentFood.onPlate ? (
              <img
                src={BRACHOT_PLATE_SRC}
                alt=""
                aria-hidden="true"
                draggable={false}
                className="pointer-events-none absolute bottom-[-16px] w-[clamp(185px,34vw,290px)] max-w-[300px] select-none drop-shadow-[0_12px_16px_rgba(68,38,14,0.28)]"
              />
            ) : (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-[-6px] h-7 w-40 rounded-full"
                style={{
                  background:
                    'radial-gradient(ellipse at center, rgba(72,42,16,0.34) 0%, rgba(72,42,16,0.08) 65%, transparent 100%)',
                }}
              />
            )}

            {/* The painted food sprite */}
            <button
              key={`${turn}-${currentFood.id}`}
              type="button"
              onClick={handleFoodTap}
              aria-label={currentFood.label}
              className={`relative z-10 cursor-pointer rounded-3xl border-0 bg-transparent p-0 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300 ${
                celebratingId
                  ? 'brachot-celebrate'
                  : foodBouncing
                    ? 'brachot-food-bounce'
                    : 'brachot-pop-in'
              }`}
            >
              <img
                src={currentFood.src}
                alt={currentFood.label}
                draggable={false}
                className="block h-[clamp(124px,25vh,220px)] w-auto max-w-[clamp(170px,46vw,290px)] object-contain drop-shadow-[0_12px_18px_rgba(60,34,12,0.28)]"
                style={{
                  transform: currentFood.scale ? `scale(${currentFood.scale})` : undefined,
                }}
              />
            </button>
          </div>
        </section>

        {/* Lower Table Area: 6 One-Word Blessing Cards with dedicated Speaker Buttons */}
        <section aria-label="Choose a blessing" className="w-full max-w-4xl pt-3 sm:pt-4">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3.5">
            {BRACHOT.map((b) => {
              const isWrong = wrongIds.has(b.id)
              const isShaking = shakingId === b.id
              const isCorrect = celebratingId === b.id
              const isSpeaking = speakingId === b.id

              return (
                <div
                  key={b.id}
                  className={`relative flex items-stretch overflow-hidden rounded-[22px] border-[2.5px] transition-all duration-200 ${
                    isShaking ? 'brachot-wobble' : ''
                  } ${isCorrect ? 'scale-[1.04]' : ''}`}
                  style={{
                    background: isCorrect
                      ? 'linear-gradient(180deg, #ecfdf5 0%, #d1fae5 100%)'
                      : `linear-gradient(180deg, #fffdf7 0%, ${b.tint} 100%)`,
                    borderColor: isCorrect
                      ? '#10b981'
                      : isSpeaking
                        ? b.accent
                        : 'rgba(255, 250, 238, 0.96)',
                    boxShadow: isCorrect
                      ? '0 10px 28px rgba(16, 185, 129, 0.42), 0 0 0 3px rgba(52, 211, 153, 0.45)'
                      : isSpeaking
                        ? `0 10px 24px rgba(56, 32, 12, 0.24), 0 0 0 3px ${b.accent}55`
                        : '0 10px 24px rgba(56, 32, 12, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.95)',
                    opacity: isWrong && !isCorrect ? 0.54 : 1,
                  }}
                >
                  {/* Accent color bar on left edge */}
                  <span
                    aria-hidden="true"
                    className="w-2 shrink-0"
                    style={{ background: isCorrect ? '#10b981' : b.accent }}
                  />

                  {/* Main blessing choice button — clean one-word Hebrew name */}
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => handleChoose(b.id)}
                    aria-label={`${b.translit} (${b.hebrew})`}
                    className="flex min-h-[66px] min-w-0 flex-1 cursor-pointer items-center justify-center px-3 py-2.5 text-center transition-transform duration-150 active:scale-[0.97] disabled:cursor-default focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-amber-300 sm:min-h-[82px] sm:px-4 sm:py-3"
                  >
                    <span
                      lang="he"
                      dir="rtl"
                      className="truncate font-[Heebo] text-[1.4rem] leading-tight font-extrabold tracking-tight sm:text-[1.78rem]"
                      style={{ color: isCorrect ? '#065f46' : b.ink }}
                    >
                      {b.hebrew}
                    </span>
                  </button>

                  {/* Dedicated Speaker Button — plays full bracha ending WITHOUT selecting an answer */}
                  <div className="flex shrink-0 items-center pr-2 sm:pr-3">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        handleSpeak(b.id)
                      }}
                      aria-label={`Hear ${b.translit}`}
                      title={`Hear ${b.translit}`}
                      className={`flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 transition-all duration-150 hover:scale-105 active:scale-90 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300 sm:h-12 sm:w-12 ${
                        isSpeaking ? 'brachot-speaker-pulse' : ''
                      }`}
                      style={{
                        background: isSpeaking ? b.accent : 'rgba(255, 255, 255, 0.9)',
                        borderColor: isSpeaking ? '#fffdf6' : `${b.accent}55`,
                        color: isSpeaking ? '#ffffff' : b.ink,
                        boxShadow: isSpeaking
                          ? `0 0 14px ${b.accent}88`
                          : '0 3px 8px rgba(56, 32, 12, 0.14)',
                      }}
                    >
                      <SpeakerIcon playing={isSpeaking} className="h-5 w-5 sm:h-5.5 sm:w-5.5" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      </main>
    </div>
  )
}

export { BrachotGame }
