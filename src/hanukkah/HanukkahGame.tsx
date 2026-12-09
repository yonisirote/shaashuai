/**
 * Light the Menorah — the Hanukkah game.
 *
 * One session walks a child through all eight nights, in four movements:
 *
 *   place   → carry the menorah somewhere the street can see it: a window
 *             sill or the open doorway. Interior spots get the amber "not
 *             here"; there is no red, the menorah is never the wrong object.
 *   zoom    → the chosen spot fills the screen.
 *   closeup → night n: tap a colour, tap a cup (the n rightmost, and nothing
 *             marks them), then the match lights the shamash, then the flame
 *             visits each candle left to right.
 *   finale  → night eight lit: back to the room. Snow, the street in the
 *             dark, neighbours stopping at the window, and Maoz Tzur.
 *
 * The same rules as the sukkah game: no words, no fail state, the ↺ button
 * returns the whole game to the opening room at night one.
 */

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { distanceSq, inRect } from '../game/layout'
import { setMuted, sfx } from '../lib/sound'
import { CloseupScene } from './CloseupScene'
import { MenorahArt } from './MenorahArt'
import { RoomScene } from './RoomScene'
import {
  COUCH,
  CUP_X,
  LAST_NIGHT,
  MENORAH_START,
  ROOM_TOP,
  SHAMASH_X,
  SIDEBOARD,
  SPOTS,
  SPOT_BY_ID,
  STAGE,
  TABLE,
  WICK,
  cupsForNight,
  type Spot,
} from './layout'

type Phase = 'place' | 'zoom' | 'closeup' | 'finale'
type SubPhase = 'candles' | 'light' | 'burning'

const EMPTY_BRANCH = (): (string | null)[] => Array.from({ length: 8 }, () => null)
const EMPTY_LIT = (): boolean[] => Array.from({ length: 8 }, () => false)

export default function HanukkahGame() {
  const [scale, setScale] = useState(1)
  const [phase, setPhase] = useState<Phase>('place')
  const [spot, setSpot] = useState<Spot | null>(null)
  const [night, setNight] = useState(1)
  /** Bumped when the candles burn down and the next night begins, so the
   *  corner badge can flash the new number (the key remounts it). */
  const [nightBump, setNightBump] = useState(0)
  const [subPhase, setSubPhase] = useState<SubPhase>('candles')
  const [branchColors, setBranchColors] = useState<(string | null)[]>(EMPTY_BRANCH)
  const [shamashColor, setShamashColor] = useState<string | null>(null)
  const [litBranch, setLitBranch] = useState<boolean[]>(EMPTY_LIT)
  const [shamashLit, setShamashLit] = useState(false)
  const [reject, setReject] = useState<{ cup: number; id: number } | null>(null)
  const [puff, setPuff] = useState<{ cup: number; id: number } | null>(null)
  const [burst, setBurst] = useState<{ x: number; y: number; kind: 'good' | 'hint'; id: number } | null>(null)
  const [carrying, setCarrying] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [finaleColors, setFinaleColors] = useState<{
    branch: (string | null)[]
    shamash: string | null
    litBranch: boolean[]
    shamashLit: boolean
  } | null>(null)

  const stageRef = useRef<HTMLDivElement>(null)
  /** Measured on first use and invalidated on resize: reading the stage rect
   *  on every pointermove would force a layout of the whole room. */
  const stageRect = useRef<{ left: number; top: number; ratio: number } | null>(null)
  const burstTimer = useRef<number | null>(null)
  const rejectTimer = useRef<number | null>(null)
  const puffTimer = useRef<number | null>(null)
  const sequenceTimer = useRef<number | null>(null)

  const nightCups = cupsForNight(night)
  const litCount = nightCups.filter((i) => litBranch[i]).length
  const allSeated = shamashColor !== null && nightCups.every((i) => branchColors[i] !== null)
  const allLit = allSeated && shamashLit && litCount === night
  const nextWick = phase === 'closeup' && subPhase === 'light' && shamashLit && !allLit ? nightCups[litCount] : null

  // Fit the fixed 1200x760 stage to whatever screen we are on.
  useEffect(() => {
    const fit = () => {
      stageRect.current = null
      setScale(Math.min(window.innerWidth / STAGE.w, window.innerHeight / STAGE.h) * 0.99)
    }
    const invalidate = () => {
      stageRect.current = null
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

  // The scaled stage moved: forget the cached rect once the new transform is
  // committed, so the next pointer maps against the real screen position.
  useLayoutEffect(() => {
    stageRect.current = null
  }, [scale])

  // The zoom into the chosen spot.
  useEffect(() => {
    if (phase !== 'zoom') return
    const t = window.setTimeout(() => setPhase('closeup'), 900)
    return () => window.clearTimeout(t)
  }, [phase])

  // Every candle is set: the match appears.
  useEffect(() => {
    if (phase === 'closeup' && subPhase === 'candles' && allSeated) setSubPhase('light')
  }, [phase, subPhase, allSeated])

  // Night eight, fully lit: the street comes to look.
  useEffect(() => {
    if (phase !== 'finale') return
    const t = window.setTimeout(() => sfx.maozTzur(), 450)
    return () => window.clearTimeout(t)
  }, [phase])

  useEffect(
    () => () => {
      for (const t of [burstTimer, rejectTimer, puffTimer, sequenceTimer]) {
        if (t.current) window.clearTimeout(t.current)
      }
    },
    [],
  )

  // ------------------------------------------------------------ placement

  function flash(x: number, y: number, kind: 'good' | 'hint') {
    if (burstTimer.current) window.clearTimeout(burstTimer.current)
    setBurst({ x, y, kind, id: Date.now() })
    burstTimer.current = window.setTimeout(() => setBurst(null), 950)
  }

  function toStage(clientX: number, clientY: number) {
    if (!stageRect.current) {
      const rect = stageRef.current?.getBoundingClientRect()
      if (!rect) return null
      stageRect.current = { left: rect.left, top: rect.top, ratio: rect.width / STAGE.w }
    }
    const r = stageRect.current
    if (!r.ratio) return null
    return { x: (clientX - r.left) / r.ratio, y: (clientY - r.top) / r.ratio }
  }

  function handleMenorahDrop(clientX: number, clientY: number) {
    setCarrying(false)
    if (phase !== 'place') return
    const p = toStage(clientX, clientY)
    if (!p) return

    // Tempting interior spots come first: the table under the window, the
    // couch, the sideboard where it started. Amber, never red.
    if (inRect(TABLE, p.x, p.y) || inRect(COUCH, p.x, p.y) || inRect(SIDEBOARD, p.x, p.y)) {
      sfx.hint()
      flash(p.x, p.y, 'hint')
      return
    }

    const hit = SPOTS.find((sp) => inRect(sp.zone, p.x, p.y))
    if (hit) {
      sfx.correct()
      flash(p.x, p.y, 'good')
      setSpot(hit.id)
      setPhase('zoom')
      return
    }

    // Anywhere else inside: the street cannot see it here either.
    if (p.y > ROOM_TOP) {
      sfx.hint()
      flash(p.x, p.y, 'hint')
    }
    // Above the room line: quietly put it back, like the sukkah's grass.
  }

  // ------------------------------------------------------------ candles

  function pushReject(cup: number) {
    if (rejectTimer.current) window.clearTimeout(rejectTimer.current)
    setReject({ cup, id: Date.now() })
    rejectTimer.current = window.setTimeout(() => setReject(null), 620)
  }

  function pushPuff(cup: number) {
    if (puffTimer.current) window.clearTimeout(puffTimer.current)
    setPuff({ cup, id: Date.now() })
    puffTimer.current = window.setTimeout(() => setPuff(null), 850)
  }

  function clearNight() {
    setBranchColors(EMPTY_BRANCH())
    setShamashColor(null)
    setLitBranch(EMPTY_LIT())
    setShamashLit(false)
    setReject(null)
    setPuff(null)
    if (sequenceTimer.current) window.clearTimeout(sequenceTimer.current)
  }

  /** Which cup a stage point is over, if any. 8 is the shamash. */
  function cupAt(p: { x: number; y: number }): number | null {
    let best: number | null = null
    let bestDx = Number.POSITIVE_INFINITY
    if (Math.abs(p.x - SHAMASH_X) < 64 && p.y >= 292 && p.y <= 486) {
      best = 8
      bestDx = Math.abs(p.x - SHAMASH_X)
    }
    for (let i = 0; i < 8; i++) {
      const dx = Math.abs(p.x - CUP_X[i])
      if (dx < 56 && p.y >= 455 && p.y <= 605 && dx < bestDx) {
        best = i
        bestDx = dx
      }
    }
    return best
  }

  /** A whole candle was released: seat it in a cup, or it goes back to the box. */
  function onCandleDrop(color: string, clientX: number, clientY: number) {
    if (phase !== 'closeup' || subPhase !== 'candles') return
    const p = toStage(clientX, clientY)
    if (!p) return

    const cup = cupAt(p)
    if (cup === null) return // dropped nowhere useful: back to the box, quietly

    if (cup === 8) {
      if (shamashColor) {
        sfx.hint()
        pushReject(8)
        return
      }
      setShamashColor(color)
      sfx.candleSeat()
      return
    }

    if (branchColors[cup]) {
      sfx.hint()
      pushReject(cup)
      return
    }
    // Nothing says which cups are for tonight: the candle shakes off the rest.
    if (!nightCups.includes(cup)) {
      sfx.hint()
      pushReject(cup)
      return
    }
    setBranchColors((prev) => prev.map((v, i) => (i === cup ? color : v)))
    sfx.candleSeat()
  }

  function onTrayGrab() {
    sfx.pick()
  }

  /** Lifting a seated candle off the menorah: it is in the child's hand now. */
  function onCupGrab(cup: number) {
    if (phase !== 'closeup' || subPhase !== 'candles') return
    sfx.pick()
    if (cup === 8) setShamashColor(null)
    else setBranchColors((prev) => prev.map((v, i) => (i === cup ? null : v)))
  }

  function onMatchDrop(clientX: number, clientY: number) {
    if (phase !== 'closeup' || subPhase !== 'light' || shamashLit) return
    const p = toStage(clientX, clientY)
    if (!p) return
    const d = distanceSq(p, { x: SHAMASH_X, y: WICK.shamashY })
    if (d <= WICK.shamashR * WICK.shamashR) {
      setShamashLit(true)
      sfx.flameCatch()
    }
    // Dropped nowhere near the shamash: the match just goes back.
  }

  /** The lit shamash candle's flame merely has to TOUCH the next wick —
   *  no letting go. Called on every move while it is carried. The flame
   *  rides ~65 units above the pointer, so the flame position is tested
   *  first, the pointer as a fallback. */
  function onShamashTouch(clientX: number, clientY: number) {
    if (phase !== 'closeup' || subPhase !== 'light' || !shamashLit || allLit) return
    const p = toStage(clientX, clientY)
    if (!p) return
    const flame = { x: p.x, y: p.y - 65 }

    let target: number | null = null
    let best = Number.POSITIVE_INFINITY
    for (const i of nightCups) {
      if (litBranch[i]) continue
      const wick = { x: CUP_X[i], y: WICK.branchY }
      const d = Math.min(distanceSq(p, wick), distanceSq(flame, wick))
      if (d < best) {
        best = d
        target = i
      }
    }
    if (target === null || best > WICK.r * WICK.r) return // just carrying it around

    if (target !== nextWick) {
      // Right wick, wrong order: it only puffs — once, so a sweep across
      // the row does not spam.
      if (!puff || puff.cup !== target || Date.now() - puff.id > 700) {
        sfx.hint()
        pushPuff(target)
      }
      return
    }

    setLitBranch((prev) => prev.map((v, i) => (i === target ? true : v)))
    sfx.flameCatch()

    if (litCount + 1 === night) {
      setSubPhase('burning')
      sfx.nightDone()
      if (sequenceTimer.current) window.clearTimeout(sequenceTimer.current)
      sequenceTimer.current = window.setTimeout(
        () => {
          // The candles burn down, and the next night begins.
          const finished = {
            branch: branchColors,
            shamash: shamashColor,
            litBranch: EMPTY_LIT().map(() => true),
            shamashLit: true,
          }
          clearNight()
          if (night >= LAST_NIGHT) {
            setFinaleColors(finished)
            setPhase('finale')
          } else {
            setNight(night + 1)
            setNightBump((n) => n + 1)
            setSubPhase('candles')
          }
        },
        4300,
      )
    }
  }

  // ------------------------------------------------------------ hud

  /** Back to the very beginning: the opening room, night one, nothing lit.
   *  The only true no-op is the untouched opening placement state. */
  function restart() {
    if (phase === 'place' && spot === null && night === 1 && subPhase === 'candles' && !carrying) {
      return
    }
    for (const t of [burstTimer, rejectTimer, puffTimer, sequenceTimer]) {
      if (t.current) window.clearTimeout(t.current)
    }
    setBurst(null)
    setCarrying(false)
    setFinaleColors(null)
    setSpot(null)
    setNight(1)
    setNightBump(0)
    setSubPhase('candles')
    clearNight()
    setPhase('place')
  }

  const focus = spot ? SPOT_BY_ID[spot].focus : { x: 600, y: 380 }

  return (
    <div className="hk-root fixed inset-0 overflow-hidden bg-[#0c1a2b]">
      <div
        ref={stageRef}
        className={`absolute left-1/2 top-1/2 overflow-hidden rounded-[28px] ${phase === 'finale' ? 'hk-stage hk-stage--finale' : 'hk-stage'}`}
        style={{ width: STAGE.w, height: STAGE.h, transform: `translate(-50%, -50%) scale(${scale})` }}
      >
        {/* ---------------- the room (placement / zoom / finale) ---------------- */}
        {(phase === 'place' || phase === 'zoom' || phase === 'finale') && (
          <div
            className="absolute inset-0"
            style={{
              transformOrigin: `${(focus.x / STAGE.w) * 100}% ${(focus.y / STAGE.h) * 100}%`,
              transform: `scale(${phase === 'zoom' ? 2.35 : 1})`,
              transition: 'transform 900ms cubic-bezier(.45,0,.2,1)',
            }}
          >
            <RoomScene
              spot={phase === 'place' ? null : spot}
              dragging={carrying && phase === 'place'}
              finale={phase === 'finale'}
              finaleCandles={phase === 'finale' ? (finaleColors ?? undefined) : undefined}
            />
          </div>
        )}

        {/* the menorah waits on the sideboard while we look for a place */}
        {phase === 'place' && (
          <MenorahItem
            x={MENORAH_START.x}
            y={MENORAH_START.y}
            scale={scale}
            onPickup={() => {
              sfx.pick()
              setCarrying(true)
            }}
            onDrop={handleMenorahDrop}
          />
        )}

        {/* ---------------- the close-up ritual ---------------- */}
        {phase === 'closeup' && (
          <CloseupScene
            spot={spot ?? 'windowA'}
            subPhase={subPhase}
            branchColors={branchColors}
            shamashColor={shamashColor}
            litBranch={litBranch}
            shamashLit={shamashLit}
            reject={reject}
            puff={puff}
            nextWick={nextWick}
            stageRef={stageRef}
            onTrayGrab={onTrayGrab}
            onCupGrab={onCupGrab}
            onCandleDrop={onCandleDrop}
            onMatchPickup={() => sfx.matchStrike()}
            onMatchDrop={onMatchDrop}
            onShamashGrab={() => sfx.pick()}
            onShamashTouch={onShamashTouch}
          />
        )}

        {/* a soft vignette that unifies the room, the close-up and the finale */}
        <div className="hk-vignette pointer-events-none absolute inset-0 z-20" aria-hidden />

        {/* ---------------- tonight's number: candles plus the shamash ---------------- */}
        {phase === 'closeup' && (
          <div
            key={`night-badge-${nightBump}`}
            aria-label={`Night ${night}`}
            className={`hk-night-badge absolute left-4 top-4 z-30 flex h-12 items-center gap-2 rounded-full py-1 pl-1.5 pr-3.5${
              nightBump > 0 ? ' hk-night-badge--bump' : ''
            }`}
          >
            <span className="hk-night-badge__icon grid h-9 w-9 shrink-0 place-items-center rounded-full" aria-hidden="true">
              <svg viewBox="0 0 24 24" width={23} height={23} fill="none">
                <ellipse cx={12} cy={5.4} rx={5.4} ry={7} fill="#ffb64a" opacity=".28" />
                <path d="M12 1.6 C14.8 4.4 14.5 7.1 12 9.4 C9.5 7.1 9.2 4.4 12 1.6 Z" fill="#ee8a2c" />
                <path d="M12 4.4 C13.4 6 13.2 7.5 12 8.6 C10.8 7.5 10.6 6 12 4.4 Z" fill="#ffe6a1" />
                <rect x={9.3} y={9.2} width={5.4} height={10} rx={2.1} fill="#fff3cf" stroke="#c99a56" strokeWidth={0.8} />
                <rect x={10.2} y={10.5} width={1.3} height={6.6} rx={0.65} fill="#fff" opacity=".7" />
                <rect x={7.4} y={18.7} width={9.2} height={2.3} rx={1.15} fill="#d9a441" stroke="#8a5a24" strokeWidth={0.7} />
              </svg>
            </span>
            <span className="flex items-baseline gap-1 leading-none">
              <span className="text-[26px] font-extrabold tracking-tight text-[#432c14]">{night}</span>
              <span className="text-[17px] font-bold text-amber-700/85">+1</span>
            </span>
          </div>
        )}

        {/* ---------------- buttons ---------------- */}
        <div className="absolute right-4 top-4 z-30 flex gap-2">
          <button
            onClick={() => {
              window.location.hash = '#/'
            }}
            className="grid h-11 w-11 place-items-center rounded-full bg-white/85 text-[#3a2a1d] shadow-md ring-1 ring-white/70 transition hover:bg-white/95 active:scale-95"
            aria-label="Back to games"
          >
            <BackIcon />
          </button>
          <button
            onClick={() => {
              const next = !isMuted
              setIsMuted(next)
              setMuted(next)
            }}
            className="grid h-11 w-11 place-items-center rounded-full bg-white/85 text-[#3a2a1d] shadow-md ring-1 ring-white/70 transition hover:bg-white/95 active:scale-95"
            aria-label={isMuted ? 'Unmute' : 'Mute'}
          >
            {isMuted ? <MutedIcon /> : <SoundIcon />}
          </button>
          <button
            onClick={restart}
            className={`grid h-11 w-11 place-items-center rounded-full bg-white/85 text-[#3a2a1d] shadow-md ring-1 ring-white/70 transition hover:bg-white/95 active:scale-95 ${
              phase === 'finale' ? 'win-pulse' : ''
            }`}
            aria-label="Start again"
          >
            <RestartIcon />
          </button>
        </div>

        {/* ---------------- drop feedback ---------------- */}
        {burst && (
          <div
            key={`burst-${burst.id}`}
            className="pointer-events-none absolute z-40 grid place-items-center"
            style={{ left: burst.x - 44, top: burst.y - 44, width: 88, height: 88, animation: 'burst 900ms ease-out forwards' }}
          >
            {burst.kind === 'good' ? (
              <div className="grid h-20 w-20 place-items-center rounded-full bg-emerald-500 text-5xl font-black text-white shadow-[0_10px_30px_rgba(16,185,129,.6)] ring-4 ring-emerald-200">
                ✓
              </div>
            ) : (
              <div className="grid h-20 w-20 place-items-center rounded-full bg-amber-400 text-5xl font-black text-white shadow-[0_10px_30px_rgba(245,158,11,.6)] ring-4 ring-amber-200">
                ☝️
              </div>
            )}
          </div>
        )}

        {/* the warm blink that covers each scene change */}
        {(phase === 'closeup' || phase === 'finale') && (
          <div key={`blink-${phase}`} className="hk-blink pointer-events-none absolute inset-0 z-40 bg-[#ffe9b8]" />
        )}
      </div>
    </div>
  )
}

/** HUD icons: plain stroked SVG, so they render identically everywhere. */
function BackIcon() {
  return (
    <svg viewBox="0 0 24 24" width={22} height={22} fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M19 12H5" />
      <path d="m11 6-6 6 6 6" />
    </svg>
  )
}

function SoundIcon() {
  return (
    <svg viewBox="0 0 24 24" width={22} height={22} fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M11 5 6.5 8.5H3.5v7h3L11 19V5Z" />
      <path d="M15 9.2a4 4 0 0 1 0 5.6" />
      <path d="M17.6 6.6a7.5 7.5 0 0 1 0 10.8" />
    </svg>
  )
}

function MutedIcon() {
  return (
    <svg viewBox="0 0 24 24" width={22} height={22} fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M11 5 6.5 8.5H3.5v7h3L11 19V5Z" />
      <path d="M15.5 9.5l5 5" />
      <path d="M20.5 9.5l-5 5" />
    </svg>
  )
}

function RestartIcon() {
  return (
    <svg viewBox="0 0 24 24" width={22} height={22} fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M20 12a8 8 0 1 1-2.34-5.66" />
      <path d="M20 4.5V10h-5.5" />
    </svg>
  )
}

/** The menorah you carry around the room: the same drag pattern as YardItem. */
function MenorahItem({
  x,
  y,
  scale,
  onPickup,
  onDrop,
}: {
  x: number
  y: number
  scale: number
  onPickup: () => void
  onDrop: (clientX: number, clientY: number) => void
}) {
  const start = useRef<{ cx: number; cy: number } | null>(null)
  const [delta, setDelta] = useState({ dx: 0, dy: 0 })
  const [dragging, setDragging] = useState(false)
  /** One carried-object render per frame at most, like YardItem. */
  const deltaLive = useRef({ dx: 0, dy: 0 })
  const deltaFrame = useRef<number | null>(null)
  const cancelDrag = useRef<(() => void) | null>(null)

  useEffect(() => () => cancelDrag.current?.(), [])

  function handleDown(e: React.PointerEvent<HTMLDivElement>) {
    if (start.current) return
    e.preventDefault()
    start.current = { cx: e.clientX, cy: e.clientY }
    setDragging(true)
    setDelta({ dx: 0, dy: 0 })

    const move = (ev: PointerEvent) => {
      const origin = start.current
      if (!origin) return
      deltaLive.current = { dx: ev.clientX - origin.cx, dy: ev.clientY - origin.cy }
      if (deltaFrame.current === null) {
        deltaFrame.current = window.requestAnimationFrame(() => {
          deltaFrame.current = null
          setDelta(deltaLive.current)
        })
      }
    }
    const cleanup = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', cancel)
      if (deltaFrame.current !== null) {
        window.cancelAnimationFrame(deltaFrame.current)
        deltaFrame.current = null
      }
      cancelDrag.current = null
      start.current = null
      deltaLive.current = { dx: 0, dy: 0 }
      setDragging(false)
      setDelta({ dx: 0, dy: 0 })
    }
    const finish = (ev: PointerEvent) => {
      cleanup()
      onDrop(ev.clientX, ev.clientY)
    }
    const cancel = () => cleanup()
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', cancel)
    cancelDrag.current = cleanup
    onPickup()
  }

  return (
    <div
      data-item="menorah"
      aria-label="Menorah"
      onPointerDown={handleDown}
      className={`absolute touch-none select-none ${dragging ? 'z-50 cursor-grabbing' : 'z-30 cursor-grab'}`}
      style={{
        left: x - 60,
        top: y - 92,
        width: 120,
        height: 96,
        transform: `translate(${delta.dx / scale}px, ${delta.dy / scale}px) scale(${dragging ? 1.08 : 1})`,
        transformOrigin: 'center bottom',
        transition: dragging ? 'none' : 'transform 160ms ease-out',
        filter: dragging
          ? 'drop-shadow(0 18px 16px rgba(0,0,0,.35))'
          : 'drop-shadow(0 3px 4px rgba(0,0,0,.22)) drop-shadow(0 0 12px rgba(255,200,110,.3))',
      }}
    >
      <svg viewBox="0 0 120 96" width="100%" height="100%" style={{ overflow: 'visible' }}>
        <MenorahArt
          cx={60}
          baseY={92}
          s={0.19}
          branch={EMPTY_BRANCH()}
          shamash={null}
          litBranch={EMPTY_LIT()}
          shamashLit={false}
        />
      </svg>
    </div>
  )
}
