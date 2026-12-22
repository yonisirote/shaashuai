import { useCallback, useEffect, useRef, useState } from 'react'
import roomUrl from '../../assets/art/hanukkah-room.webp'
import roomNightUrl from '../../assets/art/hanukkah-room-night.webp'
import closeupWindowUrl from '../../assets/art/hanukkah-closeup-window.webp'
import closeupDoorUrl from '../../assets/art/hanukkah-closeup-door.webp'
import menorahUrl from '../../assets/art/hanukkah/menorah.webp'
import matchboxUrl from '../../assets/art/hanukkah/matchbox.webp'
import trayUrl from '../../assets/art/hanukkah/tray.webp'
import mezuzahUrl from '../../assets/art/hanukkah/mezuzah.webp'
import stoolUrl from '../../assets/art/hanukkah/stool.webp'
import neighborDadUrl from '../../assets/art/hanukkah/neighbor-dad.webp'
import neighborMomUrl from '../../assets/art/hanukkah/neighbor-mom.webp'
import neighborBoyUrl from '../../assets/art/hanukkah/neighbor-boy.webp'
import neighborGirlUrl from '../../assets/art/hanukkah/neighbor-girl.webp'
import { GameHud } from '../../components/GameHud'
import {
  Spring1D,
  Spring2D,
  attachCanvasPointer,
  clamp,
  drawFeedbackBurst,
  easeInOutCubic,
  isSoundMuted,
  lerp,
  setMuted,
  setupCanvas,
  sfx,
  startAmbience,
  startHanukkahBgm,
  stopAmbience,
  stopHanukkahMusic,
  useImageMap,
  useViewport,
  type FeedbackKind,
} from '../../engine'
import {
  HanukkahFx,
  drawCloseupScene,
  drawRoomScene,
  type GamePhase,
  type HeldItem,
} from './art'
import {
  CANDLE_COLORS,
  LAST_NIGHT,
  MATCHBOX,
  MENORAH_ROOM_SCALE,
  MENORAH_START,
  SPOT_BY_ID,
  WICK_DY,
  WICK_RADIUS,
  closeupKind,
  closeupLayout,
  cupsForNight,
  evaluateRoomDrop,
  inMatchbox,
  trayWellAt,
  type Pt,
  type SpotId,
} from './layout'

const SOURCES = {
  room: roomUrl,
  roomNight: roomNightUrl,
  closeupWindow: closeupWindowUrl,
  closeupDoor: closeupDoorUrl,
  menorah: menorahUrl,
  matchbox: matchboxUrl,
  tray: trayUrl,
  mezuzah: mezuzahUrl,
  stool: stoolUrl,
  neighborDad: neighborDadUrl,
  neighborMom: neighborMomUrl,
  neighborBoy: neighborBoyUrl,
  neighborGirl: neighborGirlUrl,
} as const

const ZOOM_SECONDS = 0.65
const BURN_SECONDS = 4.2
const BURST_LIFE = 1.05
const SMOKE_THROTTLE_S = 0.7
const HINT_THROTTLE_S = 0.75
const STRIKER_ZONE = { x0: 44, x1: 274, y0: 572, y1: 724 }

interface Burst {
  x: number
  y: number
  kind: FeedbackKind
  t0: number
}

interface GameState {
  scene: 'room' | 'closeup'
  time: number
  // Room state
  menorahPos: Spring2D
  menorahScale: Spring1D
  menorahHeld: boolean
  menorahGrabOffset: Pt
  placedSpot: SpotId | null
  zooming: boolean
  zoomProgress: number
  nightMix: number
  // Closeup state
  spot: SpotId
  night: number
  phase: GamePhase
  closeupAlpha: number
  slots: (number | null)[]
  seat: number[]
  lit: boolean[]
  flame: number[]
  litMix: number
  celebrate: number
  neighbors: number
  burnTimer: number
  held: HeldItem | null
  shamashGrabDy: number
  matchSlide: number
  matchStartX: number
  matchPrevX: number
  matchPrevY: number
  strikerTravel: number
  emberTarget: Pt | null
  emberStrength: number
  shakeTime: number
  shakeAmp: number
  shakeX: number
  lastRejectAt: number
  lastSmokeAt: number
  lastHintAt: number
  wrongWickCup: number | null
  wrongWickSince: number
  bursts: Burst[]
  fx: HanukkahFx
}

function emptyNumberArray(val: number): number[] {
  return Array.from({ length: 9 }, () => val)
}

function emptySlotArray(): (number | null)[] {
  return Array.from({ length: 9 }, () => null)
}

function emptyLitArray(): boolean[] {
  return Array.from({ length: 9 }, () => false)
}

function createInitialState(lowPower: boolean): GameState {
  const fx = new HanukkahFx()
  for (let i = 0; i < 55; i++) fx.stepRoom(0.05, lowPower)
  return {
    scene: 'room',
    time: 0,
    menorahPos: new Spring2D(MENORAH_START.x, MENORAH_START.y, 240, 20),
    menorahScale: new Spring1D(MENORAH_ROOM_SCALE, 300, 18),
    menorahHeld: false,
    menorahGrabOffset: { x: 0, y: 0 },
    placedSpot: null,
    zooming: false,
    zoomProgress: 0,
    nightMix: 0.14,
    spot: 'windowA',
    night: 1,
    phase: 'candles',
    closeupAlpha: 0,
    slots: emptySlotArray(),
    seat: emptyNumberArray(0),
    lit: emptyLitArray(),
    flame: emptyNumberArray(0),
    litMix: 0,
    celebrate: 0,
    neighbors: 0,
    burnTimer: 0,
    held: null,
    shamashGrabDy: 0,
    matchSlide: 0,
    matchStartX: 0,
    matchPrevX: 0,
    matchPrevY: 0,
    strikerTravel: 0,
    emberTarget: null,
    emberStrength: 0,
    shakeTime: 0,
    shakeAmp: 0,
    shakeX: 0,
    lastRejectAt: -10,
    lastSmokeAt: -10,
    lastHintAt: -10,
    wrongWickCup: null,
    wrongWickSince: 0,
    bursts: [],
    fx,
  }
}

function resetNightCandles(g: GameState, nextNight: number): void {
  g.night = nextNight
  g.phase = 'candles'
  g.slots = emptySlotArray()
  g.seat = emptyNumberArray(0)
  g.lit = emptyLitArray()
  g.flame = emptyNumberArray(0)
  g.litMix = 0
  g.celebrate = 0
  g.burnTimer = 0
  g.held = null
  g.matchSlide = 0
  g.emberTarget = null
  g.emberStrength = 0
  g.shakeAmp = 0
  g.shakeX = 0
}

function hitRoomMenorah(pt: Pt, mx: number, my: number): boolean {
  return Math.abs(pt.x - mx) <= 118 && pt.y >= my - 130 && pt.y <= my + 34
}

function hitMatchbox(pt: Pt, matchSlide: number): boolean {
  if (inMatchbox(pt.x, pt.y)) return true
  if (matchSlide > 0.15) {
    return (
      pt.x >= MATCHBOX.x - 48 &&
      pt.x <= MATCHBOX.x + MATCHBOX.w + 16 &&
      pt.y >= MATCHBOX.y - 26 &&
      pt.y <= MATCHBOX.y + MATCHBOX.h + 20
    )
  }
  return false
}

function hitShamashCandle(pt: Pt, spot: SpotId): boolean {
  const layout = closeupLayout(spot)
  return (
    Math.abs(pt.x - layout.shamashCup.x) <= 46 &&
    pt.y >= layout.shamashWick.y - 52 &&
    pt.y <= layout.shamashCup.y + 30
  )
}

function findClosestCupForCandle(pt: Pt, spot: SpotId): number | null {
  const layout = closeupLayout(spot)
  let bestSlot: number | null = null
  let bestDist = 40
  for (let i = 0; i < 9; i++) {
    const cup = i < 8 ? layout.cups[i] : layout.shamashCup
    const dRim = Math.hypot(pt.x - cup.x, pt.y + 10 - cup.y)
    const dBody = Math.hypot(pt.x - cup.x, pt.y - 16 - cup.y)
    const d = Math.min(dRim, dBody)
    if (d <= bestDist) {
      bestDist = d
      bestSlot = i
    }
  }
  return bestSlot
}

function findClosestUnlitBranchWick(
  pt: Pt,
  spot: SpotId,
  activeCups: readonly number[],
  lit: readonly boolean[],
  radius: number,
): number | null {
  const layout = closeupLayout(spot)
  let bestCup: number | null = null
  let bestDist = radius
  for (const cup of activeCups) {
    if (lit[cup]) continue
    const w = layout.wicks[cup]
    const d = Math.hypot(pt.x - w.x, pt.y - w.y)
    if (d <= bestDist) {
      bestDist = d
      bestCup = cup
    }
  }
  return bestCup
}

function stepApproach(cur: number, target: number, rate: number): number {
  if (cur < target) return Math.min(target, cur + rate)
  if (cur > target) return Math.max(target, cur - rate)
  return target
}

export default function HanukkahGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { viewportRef, getCachedRect } = useViewport(canvasRef)
  const { images, ready } = useImageMap(SOURCES)
  const imagesRef = useRef(images)
  imagesRef.current = images

  const [muted, setMutedState] = useState(() => isSoundMuted())
  const [inCloseup, setInCloseup] = useState(false)
  const [night, setNight] = useState(1)
  const [won, setWon] = useState(false)
  const [status, setStatus] = useState('Place the Hanukkiah by a window or doorway.')

  const stateRef = useRef<GameState | null>(null)
  if (!stateRef.current) {
    stateRef.current = createInitialState(viewportRef.current.isLowPower)
  }

  const toggleMute = useCallback(() => {
    const next = !isSoundMuted()
    setMuted(next)
    setMutedState(next)
  }, [])

  const restart = useCallback(() => {
    stopHanukkahMusic()
    stateRef.current = createInitialState(viewportRef.current.isLowPower)
    setInCloseup(false)
    setNight(1)
    setWon(false)
    setStatus('Place the Hanukkiah by a window or doorway.')
    startAmbience('hanukkah')
    startHanukkahBgm()
  }, [viewportRef])

  useEffect(() => {
    startAmbience('hanukkah')
    startHanukkahBgm()
    return () => {
      stopHanukkahMusic()
      stopAmbience()
    }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const updateCursor = (pt: Pt) => {
      const g = stateRef.current
      if (!g) return
      if (g.held || g.menorahHeld) {
        canvas.style.cursor = 'grabbing'
        return
      }
      if (g.scene === 'room') {
        const hover =
          !g.zooming &&
          g.placedSpot === null &&
          hitRoomMenorah(pt, g.menorahPos.x.value, g.menorahPos.y.value)
        canvas.style.cursor = hover ? 'grab' : 'default'
        return
      }
      if (g.phase === 'candles') {
        canvas.style.cursor = trayWellAt(pt.x, pt.y) !== null ? 'grab' : 'default'
        return
      }
      if (g.phase === 'light') {
        const hover = !g.lit[8]
          ? hitMatchbox(pt, g.matchSlide)
          : hitShamashCandle(pt, g.spot)
        canvas.style.cursor = hover ? 'grab' : 'default'
        return
      }
      canvas.style.cursor = 'default'
    }

    return attachCanvasPointer(canvas, () => viewportRef.current, getCachedRect, {
      dragThresholdPx: 7,
      onHoverMove: (pt) => {
        updateCursor(pt)
      },
      onDown: (pt) => {
        const g = stateRef.current
        if (!g) return
        if (g.phase !== 'finale') {
          startAmbience('hanukkah')
          startHanukkahBgm()
        }

        if (g.scene === 'room') {
          if (g.zooming || g.placedSpot !== null) return
          const mx = g.menorahPos.x.value
          const my = g.menorahPos.y.value
          if (!hitRoomMenorah(pt, mx, my)) return

          g.menorahHeld = true
          g.menorahGrabOffset = { x: mx - pt.x, y: my - pt.y }
          g.menorahPos.x.stiffness = 560
          g.menorahPos.y.stiffness = 560
          g.menorahPos.x.damping = 30
          g.menorahPos.y.damping = 30
          g.menorahScale.target = MENORAH_ROOM_SCALE * 1.1
          sfx.pick()
          canvas.style.cursor = 'grabbing'
          return
        }

        if (g.phase === 'candles') {
          const well = trayWellAt(pt.x, pt.y)
          if (well === null) return
          g.held = { kind: 'candle', color: well, x: pt.x, y: pt.y }
          sfx.pick()
          canvas.style.cursor = 'grabbing'
          return
        }

        if (g.phase === 'light') {
          if (!g.lit[8]) {
            if (!hitMatchbox(pt, g.matchSlide)) return
            g.held = { kind: 'match', x: pt.x, y: pt.y, lit: false, flame: 0 }
            g.matchStartX = pt.x
            g.matchPrevX = pt.x
            g.matchPrevY = pt.y
            g.strikerTravel = 0
            sfx.pick()
            canvas.style.cursor = 'grabbing'
            return
          }

          if (hitShamashCandle(pt, g.spot)) {
            const layout = closeupLayout(g.spot)
            g.shamashGrabDy = clamp(layout.shamashCup.y - 10 - pt.y, -10, 82)
            g.held = { kind: 'shamash', x: pt.x, y: pt.y + g.shamashGrabDy }
            sfx.pick()
            canvas.style.cursor = 'grabbing'
          }
        }
      },
      onMove: (pt) => {
        const g = stateRef.current
        if (!g) return

        if (g.scene === 'room') {
          if (!g.menorahHeld) return
          g.menorahPos.setTarget(pt.x + g.menorahGrabOffset.x, pt.y + g.menorahGrabOffset.y)
          return
        }

        if (!g.held) return

        if (g.held.kind === 'candle') {
          g.held.x = pt.x
          g.held.y = pt.y
          return
        }

        if (g.held.kind === 'match') {
          g.held.x = pt.x
          g.held.y = pt.y

          if (!g.held.lit) {
            const inStriker =
              pt.x >= STRIKER_ZONE.x0 &&
              pt.x <= STRIKER_ZONE.x1 &&
              pt.y >= STRIKER_ZONE.y0 &&
              pt.y <= STRIKER_ZONE.y1
            if (inStriker) {
              g.strikerTravel += Math.hypot(pt.x - g.matchPrevX, pt.y - g.matchPrevY)
              if (g.strikerTravel >= 18 || (g.matchStartX < 185 && pt.x >= 195)) {
                g.held.lit = true
                g.held.flame = 0.25
                sfx.matchStrike()
                g.fx.spark(pt.x, pt.y, 12, '#ffb347')
              }
            }
          }

          g.matchPrevX = pt.x
          g.matchPrevY = pt.y

          if (g.held.lit) {
            const layout = closeupLayout(g.spot)
            if (
              Math.hypot(pt.x - layout.shamashWick.x, pt.y - layout.shamashWick.y) <=
              WICK_RADIUS
            ) {
              g.lit[8] = true
              g.flame[8] = 0.16
              g.held = null
              sfx.flameCatch()
              g.fx.spark(layout.shamashWick.x, layout.shamashWick.y, 16, '#ffd970')
              setStatus(`Night ${g.night}: Carry the Shamash left to right to light the candles.`)
              canvas.style.cursor = 'default'
              return
            }
          }
          return
        }

        if (g.held.kind === 'shamash') {
          g.held.x = pt.x
          g.held.y = pt.y + g.shamashGrabDy
          const flamePt: Pt = { x: g.held.x, y: g.held.y + 10 + WICK_DY + 2 }
          const activeCups = cupsForNight(g.night)
          const nextCup = activeCups.find((c) => !g.lit[c])
          if (nextCup === undefined) return

          const hitCup = findClosestUnlitBranchWick(
            flamePt,
            g.spot,
            activeCups,
            g.lit,
            WICK_RADIUS,
          )
          if (hitCup === null) {
            g.wrongWickCup = null
            return
          }

          const layout = closeupLayout(g.spot)
          const wick = layout.wicks[hitCup]
          if (hitCup === nextCup) {
            g.wrongWickCup = null
            g.lit[hitCup] = true
            g.flame[hitCup] = 0.16
            sfx.flameCatch()
            g.fx.spark(wick.x, wick.y, 14, '#ffd970')

            if (activeCups.every((c) => g.lit[c])) {
              g.held = null
              g.seat[8] = 0.86
              g.phase = 'burning'
              g.burnTimer = 0
              sfx.nightDone()
              g.fx.spark(layout.shamashWick.x, layout.shamashWick.y - 8, 18, '#ffe28a')
              setStatus(`Night ${g.night} is glowing.`)
              canvas.style.cursor = 'default'
            }
          } else {
            // Only puff smoke if the Shamash deliberately pauses over an out-of-order wick,
            // not while passing across inner candles on the way to the leftmost candle.
            if (g.wrongWickCup !== hitCup) {
              g.wrongWickCup = hitCup
              g.wrongWickSince = g.time
            } else if (
              g.time - g.wrongWickSince >= 0.3 &&
              g.time - g.lastSmokeAt >= SMOKE_THROTTLE_S
            ) {
              g.lastSmokeAt = g.time
              g.fx.puff(wick.x, wick.y)
              sfx.smokePuff()
            }
          }
        }
      },
      onUp: (pt, moved) => {
        const g = stateRef.current
        if (!g) return

        if (g.scene === 'room') {
          if (!g.menorahHeld) return
          g.menorahHeld = false
          g.menorahPos.x.stiffness = 240
          g.menorahPos.y.stiffness = 240
          g.menorahPos.x.damping = 20
          g.menorahPos.y.damping = 20

          if (!moved) {
            g.menorahPos.setTarget(MENORAH_START.x, MENORAH_START.y)
            g.menorahScale.target = MENORAH_ROOM_SCALE
            updateCursor(pt)
            return
          }

          let drop = evaluateRoomDrop(pt.x, pt.y)
          if (drop !== 'windowA' && drop !== 'windowB' && drop !== 'door') {
            const centerDrop = evaluateRoomDrop(
              g.menorahPos.x.target,
              g.menorahPos.y.target - 35,
            )
            if (centerDrop === 'windowA' || centerDrop === 'windowB' || centerDrop === 'door') {
              drop = centerDrop
            }
          }

          if (drop === 'windowA' || drop === 'windowB' || drop === 'door') {
            const spot = SPOT_BY_ID[drop]
            g.placedSpot = drop
            g.menorahPos.snap(spot.anchor.x, spot.anchor.y)
            g.menorahScale.snap(spot.roomScale)
            g.zooming = true
            g.zoomProgress = 0
            sfx.correct()
            g.fx.spark(spot.anchor.x, spot.anchor.y - 34, 16, '#ffd970')
          } else if (drop === 'interior') {
            g.bursts.push({
              x: clamp(pt.x, 76, 1204),
              y: clamp(pt.y, 76, 644),
              kind: 'hint',
              t0: g.time,
            })
            sfx.hint()
            g.menorahPos.setTarget(MENORAH_START.x, MENORAH_START.y)
            g.menorahPos.y.impulse(-190)
            g.menorahScale.target = MENORAH_ROOM_SCALE
          } else {
            g.menorahPos.setTarget(MENORAH_START.x, MENORAH_START.y)
            g.menorahScale.target = MENORAH_ROOM_SCALE
          }
          updateCursor(pt)
          return
        }

        if (g.phase === 'candles' && g.held?.kind === 'candle') {
          const bestSlot = findClosestCupForCandle(g.held, g.spot)
          if (bestSlot !== null) {
            const activeCups = cupsForNight(g.night)
            if (bestSlot === 8 || activeCups.includes(bestSlot)) {
              const layout = closeupLayout(g.spot)
              const cupPt = bestSlot < 8 ? layout.cups[bestSlot] : layout.shamashCup
              g.slots[bestSlot] = g.held.color
              g.seat[bestSlot] = 0
              sfx.candleSeat()
              g.fx.spark(cupPt.x, cupPt.y - 8, 7, CANDLE_COLORS[g.held.color])

              if (g.slots[8] !== null && activeCups.every((c) => g.slots[c] !== null)) {
                g.phase = 'light'
                setStatus(`Night ${g.night}: Strike a match and light the Shamash.`)
              }
            } else if (g.time - g.lastRejectAt >= 0.35) {
              g.lastRejectAt = g.time
              sfx.candleReject()
              g.shakeAmp = 8
              g.shakeTime = 0
            }
          }
          g.held = null
          updateCursor(pt)
          return
        }

        if (g.held?.kind === 'match' && moved) {
          const layout = closeupLayout(g.spot)
          const activeCups = cupsForNight(g.night)
          const directBranch = findClosestUnlitBranchWick(
            pt,
            g.spot,
            activeCups,
            g.lit,
            WICK_RADIUS * 0.9,
          )
          const nearShamash =
            Math.hypot(pt.x - layout.shamashWick.x, pt.y - layout.shamashWick.y) <=
            WICK_RADIUS * 0.9
          if (!g.held.lit && (nearShamash || directBranch !== null)) {
            if (g.time - g.lastHintAt >= HINT_THROTTLE_S) {
              g.lastHintAt = g.time
              g.bursts.push({
                x: MATCHBOX.x + MATCHBOX.w - 37,
                y: MATCHBOX.y - 6,
                kind: 'hint',
                t0: g.time,
              })
              sfx.hint()
            }
          } else if (g.held.lit && directBranch !== null) {
            if (g.time - g.lastHintAt >= HINT_THROTTLE_S) {
              g.lastHintAt = g.time
              const w = layout.wicks[directBranch]
              g.bursts.push({ x: w.x, y: w.y - 8, kind: 'hint', t0: g.time })
              sfx.hint()
            }
          }
        }

        if (g.held?.kind === 'shamash') {
          g.seat[8] = 0.86
          g.wrongWickCup = null
        }
        g.held = null
        updateCursor(pt)
      },
      onCancel: () => {
        const g = stateRef.current
        if (!g) return
        if (g.scene === 'room' && g.menorahHeld) {
          g.menorahHeld = false
          g.menorahPos.x.stiffness = 240
          g.menorahPos.y.stiffness = 240
          g.menorahPos.x.damping = 20
          g.menorahPos.y.damping = 20
          g.menorahPos.setTarget(MENORAH_START.x, MENORAH_START.y)
          g.menorahScale.target = MENORAH_ROOM_SCALE
        }
        if (g.held?.kind === 'shamash') {
          g.seat[8] = 0.86
          g.wrongWickCup = null
        }
        g.held = null
        canvas.style.cursor = 'default'
      },
    })
  }, [getCachedRect, viewportRef])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d', { alpha: false })
    if (!canvas || !ctx) return
    let raf = 0
    let last = performance.now()

    const frame = (now: number) => {
      if (document.hidden) return
      raf = requestAnimationFrame(frame)
      const g = stateRef.current
      if (!g) return

      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000))
      last = now
      g.time += dt

      const vp = viewportRef.current
      const imgs = imagesRef.current

      // --- step simulation ---
      if (g.scene === 'room') {
        g.fx.stepRoom(dt, vp.isLowPower)
        g.menorahPos.step(dt)
        g.menorahScale.step(dt)

        if (g.zooming && g.placedSpot) {
          const zoomDur = vp.reducedMotion ? 0.25 : ZOOM_SECONDS
          g.zoomProgress = Math.min(1, g.zoomProgress + dt / zoomDur)
          const eased = easeInOutCubic(g.zoomProgress)
          g.nightMix = lerp(0.14, 0.9, eased)

          if (g.zoomProgress >= 1) {
            g.scene = 'closeup'
            g.zooming = false
            g.spot = g.placedSpot
            g.closeupAlpha = 0
            resetNightCandles(g, 1)
            const kind = closeupKind(g.spot)
            for (let i = 0; i < 55; i++) g.fx.stepCloseup(0.05, kind, vp.isLowPower)
            setInCloseup(true)
            setNight(1)
            setStatus('Night 1: Place the Shamash and 1 candle.')
          }
        }
      } else {
        g.fx.stepCloseup(dt, closeupKind(g.spot), vp.isLowPower)
        g.closeupAlpha = Math.min(1, g.closeupAlpha + dt * 4)

        for (let i = 0; i < 9; i++) {
          if (g.slots[i] !== null) {
            g.seat[i] = Math.min(1, g.seat[i] + dt * 4.4)
          } else {
            g.seat[i] = 0
          }
          g.flame[i] = stepApproach(g.flame[i], g.lit[i] ? 1 : 0, dt * 3.8)
        }

        if (g.held?.kind === 'match' && g.held.lit) {
          g.held.flame = Math.min(1, g.held.flame + dt * 6)
        }

        const wantSlide = g.phase === 'light' && !g.lit[8] ? 1 : 0
        g.matchSlide = stepApproach(g.matchSlide, wantSlide, dt * 4.2)

        const activeCups = cupsForNight(g.night)
        const totalNeeded = activeCups.length + 1
        let litCount = g.lit[8] ? 1 : 0
        for (const c of activeCups) {
          if (g.lit[c]) litCount += 1
        }
        g.litMix = stepApproach(g.litMix, clamp(litCount / totalNeeded, 0, 1), dt * 2.4)

        if (g.shakeAmp > 0.12) {
          g.shakeTime += dt
          g.shakeAmp *= Math.exp(-dt * 11)
          g.shakeX = Math.sin(g.shakeTime * 54) * g.shakeAmp
        } else {
          g.shakeAmp = 0
          g.shakeX = 0
        }

        const layout = closeupLayout(g.spot)
        let targetEmber: Pt | null = null
        let targetStrength = 0
        if (g.phase === 'light') {
          if (!g.lit[8]) {
            if (g.held?.kind === 'match' && g.held.lit) {
              targetEmber = layout.shamashWick
              targetStrength = 0.95
            }
          } else {
            const nextCup = activeCups.find((c) => !g.lit[c])
            if (nextCup !== undefined) {
              targetEmber = layout.wicks[nextCup]
              targetStrength = g.held?.kind === 'shamash' ? 0.95 : 0.48
            }
          }
        }
        if (targetEmber) g.emberTarget = targetEmber
        g.emberStrength = stepApproach(g.emberStrength, targetStrength, dt * 5)
        if (g.emberStrength <= 0.01 && targetStrength === 0) {
          g.emberTarget = null
        }

        if (g.phase === 'burning') {
          g.burnTimer += dt
          g.celebrate = Math.min(1, g.celebrate + dt * 1.3)
          if (g.burnTimer >= BURN_SECONDS) {
            if (g.night < LAST_NIGHT) {
              const nextNight = g.night + 1
              resetNightCandles(g, nextNight)
              setNight(nextNight)
              setStatus(
                `Night ${nextNight}: Place the Shamash and ${nextNight} candles.`,
              )
            } else {
              g.phase = 'finale'
              sfx.maozTzur()
              setWon(true)
              setStatus('Chag Sameach! All eight nights are lit.')
            }
          }
        } else if (g.phase === 'finale') {
          g.celebrate = 1
          g.neighbors = Math.min(1, g.neighbors + dt * 0.45)
          if (!vp.reducedMotion && Math.random() < dt * 4.5) {
            const slot = Math.floor(Math.random() * 9)
            const w = slot < 8 ? layout.wicks[slot] : layout.shamashWick
            g.fx.spark(w.x + (Math.random() - 0.5) * 16, w.y - 12, 1, '#ffe48c')
          }
        }
      }

      if (g.bursts.length > 0) {
        let expired = false
        for (let i = 0; i < g.bursts.length; i++) {
          if (g.time - g.bursts[i].t0 >= BURST_LIFE) {
            expired = true
            break
          }
        }
        if (expired) {
          let write = 0
          for (let i = 0; i < g.bursts.length; i++) {
            const b = g.bursts[i]
            if (g.time - b.t0 < BURST_LIFE) g.bursts[write++] = b
          }
          g.bursts.length = write
        }
      }

      // --- draw ---
      setupCanvas(canvas, ctx, vp)
      const bounds = vp.worldBounds
      ctx.fillStyle = '#14111c'
      ctx.fillRect(bounds.minX, bounds.minY, bounds.width, bounds.height)

      if (g.scene === 'room' || g.closeupAlpha < 1) {
        const focus = g.placedSpot ? SPOT_BY_ID[g.placedSpot].focus : { x: 640, y: 360 }
        const zoom = g.scene === 'closeup' ? 1 : easeInOutCubic(g.zoomProgress)
        drawRoomScene(
          ctx,
          bounds,
          imgs,
          {
            nightMix: g.nightMix,
            zoom,
            focus,
            menorah: {
              x: g.menorahPos.x.value,
              y: g.menorahPos.y.value,
              scale: g.menorahScale.value,
              held: g.menorahHeld,
            },
            placed: g.placedSpot,
          },
          g.fx,
          g.time,
        )
      }

      if (g.scene === 'closeup') {
        drawCloseupScene(
          ctx,
          bounds,
          imgs,
          {
            spot: g.spot,
            night: g.night,
            phase: g.phase,
            slots: g.slots,
            seat: g.seat,
            flame: g.flame,
            litMix: g.litMix,
            celebrate: g.celebrate,
            held: g.held,
            matchSlide: g.matchSlide,
            emberTarget: g.emberTarget,
            emberStrength: g.emberStrength,
            shakeX: g.shakeX,
            neighbors: g.neighbors,
            alpha: g.closeupAlpha,
          },
          g.fx,
          g.time,
        )
      }

      for (const b of g.bursts) {
        drawFeedbackBurst(ctx, b.x, b.y, b.kind, (g.time - b.t0) / BURST_LIFE)
      }
    }

    const onVisibility = () => {
      cancelAnimationFrame(raf)
      if (document.hidden) return
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }

    document.addEventListener('visibilitychange', onVisibility)
    if (!document.hidden) raf = requestAnimationFrame(frame)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      cancelAnimationFrame(raf)
    }
  }, [viewportRef])

  return (
    <div
      className="fixed inset-0 overflow-hidden bg-[#14111c]"
      style={{ opacity: ready ? 1 : 0.94 }}
    >
      <canvas ref={canvasRef} aria-hidden="true" className="game-canvas-surface" />
      <GameHud
        tone={inCloseup ? 'dark' : 'light'}
        muted={muted}
        onToggleMute={toggleMute}
        onRestart={restart}
        won={won}
        leftSlot={
          inCloseup ? (
            <div
              key={night}
              className="hud-badge-bump flex items-center gap-1.5 rounded-full border border-amber-200/35 bg-[#181420]/75 px-3 py-1.5 text-sm font-bold tracking-wide text-amber-50 shadow-[0_6px_18px_rgba(0,0,0,0.4)] backdrop-blur-md"
              aria-label={`Night ${night} of ${LAST_NIGHT}`}
            >
              <svg viewBox="0 0 18 24" className="h-4 w-3 shrink-0" aria-hidden="true">
                <path
                  d="M9 1 C11.8 4.4 12.6 7.4 10.7 9.4 C9.6 10.5 8.4 10.5 7.3 9.4 C5.4 7.4 6.2 4.4 9 1 Z"
                  fill="#ffcf54"
                />
                <path d="M9 3.6 C10.3 5.5 10.6 7.4 9.7 8.4 C9.2 9 8.8 9 8.3 8.4 C7.4 7.4 7.7 5.5 9 3.6 Z" fill="#fff8d6" />
                <rect x="6.3" y="10.8" width="5.4" height="11.5" rx="1.6" fill="#fef3c7" stroke="#b47b34" strokeWidth="1" />
              </svg>
              <span className="tabular-nums">
                {night} / {LAST_NIGHT}
              </span>
            </div>
          ) : null
        }
        statusMessage={status}
      />
    </div>
  )
}
