import { useEffect, useRef, useState } from 'react'
import { SukkahScene } from './components/SukkahScene'
import { YardItem } from './components/YardItem'
import { ITEMS, type Item } from './game/items'
import {
  BALCONY_SHADOW,
  FAR,
  NEAR,
  ROOF_BAND,
  ROOF_SECTIONS,
  SCATTER,
  STAGE,
  SUKKAH_AREA,
  WALL_SLOTS,
  distanceSq,
  inRect,
  polyCenter,
  type Poly,
} from './game/layout'
import { setMuted, sfx } from './lib/sound'

type BurstKind = 'good' | 'bad' | 'hint'

interface Burst {
  x: number
  y: number
  kind: BurstKind
  id: number
}

export default function App() {
  const [scale, setScale] = useState(1)
  const [walls, setWalls] = useState<(string | null)[]>(() => WALL_SLOTS.map(() => null))
  const [roof, setRoof] = useState<(string | null)[]>(() => ROOF_SECTIONS.map(() => null))
  const [burst, setBurst] = useState<Burst | null>(null)
  const [porchFlash, setPorchFlash] = useState(false)
  const [isMuted, setIsMuted] = useState(false)

  const stageRef = useRef<HTMLDivElement>(null)
  const burstTimer = useRef<number | null>(null)
  const porchTimer = useRef<number | null>(null)
  const winSoundPlayed = useRef(false)

  const placedIds = new Set([...walls, ...roof].filter((id): id is string => id !== null))
  const wallCount = walls.filter(Boolean).length
  const roofCount = roof.filter(Boolean).length
  const won = wallCount === WALL_SLOTS.length && roofCount === ROOF_SECTIONS.length

  // Fit the fixed 1200x760 stage to whatever screen we are on.
  useEffect(() => {
    const fit = () => {
      setScale(Math.min(window.innerWidth / STAGE.w, window.innerHeight / STAGE.h) * 0.99)
    }
    fit()
    window.addEventListener('resize', fit)
    window.addEventListener('orientationchange', fit)
    return () => {
      window.removeEventListener('resize', fit)
      window.removeEventListener('orientationchange', fit)
    }
  }, [])

  useEffect(() => {
    if (!won) return
    if (!winSoundPlayed.current) {
      winSoundPlayed.current = true
      sfx.win()
    }
  }, [won])

  useEffect(
    () => () => {
      if (burstTimer.current) window.clearTimeout(burstTimer.current)
      if (porchTimer.current) window.clearTimeout(porchTimer.current)
    },
    [],
  )

  function flash(x: number, y: number, kind: BurstKind) {
    if (burstTimer.current) window.clearTimeout(burstTimer.current)
    setBurst({ x, y, kind, id: Date.now() })
    burstTimer.current = window.setTimeout(() => setBurst(null), 950)
  }

  function nearestFreeIndex(slots: { polygon: Poly }[], filled: (string | null)[], x: number, y: number) {
    let best = -1
    let bestDist = Number.POSITIVE_INFINITY
    slots.forEach((slot, i) => {
      if (filled[i]) return
      const d = distanceSq(polyCenter(slot.polygon), { x, y })
      if (d < bestDist) {
        bestDist = d
        best = i
      }
    })
    return best
  }

  function handleDrop(item: Item, clientX: number, clientY: number) {
    const rect = stageRef.current?.getBoundingClientRect()
    if (!rect || won) return

    const s = rect.width / STAGE.w
    const x = (clientX - rect.left) / s
    const y = (clientY - rect.top) / s

    const overSukkah = inRect(SUKKAH_AREA, x, y) || inRect(ROOF_BAND, x, y)
    const underBalcony = inRect(BALCONY_SHADOW, x, y)

    // Anywhere that is not useful: quietly put the object back. No punishment
    // for a kid who just dropped something in the grass.
    if (!overSukkah && !(underBalcony && item.role === 'schach')) return

    // Wrong object for the job comes first: that lesson is true wherever it lands.
    if (!item.valid) {
      sfx.wrong()
      flash(x, y, 'bad')
      return
    }

    // Valid schach, but in the balcony's shade. This is a location hint, not
    // a rejection of the object itself, so it uses the same amber language.
    if (underBalcony && item.role === 'schach') {
      sfx.hint()
      flash(x, y, 'hint')
      if (porchTimer.current) window.clearTimeout(porchTimer.current)
      setPorchFlash(true)
      porchTimer.current = window.setTimeout(() => setPorchFlash(false), 1100)
      return
    }

    if (item.role === 'wall') {
      // A wall dropped on the open ceiling is the right object in the wrong
      // place. Follow the trapezoid's widening edges toward the viewer rather
      // than testing only the narrower far edge.
      const roofT = (y - NEAR.top) / (FAR.top - NEAR.top)
      const roofLeft = NEAR.left + (FAR.left - NEAR.left) * roofT
      const roofRight = NEAR.right + (FAR.right - NEAR.right) * roofT
      const onRoofPlane = roofT >= 0 && roofT <= 1 && x >= roofLeft && x <= roofRight
      if (onRoofPlane) {
        sfx.hint()
        flash(x, y, 'hint')
        return
      }

      const index = nearestFreeIndex(WALL_SLOTS, walls, x, y)
      if (index === -1) {
        sfx.hint()
        return
      }
      setWalls((prev) => prev.map((v, i) => (i === index ? item.id : v)))
      sfx.correct()
      const center = polyCenter(WALL_SLOTS[index].polygon)
      flash(center.x, center.y, 'good')
      return
    }

    // Schach has to go up on the roof. Dropping it down on the walls gets the
    // amber hint, not a green check.
    if (!inRect(ROOF_BAND, x, y)) {
      sfx.hint()
      flash(x, y, 'hint')
      return
    }

    const index = nearestFreeIndex(ROOF_SECTIONS, roof, x, y)
    if (index === -1) {
      sfx.hint()
      return
    }
    setRoof((prev) => prev.map((v, i) => (i === index ? item.id : v)))
    sfx.correct()
    const center = polyCenter(ROOF_SECTIONS[index].polygon)
    flash(center.x, center.y, 'good')
  }

  function reset() {
    setWalls(WALL_SLOTS.map(() => null))
    setRoof(ROOF_SECTIONS.map(() => null))
    setBurst(null)
    setPorchFlash(false)
    winSoundPlayed.current = false
  }

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#081521]">
      <div
        ref={stageRef}
        className={`sukkah-stage absolute left-1/2 top-1/2 overflow-hidden rounded-[28px] border border-white/10 shadow-[0_30px_80px_rgba(0,0,0,.55)] ${
          won ? 'sukkah-stage--won' : ''
        }`}
        style={{ width: STAGE.w, height: STAGE.h, transform: `translate(-50%, -50%) scale(${scale})` }}
      >
        <SukkahScene walls={walls} roof={roof} won={won} porchFlash={porchFlash} />

        {/* yard objects */}
        {ITEMS.map((item, i) => (
          <YardItem
            key={item.id}
            item={item}
            x={SCATTER[i].x}
            y={SCATTER[i].y}
            rotate={SCATTER[i].rot}
            scale={scale}
            placed={placedIds.has(item.id)}
            celebrating={won}
            onPickup={sfx.pick}
            onDrop={handleDrop}
          />
        ))}

        {/* The HUD scales with the stage, so inverse-size it to keep real 44px
            touch targets and consistent icon weights on phones and desktops. */}
        <div className="absolute z-30" style={{ left: 16 / scale, top: 16 / scale }}>
          <button
            type="button"
            onClick={() => {
              window.location.hash = '#/'
            }}
            className="sukkah-control"
            style={{ width: 44 / scale, height: 44 / scale }}
            aria-label="Back to games"
          >
            <BackIcon />
          </button>
        </div>
        <div className="absolute z-30 flex" style={{ right: 16 / scale, top: 16 / scale, gap: 8 / scale }}>
          <button
            type="button"
            onClick={() => {
              const next = !isMuted
              setIsMuted(next)
              setMuted(next)
            }}
            className="sukkah-control"
            style={{ width: 44 / scale, height: 44 / scale }}
            aria-label={isMuted ? 'Unmute' : 'Mute'}
            aria-pressed={isMuted}
          >
            <SoundIcon muted={isMuted} />
          </button>
          <button
            type="button"
            onClick={reset}
            className={`sukkah-control ${won ? 'win-pulse' : ''}`}
            style={{ width: 44 / scale, height: 44 / scale }}
            aria-label="Start again"
          >
            <ResetIcon />
          </button>
        </div>

        {/* ---------- drop feedback ---------- */}
        {burst && (
          <div
            key={`burst-${burst.id}`}
            className="sukkah-burst pointer-events-none absolute z-40 grid place-items-center"
            style={{ left: burst.x - 44, top: burst.y - 44, width: 88, height: 88 }}
          >
            <div className={`sukkah-burst__badge sukkah-burst__badge--${burst.kind}`}>
              <FeedbackIcon kind={burst.kind} />
            </div>
          </div>
        )}

        {/* The finished sukkah is the whole reward: night falls, the house
            windows warm up and stars appear through the schach. No card, no
            visible words. The reset button pulses once the sukkah is complete. */}
        <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {won
            ? 'The sukkah is complete. The lights glow inside and night has fallen.'
            : `${wallCount + roofCount} of ${WALL_SLOTS.length + ROOF_SECTIONS.length} pieces placed. ${wallCount} of ${WALL_SLOTS.length} walls and ${roofCount} of ${ROOF_SECTIONS.length} roof sections.`}
        </div>
      </div>
    </div>
  )
}

const iconProps = {
  width: 24,
  height: 24,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
}

function BackIcon() {
  return (
    <svg {...iconProps}>
      <path d="M19 12H5 M11 6l-6 6 6 6" />
    </svg>
  )
}

function ResetIcon() {
  return (
    <svg {...iconProps}>
      <path d="M4.7 9A8 8 0 1 1 4 14 M4 4v5h5" />
    </svg>
  )
}

function SoundIcon({ muted }: { muted: boolean }) {
  return (
    <svg {...iconProps}>
      <path d="M11 5 6.5 9H3v6h3.5l4.5 4Z" />
      {muted ? (
        <path d="m16 9 5 6 M21 9l-5 6" />
      ) : (
        <>
          <path d="M15 9a4 4 0 0 1 0 6" />
          <path d="M18 6a8 8 0 0 1 0 12" />
        </>
      )}
    </svg>
  )
}

function FeedbackIcon({ kind }: { kind: BurstKind }) {
  if (kind === 'good') {
    return (
      <svg {...iconProps} width={44} height={44} strokeWidth={3.2}>
        <path d="m5 12 4.5 4.5L19 6" />
      </svg>
    )
  }
  if (kind === 'bad') {
    return (
      <svg {...iconProps} width={40} height={40} strokeWidth={3.2}>
        <path d="M6 6l12 12 M18 6 6 18" />
      </svg>
    )
  }
  return (
    <svg {...iconProps} width={42} height={42} strokeWidth={2.4}>
      <path d="M8 12V5a2 2 0 0 1 4 0v6" />
      <path d="M12 11a2 2 0 0 1 4 0v1 M16 12a2 2 0 0 1 4 0v3" />
      <path d="M8 11a2 2 0 0 0-4 0v3c0 5 3 8 8 8h1c4 0 7-3 7-7v-1" />
    </svg>
  )
}
