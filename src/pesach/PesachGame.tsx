/**
 * Bedikas Chametz — find ten pieces of chametz in ten dark rooms with a candle
 * and a feather.
 *
 * The candle is the cursor and the only light in the room. Cushions, drawers,
 * boxes and pockets can be moved; some hide food, some hide nothing, and one
 * spot in each room hides the piece. The contents are shuffled every play.
 * Clicking kosher food only shakes a gentle amber "not this"; finding chametz
 * sweeps it up and moves to the next room. After the tenth, morning: the
 * pieces are burned.
 */

import { useEffect, useRef, useState } from 'react'
import { setMuted, sfx, stopChametz } from '../lib/sound'
import { CandleCursor } from './CandleCursor'
import { CoverArt } from './Covers'
import { FinaleScene } from './Finale'
import { FoodArt } from './FoodArt'
import { RoomArt } from './RoomArt'
import {
  FOODS,
  LAST_ROOM,
  ROOMS,
  STAGE,
  START_LIGHT,
  dealRoom,
  isChametz,
  type Deal,
  type FoodId,
  type SpotDef,
} from './layout'

type Phase = 'search' | 'finale'

interface Sweep {
  spotId: string
  food: FoodId
  x: number
  y: number
  id: number
}

interface Fx {
  x: number
  y: number
  id: number
}

function fitScale() {
  if (typeof window === 'undefined') return 1
  return Math.min(window.innerWidth / STAGE.w, window.innerHeight / STAGE.h) * 0.99
}

export default function PesachGame() {
  const [scale, setScale] = useState(fitScale)
  const [phase, setPhase] = useState<Phase>('search')
  const [roomIndex, setRoomIndex] = useState(0)
  const [deal, setDeal] = useState<Deal>(() => dealRoom(ROOMS[0]))
  const [lifted, setLifted] = useState<ReadonlySet<string>>(() => new Set())
  const [sweep, setSweep] = useState<Sweep | null>(null)
  const [snack, setSnack] = useState<(Fx & { spotId: string }) | null>(null)
  const [dust, setDust] = useState<Fx | null>(null)
  const [leaving, setLeaving] = useState(false)
  const [foundFoods, setFoundFoods] = useState<FoodId[]>([])
  const [isMuted, setIsMuted] = useState(false)

  const stageRef = useRef<HTMLDivElement>(null)
  const lightRef = useRef<HTMLDivElement>(null)
  const glowRef = useRef<HTMLDivElement>(null)
  const cursorRef = useRef<HTMLDivElement>(null)
  const lightRect = useRef<{ left: number; top: number; ratio: number } | null>(null)
  const lightTarget = useRef<{ x: number; y: number } | null>(null)
  const lightFrame = useRef<number | null>(null)
  const alive = useRef(true)
  const timers = useRef<number[]>([])
  const snackTimer = useRef<number | null>(null)
  const dustTimer = useRef<number | null>(null)

  const room = ROOMS[roomIndex]

  // Fit the fixed 1200x760 stage to whatever screen we are on. The stage rect
  // used to map pointer coordinates is measured lazily and cached, because
  // measuring it on every pointermove forces a full layout of the room.
  useEffect(() => {
    const fit = () => {
      lightRect.current = null
      setScale(fitScale())
    }
    const invalidate = () => {
      lightRect.current = null
    }
    fit()
    window.addEventListener('resize', fit)
    window.addEventListener('orientationchange', fit)
    const viewport = window.visualViewport
    viewport?.addEventListener('resize', invalidate)
    viewport?.addEventListener('scroll', invalidate)
    return () => {
      window.removeEventListener('resize', fit)
      window.removeEventListener('orientationchange', fit)
      viewport?.removeEventListener('resize', invalidate)
      viewport?.removeEventListener('scroll', invalidate)
    }
  }, [])

  // The morning fire has its own little tune once the game empties into daylight.
  useEffect(() => {
    if (phase !== 'finale') return
    const t = window.setTimeout(() => sfx.biur(), 500)
    return () => window.clearTimeout(t)
  }, [phase])

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      for (const t of timers.current) window.clearTimeout(t)
      if (snackTimer.current) window.clearTimeout(snackTimer.current)
      if (dustTimer.current) window.clearTimeout(dustTimer.current)
      if (lightFrame.current !== null) window.cancelAnimationFrame(lightFrame.current)
      stopChametz()
    }
  }, [])

  // ------------------------------------------------------------ light

  function paintLight(x: number, y: number) {
    // The spotlight is one pre-rendered layer; moving it is a single transform,
    // so Safari never repaints a full-stage radial gradient for every sample.
    const dark = lightRef.current
    if (dark) dark.style.transform = `translate3d(${x}px, ${y}px, 0)`
    const glow = glowRef.current
    if (glow) glow.style.transform = `translate3d(${x}px, ${y}px, 0)`
    const cursor = cursorRef.current
    if (cursor) cursor.style.transform = `translate3d(${x - 80}px, ${y - 20}px, 0)`
  }

  function stageRect() {
    const cached = lightRect.current
    if (cached) return cached
    const rect = stageRef.current?.getBoundingClientRect()
    if (!rect) return null
    const next = { left: rect.left, top: rect.top, ratio: rect.width / STAGE.w }
    lightRect.current = next
    return next
  }

  // Coalesce pointer moves into one paint per frame. Touch screens can report
  // faster than they refresh, and each paint invalidates the spotlight layers.
  // The rect is cached, so a move never forces a layout of the room (which is
  // what made the light stutter on touch screens).
  function moveLight(clientX: number, clientY: number) {
    lightTarget.current = { x: clientX, y: clientY }
    if (lightFrame.current !== null) return
    lightFrame.current = window.requestAnimationFrame(() => {
      lightFrame.current = null
      const point = lightTarget.current
      lightTarget.current = null
      if (!point) return
      const rect = stageRect()
      if (!rect || !rect.ratio) return
      paintLight((point.x - rect.left) / rect.ratio, (point.y - rect.top) / rect.ratio)
    })
  }

  function focusLight(x: number, y: number) {
    paintLight(x, y)
  }

  // ------------------------------------------------------------ room flow

  function later(fn: () => void, ms: number) {
    const t = window.setTimeout(fn, ms)
    timers.current.push(t)
    return t
  }

  function startRoom(index: number) {
    setRoomIndex(index)
    setDeal(dealRoom(ROOMS[index]))
    setLifted(new Set())
    setSweep(null)
    setSnack(null)
    setDust(null)
  }

  function handleCover(spot: SpotDef) {
    if (phase !== 'search' || leaving || sweep || lifted.has(spot.id)) return
    setLifted((prev) => {
      const next = new Set(prev)
      next.add(spot.id)
      return next
    })
    sfx.openCover(spot.cover ?? 'box')

    if (deal.contents[spot.id] == null) {
      sfx.nothing()
      if (dustTimer.current) window.clearTimeout(dustTimer.current)
      setDust({ x: spot.x, y: spot.y - spot.h / 2, id: Date.now() })
      dustTimer.current = window.setTimeout(() => setDust(null), 820)
    }
  }

  function handleFood(spot: SpotDef, food: FoodId) {
    if (phase !== 'search' || leaving || sweep || !FOODS[food]) return
    if (!spot.open && !lifted.has(spot.id)) return
    // Guard against a stale render asking us to judge an item that is no longer
    // the one dealt to this spot.
    if (deal.contents[spot.id] !== food) return
    const anchor = foodAnchor(spot)

    if (!isChametz(food)) {
      sfx.hint()
      setSnack({ spotId: spot.id, x: anchor.x, y: anchor.y, id: Date.now() })
      if (snackTimer.current) window.clearTimeout(snackTimer.current)
      snackTimer.current = window.setTimeout(() => setSnack(null), 950)
      return
    }

    // Found it. The feather sweeps and the counter fills at once, but the room
    // stays put until the celebration recording finishes. Muted or failed
    // playback resolves immediately, so the game can never hang here.
    setSweep({ spotId: spot.id, food, x: anchor.x, y: anchor.y, id: Date.now() })
    setFoundFoods((prev) => [...prev, food])
    sfx.sweep()

    const leaveRoom = () => {
      if (!alive.current) return
      setLeaving(true)
      later(() => {
        if (roomIndex >= LAST_ROOM - 1) {
          setPhase('finale')
          setSweep(null)
        } else {
          startRoom(roomIndex + 1)
        }
        setLeaving(false)
      }, 570)
    }

    void sfx.chametz().then(leaveRoom, leaveRoom)
  }

  function restart() {
    if (leaving || sweep) return
    if (snackTimer.current) window.clearTimeout(snackTimer.current)
    if (dustTimer.current) window.clearTimeout(dustTimer.current)
    setSnack(null)
    setDust(null)

    if (phase === 'finale') {
      for (const t of timers.current) window.clearTimeout(t)
      timers.current = []
      setFoundFoods([])
      setPhase('search')
      startRoom(0)
      return
    }

    // During a search, only the current room is reshuffled.
    setDeal(dealRoom(room))
    setLifted(new Set())
    setSweep(null)
  }

  function toggleMute() {
    const next = !isMuted
    setIsMuted(next)
    setMuted(next)
  }

  // ------------------------------------------------------------ render

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#05040a]">
      <div
        ref={stageRef}
        className={`ps-stage absolute left-1/2 top-1/2 overflow-hidden rounded-[28px] shadow-[0_30px_80px_rgba(0,0,0,.65)] ${
          phase === 'search' ? 'cursor-none' : 'cursor-default'
        }`}
        style={{
          width: STAGE.w,
          height: STAGE.h,
          transform: `translate(-50%, -50%) scale(${scale})`,
        }}
        onPointerMove={(e) => moveLight(e.clientX, e.clientY)}
        onPointerDown={(e) => moveLight(e.clientX, e.clientY)}
      >
        {phase === 'search' ? (
          <div key={roomIndex} className={`absolute inset-0 ${roomIndex === 0 ? '' : 'ps-room-in'}`}>
            <RoomArt room={room} />

            <div className="absolute inset-0">
              {room.spots.map((spot) => {
                const food = deal.contents[spot.id] ?? null
                const isLifted = !!spot.open || lifted.has(spot.id)
                const pos = foodAnchor(spot)
                return (
                  <div key={spot.id}>
                    <SpotSocket spot={spot} />
                    {spot.open && food && <PlateRest x={pos.x} y={pos.y} />}
                    {fruitVisible(spot, isLifted) && food && (
                      <FoodButton
                        spot={spot}
                        food={food}
                        shown={isLifted}
                        pos={pos}
                        snack={snack?.spotId === spot.id}
                        sweeping={sweep?.spotId === spot.id}
                        onFood={handleFood}
                        onFocus={focusLight}
                      />
                    )}
                    {spot.cover && (
                      <CoverButton
                        spot={spot}
                        lifted={lifted.has(spot.id)}
                        onOpen={handleCover}
                        onFocus={focusLight}
                      />
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        ) : (
          <FinaleScene foods={foundFoods} />
        )}

        {phase === 'search' && (
          <div
            className="ps-light pointer-events-none absolute inset-0 z-30"
            aria-hidden
            style={{
              ['--lx' as string]: `${START_LIGHT.x}px`,
              ['--ly' as string]: `${START_LIGHT.y}px`,
            }}
          >
            <div
              ref={lightRef}
              className="ps-dark"
              style={{ transform: `translate3d(${START_LIGHT.x}px, ${START_LIGHT.y}px, 0)` }}
            />
            <div
              ref={glowRef}
              className="ps-glow absolute"
              style={{ transform: `translate3d(${START_LIGHT.x}px, ${START_LIGHT.y}px, 0)` }}
            />
            <CandleCursor sweeping={!!sweep} cursorRef={cursorRef} />
          </div>
        )}

        {/* effects sit above the darkness so the sweep reads clearly */}
        {phase === 'search' && (
          <>
            {snack && <SnackFx x={snack.x} y={snack.y} />}
            {dust && <DustFx x={dust.x} y={dust.y} />}
            {sweep && <SweepFx x={sweep.x} y={sweep.y} />}
          </>
        )}

        {phase === 'search' && <Progress found={foundFoods.length} />}

        <div className="absolute right-4 top-4 z-[60] flex gap-2">
          <button
            onClick={() => {
              window.location.hash = '#/'
            }}
            className="ps-control grid h-12 w-12 place-items-center rounded-full transition active:scale-95"
            aria-label="Back to games"
          >
            <BackIcon />
          </button>
          <button
            onClick={toggleMute}
            className="ps-control grid h-12 w-12 place-items-center rounded-full transition active:scale-95"
            aria-label={isMuted ? 'Unmute' : 'Mute'}
          >
            <SoundIcon muted={isMuted} />
          </button>
          <button
            onClick={restart}
            className={`ps-control grid h-12 w-12 place-items-center rounded-full transition active:scale-95 ${
              phase === 'finale' ? 'win-pulse' : ''
            }`}
            aria-label="Start again"
          >
            <RestartIcon />
          </button>
        </div>

        {leaving && <div className="ps-blackout absolute inset-0 z-[70]" />}

        <div className="sr-only" aria-live="polite">
          {phase === 'finale'
            ? 'All ten pieces of chametz found. The chametz is burned.'
            : `${room.label}. ${foundFoods.length} of 10 pieces found.`}
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- pieces

function foodAnchor(spot: SpotDef) {
  return {
    x: spot.x + (spot.food?.dx ?? 0),
    y: spot.y + (spot.food?.dy ?? 0),
    size: 74 * (spot.food?.s ?? 0.84),
  }
}

/** A food is only in the room when its cover is open, or it is an open plate. */
function fruitVisible(spot: SpotDef, isLifted: boolean) {
  return !!spot.open || isLifted
}

function BackIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M19 12H5" />
      <path d="m11 6-6 6 6 6" />
    </svg>
  )
}

function SoundIcon({ muted }: { muted: boolean }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M4 9.5v5h3.6L13 19V5L7.6 9.5H4z" fill="currentColor" stroke="none" />
      {muted ? (
        <path d="M17 9.5l4 5M21 9.5l-4 5" />
      ) : (
        <>
          <path d="M16.4 9.2c1.3 1.6 1.3 4 0 5.6" />
          <path d="M19.2 7c2.2 2.7 2.2 7.3 0 10" />
        </>
      )}
    </svg>
  )
}

function RestartIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M20 11a8 8 0 1 0-2.1 6.3" />
      <path d="M20 4v7h-7" />
    </svg>
  )
}

function Progress({ found }: { found: number }) {
  return (
    <div
      aria-label={`${found} of 10 pieces of chametz found`}
      className="ps-board absolute left-4 top-4 z-[60] flex h-12 items-center gap-1.5 rounded-2xl px-4"
    >
      {Array.from({ length: 10 }).map((_, i) => (
        <span key={i} className={`ps-crumb ${i < found ? 'ps-crumb--found' : ''}`} aria-hidden />
      ))}
    </div>
  )
}

function SpotSocket({ spot }: { spot: SpotDef }) {
  if (!spot.cover || !spot.socket || spot.socket === 'none') return null

  if (spot.socket === 'drum') {
    return (
      <div
        className="absolute z-[2]"
        style={{
          left: spot.x - spot.w / 2 + 5,
          top: spot.y - spot.h + 5,
          width: spot.w - 10,
          height: spot.h - 10,
          borderRadius: '50%',
          background: 'radial-gradient(circle at 50% 35%, #273840, #080c0e 68%, #020304 100%)',
          boxShadow: 'inset 0 12px 30px #000, 0 0 0 4px rgba(0,0,0,.4)',
        }}
      />
    )
  }

  if (spot.socket === 'cavity') {
    return (
      <div
        className="absolute z-[2]"
        style={{
          left: spot.x - spot.w / 2,
          top: spot.y - spot.h,
          width: spot.w,
          height: spot.h,
          borderRadius: 10,
          background: 'linear-gradient(180deg, #1b110b 0%, #080403 45%, #020101 100%)',
          boxShadow: 'inset 0 12px 26px #000, inset 0 -3px 0 rgba(255,255,255,.05), 0 0 0 2px rgba(0,0,0,.35)',
        }}
      />
    )
  }

  // A soft hollow in whatever the cover was resting on.
  return (
    <div
      className="absolute z-[2]"
      style={{
        left: spot.x - spot.w / 2,
        top: spot.y - 22,
        width: spot.w,
        height: 44,
        borderRadius: '50%',
        background: 'radial-gradient(ellipse at center, rgba(0,0,0,.62) 0%, rgba(0,0,0,.28) 48%, rgba(0,0,0,0) 72%)',
      }}
    />
  )
}

function PlateRest({ x, y }: { x: number; y: number }) {
  return (
    <div
      className="absolute z-[3]"
      style={{
        left: x - 56,
        top: y - 12,
        width: 112,
        height: 24,
        borderRadius: '50%',
        background: 'radial-gradient(ellipse at 50% 32%, #f7f2e8 0%, #e8e0d0 46%, #c9bda8 74%, #8f7c65 100%)',
        boxShadow: '0 5px 8px rgba(0,0,0,.38), inset 0 0 0 2px rgba(255,255,255,.2)',
      }}
    />
  )
}

function FoodButton({
  spot,
  food,
  shown,
  pos,
  snack,
  sweeping,
  onFood,
  onFocus,
}: {
  spot: SpotDef
  food: FoodId
  shown: boolean
  pos: { x: number; y: number; size: number }
  snack: boolean
  sweeping: boolean
  onFood: (spot: SpotDef, food: FoodId) => void
  onFocus: (x: number, y: number) => void
}) {
  if (!shown) return null
  return (
    <button
      type="button"
      aria-label={FOODS[food].label}
      onClick={() => onFood(spot, food)}
      onFocus={() => onFocus(pos.x, pos.y - pos.size / 2)}
      className={`ps-food-button absolute z-[8] touch-none select-none outline-none ${
        sweeping ? 'ps-food-button--swept' : 'ps-reveal'
      }`}
      style={{
        left: pos.x - pos.size / 2,
        top: pos.y - pos.size,
        width: pos.size,
        height: pos.size,
        cursor: 'none',
      }}
    >
      <span className={`ps-food-art ${snack ? 'ps-food-art--nudge' : ''}`}>
        <FoodArt id={food} size={pos.size} />
      </span>
      {snack && <span className="ps-snack-ring" aria-hidden />}
      {snack && <span className="ps-snack-spark" aria-hidden />}
    </button>
  )
}

function CoverButton({
  spot,
  lifted,
  onOpen,
  onFocus,
}: {
  spot: SpotDef
  lifted: boolean
  onOpen: (spot: SpotDef) => void
  onFocus: (x: number, y: number) => void
}) {
  const lift = spot.lift ?? {}
  const origin =
    lift.origin === 'left' ? '0% 50%' : lift.origin === 'right' ? '100% 50%' : lift.origin === 'center' ? '50% 50%' : '50% 100%'
  const dx = lifted ? (lift.x ?? -54) : 0
  const dy = lifted ? (lift.y ?? -38) : 0
  const rot = lifted ? (lift.rot ?? -10) : 0

  return (
    <button
      type="button"
      aria-label={spot.label}
      aria-pressed={lifted}
      onClick={() => onOpen(spot)}
      onFocus={() => onFocus(spot.x, spot.y - spot.h / 2)}
      disabled={lifted}
      className="ps-cover-button absolute z-[6] touch-none select-none outline-none"
      style={{
        left: spot.x - spot.w / 2,
        top: spot.y - spot.h,
        width: spot.w,
        height: spot.h,
        cursor: 'none',
        pointerEvents: lifted ? 'none' : 'auto',
        transform: `translate(${dx}px, ${dy}px) rotate(${rot}deg)`,
        transformOrigin: origin,
        transition: 'transform 470ms cubic-bezier(.34,1.28,.64,1), filter 300ms ease',
        filter: lifted ? 'drop-shadow(0 14px 14px rgba(0,0,0,.55))' : 'drop-shadow(0 5px 5px rgba(0,0,0,.25))',
      }}
    >
      <CoverArt kind={spot.cover ?? 'box'} />
    </button>
  )
}

// ---------------------------------------------------------------- effects

function SweepFx({ x, y }: { x: number; y: number }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-[45]" aria-hidden>
      <div className="ps-check absolute" style={{ left: x - 44, top: y - 96, width: 88, height: 88 }}>
        ✓
      </div>
      <svg className="ps-sweep-feather absolute" style={{ left: x - 30, top: y - 122, width: 100, height: 100 }} viewBox="0 0 100 100">
        <path d="M12,90 Q10,56 34,30 Q52,12 76,6 Q74,34 58,58 Q40,82 12,90 Z" fill="#fff7e4" stroke="#b5a486" strokeWidth={2} />
        <path d="M12,90 Q44,58 76,6" fill="none" stroke="#8a7558" strokeWidth={2.4} />
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <path key={i} d={`M${18 + i * 7},${82 - i * 11} q-8,-4 -10,-12 M${22 + i * 7},${76 - i * 11} q8,-3 12,-10`} fill="none" stroke="#c9b896" strokeWidth={1.4} />
        ))}
      </svg>
      {[
        [-36, -10],
        [-8, -34],
        [26, -14],
        [12, -58],
      ].map(([dx, dy], i) => (
        <span
          key={i}
          className="ps-crumb-fly absolute"
          style={{ left: x + dx, top: y + dy, animationDelay: `${i * 0.06}s` }}
        />
      ))}
    </div>
  )
}

function DustFx({ x, y }: { x: number; y: number }) {
  return (
    <div className="pointer-events-none absolute z-[45]" style={{ left: x - 40, top: y - 50, width: 80, height: 80 }} aria-hidden>
      {[
        [-18, 18, 0],
        [6, 8, 90],
        [22, 24, 160],
        [-4, 30, 230],
      ].map(([dx, dy, delay], i) => (
        <span
          key={i}
          className="ps-dust absolute bg-amber-100/70"
          style={{ left: 36 + dx, top: 44 + dy, width: 5 - (i % 2) * 2, height: 5 - (i % 2) * 2, animationDelay: `${delay}ms` }}
        />
      ))}
    </div>
  )
}

function SnackFx({ x, y }: { x: number; y: number }) {
  return (
    <div className="pointer-events-none absolute z-[45]" style={{ left: x - 50, top: y - 120, width: 100, height: 100 }} aria-hidden>
      <span className="ps-snack-halo absolute inset-0" />
    </div>
  )
}
