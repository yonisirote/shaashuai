import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ParticlePool,
  Spring1D,
  Spring2D,
  attachCanvasPointer,
  clamp,
  drawBackdrop,
  drawFeedbackBurst,
  drawSunbeams,
  isSoundMuted,
  setMuted,
  setupCanvas,
  sfx,
  softShadow,
  startAmbience,
  stopAmbience,
  unlockAudio,
  useImageMap,
  useViewport,
  type FeedbackKind,
} from '../../engine'
import { GameHud } from '../../components/GameHud'
import dayUrl from '../../assets/art/sukkah-day.webp'
import nightUrl from '../../assets/art/sukkah-night.webp'
import wallWoodUrl from '../../assets/art/sukkah/wall-wood-panels.webp'
import wallStoneUrl from '../../assets/art/sukkah/wall-stone.webp'
import wallBricksUrl from '../../assets/art/sukkah/wall-bricks.webp'
import wallCurtainUrl from '../../assets/art/sukkah/wall-tied-curtain.webp'
import wallMetalUrl from '../../assets/art/sukkah/wall-metal.webp'
import ornPomUrl from '../../assets/art/sukkah/ornament-pomegranate.webp'
import ornEtrogUrl from '../../assets/art/sukkah/ornament-etrog.webp'
import { ITEMS, ITEM_BY_ID, SPRITE_H, SPRITE_W, type ItemId } from './items'
import {
  ITEM_DRAW_H,
  ITEM_DRAW_W,
  ITEM_HIT_R,
  emptySlots,
  evaluateDrop,
  getPavilionGeometry,
  getTraySpotsForStage,
  hitBuildSpot,
  schachComplete,
  schachFilledCount,
  wallsComplete,
  wallsFilledCount,
  type BuildSpot,
  type BuildSpotId,
  type PavilionGeometry,
  type SukkahStage,
  type YardSpot,
} from './layout'
import {
  drawBuildSpots,
  drawFinale,
  drawPavilion,
  drawSkyBlockEffect,
  drawWindGust,
  type SkyBlockAnim,
  type WindGustAnim,
} from './pavilion'

const SOURCES = {
  day: dayUrl,
  night: nightUrl,
  'wall:wood-panels': wallWoodUrl,
  'wall:stone': wallStoneUrl,
  'wall:bricks': wallBricksUrl,
  'wall:tied-curtain': wallCurtainUrl,
  'wall:metal-wall': wallMetalUrl,
  'orn:pomegranate': ornPomUrl,
  'orn:etrog': ornEtrogUrl,
  ...(Object.fromEntries(ITEMS.map((it) => [it.id, it.src])) as Record<ItemId, string>),
}

interface ItemState {
  id: ItemId
  home: YardSpot
  pos: Spring2D
  scale: Spring1D
  tilt: Spring1D
  placed: boolean
  seed: number
}

interface Drag {
  id: ItemId
  startX: number
  startY: number
  moved: boolean
}

interface Burst {
  x: number
  y: number
  kind: FeedbackKind
  t0: number
}

const BURST_LIFE = 1.1
const REST_STIFF = 220
const REST_DAMP = 20
const HELD_STIFF = 620
const HELD_DAMP = 32
const LIFT_Y = -22

const WALL_SFX: Record<string, 'wood' | 'stone' | 'bricks' | 'canvas' | 'metal'> = {
  'wood-panels': 'wood',
  stone: 'stone',
  bricks: 'bricks',
  'tied-curtain': 'canvas',
  'metal-wall': 'metal',
}

function makeStageItems(stage: SukkahStage): ItemState[] {
  return getTraySpotsForStage(stage).map((spot, i) => {
    const pos = new Spring2D(spot.x, spot.y + 84, REST_STIFF, REST_DAMP)
    pos.setTarget(spot.x, spot.y)
    return {
      id: spot.id,
      home: spot,
      pos,
      scale: new Spring1D(0.75, 280, 16),
      tilt: new Spring1D(0, 200, 12),
      placed: false,
      seed: i * 1.7,
    }
  })
}

export default function SukkahGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { viewportRef, getCachedRect } = useViewport(canvasRef)
  const { images, ready } = useImageMap(SOURCES)
  const imagesRef = useRef(images)
  imagesRef.current = images

  const [muted, setMutedState] = useState(() => isSoundMuted())
  const [stageUI, setStageUI] = useState<SukkahStage>('spot')
  const [wallCountUI, setWallCountUI] = useState(0)
  const [schachCountUI, setSchachCountUI] = useState(0)
  const [isWon, setIsWon] = useState(false)
  const [dark, setDark] = useState(false)
  const [status, setStatus] = useState('Choose an open sunny spot under the sky to build the sukkah.')

  const stageRef = useRef<SukkahStage>('spot')
  const geoRef = useRef<PavilionGeometry | null>(null)
  const framePopRef = useRef(0)
  const hoveredSpotRef = useRef<BuildSpotId | null>(null)
  const rejectedSpotsRef = useRef<Set<BuildSpotId>>(new Set())
  const skyBlocksRef = useRef<SkyBlockAnim[]>([])
  const windGustsRef = useRef<WindGustAnim[]>([])

  const itemsRef = useRef<ItemState[]>([])
  const slotsRef = useRef<Record<string, ItemId | null>>(emptySlots())
  const agesRef = useRef<Record<string, number>>({})
  const dragRef = useRef<Drag | null>(null)
  const burstsRef = useRef<Burst[]>([])
  const particlesRef = useRef(new ParticlePool(360))
  const clockRef = useRef(0)
  const nightRef = useRef(0)
  const openSkyFlashRef = useRef<{ x: number; t0: number } | null>(null)
  const winAtRef = useRef<number | null>(null)
  const wonRef = useRef(false)
  const darkRef = useRef(false)

  const spawnBurst = useCallback((x: number, y: number, kind: FeedbackKind) => {
    burstsRef.current.push({ x, y, kind, t0: clockRef.current })
  }, [])

  const spawnDust = useCallback((x: number, y: number, role: 'wall' | 'schach') => {
    const p = particlesRef.current
    const leafColors = ['#6ea04a', '#8bbd5a', '#4f8a3c', '#b6c96a']
    const dustColors = ['#d9c39a', '#c9ae86', '#e6d3ae']
    p.burst(role === 'schach' ? 15 : 12, (i) => {
      const a = (i / 12) * Math.PI * 2 + Math.random() * 0.4
      const sp = 70 + Math.random() * 110
      return role === 'schach'
        ? {
            kind: 'leaf' as const,
            x,
            y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp - 40,
            ay: 160,
            size: 6 + Math.random() * 4,
            rot: Math.random() * 6,
            vrot: (Math.random() - 0.5) * 6,
            life: 0.9 + Math.random() * 0.5,
            color: leafColors[i % leafColors.length],
          }
        : {
            kind: 'dust' as const,
            x,
            y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp * 0.6 - 20,
            ay: 60,
            size: 4 + Math.random() * 5,
            life: 0.6 + Math.random() * 0.4,
            color: dustColors[i % dustColors.length],
            alpha: 0.7,
          }
    })
    p.burst(6, (i) => ({
      kind: 'sparkle' as const,
      x: x + (Math.random() - 0.5) * 40,
      y: y + (Math.random() - 0.5) * 30,
      vy: -30 - Math.random() * 30,
      size: 7 + (i % 3) * 2,
      life: 0.8,
      color: '#fff1a8',
    }))
  }, [])

  const spawnWindLeaves = useCallback((x: number, y: number, dir: -1 | 1) => {
    const p = particlesRef.current
    const colors = ['#7cb352', '#a3cc6e', '#e8f5ff', '#d4e9ff']
    p.burst(18, (i) => ({
      kind: i % 2 === 0 ? 'leaf' : 'dust',
      x: x + (Math.random() - 0.5) * 80,
      y: y + (Math.random() - 0.5) * 90,
      vx: dir * (180 + Math.random() * 220),
      vy: -30 + (Math.random() - 0.5) * 90,
      ay: 40,
      size: 5 + Math.random() * 4,
      rot: Math.random() * 6,
      vrot: dir * (6 + Math.random() * 8),
      life: 0.75 + Math.random() * 0.4,
      color: colors[i % colors.length],
      alpha: 0.85,
    }))
  }, [])

  const enterStage = useCallback((next: SukkahStage) => {
    stageRef.current = next
    setStageUI(next)
    dragRef.current = null
    if (next === 'walls' || next === 'schach') {
      const nextItems = makeStageItems(next)
      for (const it of nextItems) it.scale.target = 1
      itemsRef.current = nextItems
    } else {
      itemsRef.current = []
    }
  }, [])

  const restart = useCallback(() => {
    stageRef.current = 'spot'
    geoRef.current = null
    framePopRef.current = 0
    hoveredSpotRef.current = null
    rejectedSpotsRef.current = new Set()
    skyBlocksRef.current = []
    windGustsRef.current = []
    itemsRef.current = []
    slotsRef.current = emptySlots()
    agesRef.current = {}
    dragRef.current = null
    burstsRef.current = []
    particlesRef.current.clear()
    nightRef.current = 0
    openSkyFlashRef.current = null
    winAtRef.current = null
    wonRef.current = false
    darkRef.current = false
    setStageUI('spot')
    setWallCountUI(0)
    setSchachCountUI(0)
    setIsWon(false)
    setDark(false)
    setStatus('Choose an open sunny spot under the sky to build the sukkah.')
    startAmbience('sukkah-day')
  }, [])

  // Ambience lifecycle
  useEffect(() => {
    startAmbience('sukkah-day')
    return () => stopAmbience()
  }, [])

  // Pointer interaction across all 3 stages
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    return attachCanvasPointer(canvas, () => viewportRef.current, getCachedRect, {
      dragThresholdPx: 6,
      onHoverMove: (pt) => {
        if (stageRef.current === 'spot') {
          const hit = hitBuildSpot(pt.x, pt.y)
          hoveredSpotRef.current = hit?.id ?? null
        } else {
          hoveredSpotRef.current = null
        }
      },
      onDown: (pt) => {
        unlockAudio()
        if (wonRef.current) return

        // Stage 1: tap one of the 4 yard spots
        if (stageRef.current === 'spot') {
          const spot: BuildSpot | null = hitBuildSpot(pt.x, pt.y)
          if (!spot) return
          if (spot.valid) {
            geoRef.current = getPavilionGeometry(spot.cx, spot.groundY)
            framePopRef.current = 0.01
            openSkyFlashRef.current = { x: spot.cx, t0: clockRef.current }
            hoveredSpotRef.current = null
            sfx.placeWall('wood')
            spawnBurst(spot.cx, spot.groundY - 120, 'good')
            spawnDust(spot.cx, spot.groundY - 16, 'wall')
            enterStage('walls')
            setStatus('Great open sky spot! Now drag 3 sturdy walls onto the sukkah frame.')
          } else {
            rejectedSpotsRef.current.add(spot.id)
            skyBlocksRef.current.push({ spot, t0: clockRef.current })
            sfx.hint()
            spawnBurst(spot.cx, (spot.blockerY ?? 290) + 12, 'bad')
            setStatus(
              spot.blocker === 'porch'
                ? 'Not under the balcony! The roof blocks the open sky.'
                : 'Not under the tree! The branches block the open sky.',
            )
          }
          return
        }

        // Stages 2 & 3: drag wall or schach items from the yard tray
        let best: ItemState | null = null
        let bestD = ITEM_HIT_R * ITEM_HIT_R
        for (const it of itemsRef.current) {
          if (it.placed) continue
          const dx = it.pos.x.value - pt.x
          const dy = it.pos.y.value - pt.y
          const d = dx * dx + dy * dy
          if (d <= bestD) {
            bestD = d
            best = it
          }
        }
        if (!best) return
        const arr = itemsRef.current
        arr.splice(arr.indexOf(best), 1)
        arr.push(best)
        best.pos.x.stiffness = HELD_STIFF
        best.pos.y.stiffness = HELD_STIFF
        best.pos.x.damping = HELD_DAMP
        best.pos.y.damping = HELD_DAMP
        best.pos.setTarget(pt.x, pt.y + LIFT_Y)
        best.scale.target = 1.18
        best.scale.impulse(5)
        dragRef.current = { id: best.id, startX: pt.x, startY: pt.y, moved: false }
        sfx.pick()
        setStatus(`Picked up ${ITEM_BY_ID[best.id].label}.`)
      },
      onMove: (pt, moved) => {
        if (stageRef.current === 'spot') {
          hoveredSpotRef.current = hitBuildSpot(pt.x, pt.y)?.id ?? null
          return
        }
        const d = dragRef.current
        if (!d) return
        if (moved) d.moved = true
        const it = itemsRef.current.find((i) => i.id === d.id)
        it?.pos.setTarget(pt.x, pt.y + LIFT_Y)
      },
      onUp: (pt) => {
        const d = dragRef.current
        dragRef.current = null
        if (!d) return
        const it = itemsRef.current.find((i) => i.id === d.id)
        if (!it) return
        it.pos.x.stiffness = REST_STIFF
        it.pos.y.stiffness = REST_STIFF
        it.pos.x.damping = REST_DAMP
        it.pos.y.damping = REST_DAMP
        it.scale.target = 1

        const geo = geoRef.current
        if (!geo) {
          it.pos.setTarget(it.home.x, it.home.y)
          return
        }
        const dropX = pt.x
        const dropY = pt.y + LIFT_Y
        const nearHome = Math.hypot(pt.x - it.home.x, pt.y - it.home.y) < 68
        if (!d.moved || nearHome) {
          it.pos.setTarget(it.home.x, it.home.y)
          return
        }

        const stage = stageRef.current
        const res = evaluateDrop(stage, it.id, dropX, dropY, slotsRef.current, geo)
        const item = ITEM_BY_ID[it.id]

        if (res.outcome === 'place' && res.slotId) {
          const slot = geo.slots.find((s) => s.id === res.slotId)
          slotsRef.current[res.slotId] = it.id
          agesRef.current[res.slotId] = 0
          it.placed = true

          if (slot) {
            spawnBurst(slot.cx, slot.kind === 'wall' ? slot.cy - 36 : slot.cy - 8, 'good')
            spawnDust(slot.cx, slot.kind === 'wall' ? slot.cy + 64 : slot.cy, slot.kind)
          }

          if (item.role === 'wall') {
            sfx.placeWall(WALL_SFX[it.id] ?? 'wood')
            const wc = wallsFilledCount(slotsRef.current)
            setWallCountUI(wc)
            if (wallsComplete(slotsRef.current)) {
              enterStage('schach')
              setStatus('All 3 sturdy walls are up! Now add kosher natural schach to the roof.')
            } else {
              setStatus(`Placed ${item.label} as a sturdy wall (${wc} of 3).`)
            }
          } else {
            sfx.placeSchach()
            const sc = schachFilledCount(slotsRef.current)
            setSchachCountUI(sc)
            if (schachComplete(slotsRef.current)) {
              enterStage('finale')
              winAtRef.current = clockRef.current + 0.85
              setStatus('The sukkah is complete!')
            } else {
              setStatus(`Placed ${item.label} on the roof (${sc} of 4).`)
            }
          }
        } else if (res.outcome === 'wind') {
          // Playful wind gust blows the flimsy wall item spinning back to the yard!
          const dir: -1 | 1 = it.home.x >= dropX ? 1 : -1
          windGustsRef.current.push({ x: dropX, y: dropY, dir, t0: clockRef.current })
          spawnWindLeaves(dropX, dropY, dir)
          it.pos.x.velocity = dir * 680
          it.pos.y.velocity = -160
          it.tilt.impulse(dir * 14)
          it.pos.setTarget(it.home.x, it.home.y)
          sfx.windGust()
          setStatus(`${item.label} blows away in the wind! Walls must stand sturdy.`)
        } else if (res.outcome === 'hint') {
          it.pos.setTarget(it.home.x, it.home.y)
          spawnBurst(dropX, dropY - 18, 'hint')
          sfx.hint()
          setStatus(
            item.role === 'schach'
              ? 'Place natural schach on top of the roof rafters.'
              : 'Place walls upright between the wooden posts.',
          )
        } else if (res.outcome === 'wrong') {
          it.pos.setTarget(it.home.x, it.home.y)
          spawnBurst(dropX, dropY - 18, 'bad')
          sfx.wrong()
          const msg =
            res.rejectKind === 'not-plant'
              ? 'Metal does not grow from the ground, so it cannot be schach.'
              : res.rejectKind === 'blocks-sky'
                ? 'A plastic tarp is man-made and blocks the stars.'
                : 'A finished wooden stool cannot be used as schach.'
          setStatus(msg)
        } else {
          it.pos.setTarget(it.home.x, it.home.y)
        }
      },
      onCancel: () => {
        const d = dragRef.current
        dragRef.current = null
        if (!d) return
        const it = itemsRef.current.find((i) => i.id === d.id)
        if (!it) return
        it.pos.x.stiffness = REST_STIFF
        it.pos.y.stiffness = REST_STIFF
        it.pos.x.damping = REST_DAMP
        it.pos.y.damping = REST_DAMP
        it.scale.target = 1
        it.pos.setTarget(it.home.x, it.home.y)
      },
    })
  }, [viewportRef, getCachedRect, spawnBurst, spawnDust, spawnWindLeaves, enterStage])

  // Render loop
  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    let raf = 0
    let last = performance.now()

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      clockRef.current += dt
      const t = clockRef.current
      const vp = viewportRef.current
      const imgs = imagesRef.current
      const particles = particlesRef.current
      const stage = stageRef.current
      const geo = geoRef.current

      // --- update
      for (const key of Object.keys(agesRef.current)) agesRef.current[key] += dt
      if (geo && framePopRef.current < 1) {
        framePopRef.current = Math.min(1, framePopRef.current + dt / 0.45)
      }

      const drag = dragRef.current
      for (const it of itemsRef.current) {
        if (it.placed) continue
        it.pos.step(dt)
        it.scale.step(dt)
        const held = drag?.id === it.id
        const vx = it.pos.x.velocity
        it.tilt.target = held ? clamp(vx * 0.0011, -0.38, 0.38) : 0
        it.tilt.step(dt)
      }

      if (winAtRef.current !== null && !wonRef.current && t >= winAtRef.current) {
        wonRef.current = true
        setIsWon(true)
        startAmbience('sukkah-night')
        sfx.win()
        const cx = geo?.cx ?? 430
        particles.burst(34, (i) => ({
          kind: 'sparkle' as const,
          x: cx + (Math.random() - 0.5) * 400,
          y: 260 + Math.random() * 210,
          vx: (Math.random() - 0.5) * 60,
          vy: -40 - Math.random() * 50,
          size: 8 + (i % 4) * 2,
          life: 1.4 + Math.random(),
          color: i % 2 ? '#ffe39a' : '#fff6d0',
        }))
        setStatus('Chag Sameach! The sukkah is built and glowing under the stars.')
      }

      if (wonRef.current) {
        nightRef.current = Math.min(1, nightRef.current + dt / 2.8)
        if (!darkRef.current && nightRef.current > 0.55) {
          darkRef.current = true
          setDark(true)
        }
        if (!vp.reducedMotion && Math.random() < dt * 9) {
          const cx = geo?.cx ?? 430
          particles.spawn({
            kind: 'firefly',
            x: cx + (Math.random() - 0.5) * 480,
            y: 250 + Math.random() * 300,
            vx: (Math.random() - 0.5) * 24,
            vy: (Math.random() - 0.5) * 18,
            size: 3 + Math.random() * 2,
            life: 4 + Math.random() * 3,
          })
        }
      }

      particles.update(dt)
      burstsRef.current = burstsRef.current.filter((b) => t - b.t0 < BURST_LIFE)
      skyBlocksRef.current = skyBlocksRef.current.filter((a) => t - a.t0 < 1.35)
      windGustsRef.current = windGustsRef.current.filter((w) => t - w.t0 < 0.85)
      if (openSkyFlashRef.current && t - openSkyFlashRef.current.t0 > 1.4) {
        openSkyFlashRef.current = null
      }

      // --- draw
      setupCanvas(canvas, ctx, vp)
      const bounds = vp.worldBounds
      ctx.fillStyle = '#2d3a22'
      ctx.fillRect(bounds.minX, bounds.minY, bounds.width, bounds.height)
      if (imgs.day) drawBackdrop(ctx, imgs.day, bounds)
      if (imgs.night && nightRef.current > 0) {
        drawBackdrop(ctx, imgs.night, bounds, { alpha: nightRef.current })
      }

      // Open-sky celebratory sunbeam flash right when choosing a kosher spot
      if (openSkyFlashRef.current && !vp.reducedMotion) {
        const u = (t - openSkyFlashRef.current.t0) / 1.4
        const a = Math.sin(u * Math.PI) * 0.2
        drawSunbeams(ctx, openSkyFlashRef.current.x, -40, t, a)
      }

      if (stage === 'spot') {
        drawBuildSpots(ctx, t, hoveredSpotRef.current, rejectedSpotsRef.current)
      } else if (geo) {
        const activeRole = stage === 'walls' ? 'wall' : stage === 'schach' ? 'schach' : null
        drawPavilion(ctx, {
          geo,
          framePop: framePopRef.current,
          slots: slotsRef.current,
          ages: agesRef.current,
          images: imgs,
          wallTextures: {
            'wood-panels': imgs['wall:wood-panels'],
            stone: imgs['wall:stone'],
            bricks: imgs['wall:bricks'],
            'tied-curtain': imgs['wall:tied-curtain'],
            'metal-wall': imgs['wall:metal-wall'],
          },
          ornaments: {
            pomegranate: imgs['orn:pomegranate'],
            etrog: imgs['orn:etrog'],
          },
          time: t,
          night: nightRef.current,
          activeRole,
          draggingActive: Boolean(drag && activeRole),
        })
        drawFinale(ctx, geo, t, nightRef.current)
      }

      // Sky-blocked ray animations (tree / porch)
      for (const sb of skyBlocksRef.current) {
        drawSkyBlockEffect(ctx, sb, t)
      }

      // Yard tray items (held item last)
      const items = itemsRef.current
      for (let pass = 0; pass < 2; pass++) {
        for (const it of items) {
          if (it.placed) continue
          const held = drag?.id === it.id
          if ((pass === 1) !== held) continue
          const bob = vp.reducedMotion ? 0 : Math.sin(t * 1.6 + it.seed) * 2.5
          const x = it.pos.x.value
          const y = it.pos.y.value + (held ? 0 : bob)
          const s = it.scale.value
          const lift = clamp((it.home.y - y) / 80, 0, 1.6)
          softShadow(
            ctx,
            held ? x + 10 : x,
            held ? y + 52 + lift * 6 : it.home.y + 30,
            ITEM_DRAW_W * 0.36 * (1 - Math.min(0.3, lift * 0.1)),
            9,
            held ? 0.2 : 0.32,
          )
          const img = imgs[it.id]
          ctx.save()
          ctx.translate(x, y)
          ctx.rotate(it.tilt.value)
          ctx.scale(s, s)
          if (img) {
            ctx.drawImage(
              img,
              -ITEM_DRAW_W / 2,
              -ITEM_DRAW_H / 2,
              ITEM_DRAW_W,
              (ITEM_DRAW_W * SPRITE_H) / SPRITE_W,
            )
          } else {
            ctx.fillStyle = '#b9955a'
            ctx.fillRect(-ITEM_DRAW_W / 2, -ITEM_DRAW_H / 2, ITEM_DRAW_W, ITEM_DRAW_H)
          }
          ctx.restore()
        }
      }

      // Playful wind-gust ribbons sweeping over rejected flimsy walls
      for (const wg of windGustsRef.current) {
        drawWindGust(ctx, wg, t)
      }

      particles.draw(ctx, t)
      for (const b of burstsRef.current) {
        drawFeedbackBurst(ctx, b.x, b.y, b.kind, (t - b.t0) / BURST_LIFE)
      }
    }

    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [viewportRef])

  const toggleMute = useCallback(() => {
    const next = !isSoundMuted()
    setMuted(next)
    setMutedState(next)
  }, [])

  // Wordless 3-step visual progress pill (Spot -> Walls -> Schach)
  const spotDone = stageUI !== 'spot'
  const wallsDone = stageUI === 'schach' || stageUI === 'finale'
  const schachDone = stageUI === 'finale'
  const stepPill = (
    <div
      role="img"
      aria-label={
        stageUI === 'spot'
          ? 'Step 1: Pick a spot under the open sky'
          : stageUI === 'walls'
            ? `Step 2: Walls ${wallCountUI} of 3`
            : stageUI === 'schach'
              ? `Step 3: Schach ${schachCountUI} of 4`
              : 'Sukkah complete'
      }
      className="flex items-center gap-2 rounded-full px-3 py-1.5"
      style={{
        background: dark ? 'rgba(20, 22, 42, 0.72)' : 'rgba(255, 250, 238, 0.88)',
        border: dark ? '1.5px solid rgba(255, 228, 178, 0.34)' : '1.5px solid rgba(255, 255, 255, 0.88)',
        boxShadow: '0 6px 18px rgba(32, 24, 16, 0.18)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
      }}
    >
      {/* Step 1: Open Sky Sun */}
      <span
        className={`flex h-7 w-7 items-center justify-center rounded-full transition-all duration-200 ${
          stageUI === 'spot' ? 'scale-110' : ''
        }`}
        style={{
          background: spotDone ? '#10b981' : stageUI === 'spot' ? '#f59e0b' : 'rgba(120,80,40,0.14)',
          color: spotDone || stageUI === 'spot' ? '#fffdf6' : '#785a3c',
        }}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round">
          <circle cx="12" cy="12" r="4.5" fill="currentColor" fillOpacity="0.3" />
          <path d="M12 2.5v2.5M12 19v2.5M4.8 4.8l1.8 1.8M17.4 17.4l1.8 1.8M2.5 12H5M19 12h2.5M4.8 19.2l1.8-1.8M17.4 6.6l1.8-1.8" />
        </svg>
      </span>

      <span aria-hidden="true" className="h-0.5 w-2 rounded-full bg-current opacity-25" />

      {/* Step 2: 3 Walls */}
      <span
        className={`flex h-7 items-center gap-1 rounded-full px-2 transition-all duration-200 ${
          stageUI === 'walls' ? 'scale-105' : ''
        }`}
        style={{
          background: wallsDone ? '#10b981' : stageUI === 'walls' ? '#d97706' : 'rgba(120,80,40,0.14)',
          color: wallsDone || stageUI === 'walls' ? '#fffdf6' : '#785a3c',
        }}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="M3 10h18M3 15h18M12 5v5M8 10v5M16 10v5M12 15v4" />
        </svg>
        {stageUI === 'walls' && (
          <span className="flex gap-0.5">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="h-1.5 w-1.5 rounded-full"
                style={{ background: i < wallCountUI ? '#fef08a' : 'rgba(255,255,255,0.35)' }}
              />
            ))}
          </span>
        )}
      </span>

      <span aria-hidden="true" className="h-0.5 w-2 rounded-full bg-current opacity-25" />

      {/* Step 3: 4 Schach Bays */}
      <span
        className={`flex h-7 items-center gap-1 rounded-full px-2 transition-all duration-200 ${
          stageUI === 'schach' ? 'scale-105' : ''
        }`}
        style={{
          background: schachDone ? '#10b981' : stageUI === 'schach' ? '#16a34a' : 'rgba(120,80,40,0.14)',
          color: schachDone || stageUI === 'schach' ? '#fffdf6' : '#785a3c',
        }}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 19C7 11 12 6 20 5c-1 8-6 13-14 14Z" />
          <path d="M5 19c4-4 8-7 13-11" />
        </svg>
        {stageUI === 'schach' && (
          <span className="flex gap-0.5">
            {[0, 1, 2, 3].map((i) => (
              <span
                key={i}
                className="h-1.5 w-1.5 rounded-full"
                style={{ background: i < schachCountUI ? '#fef08a' : 'rgba(255,255,255,0.35)' }}
              />
            ))}
          </span>
        )}
      </span>
    </div>
  )

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        overflow: 'hidden',
        background: dark ? '#0b1030' : '#2d3a22',
        opacity: ready ? 1 : 0.92,
      }}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          touchAction: 'none',
          display: 'block',
          cursor: stageUI === 'spot' ? 'pointer' : 'default',
        }}
      />
      <GameHud
        tone={dark ? 'dark' : 'light'}
        muted={muted}
        onToggleMute={toggleMute}
        onRestart={restart}
        won={isWon}
        leftSlot={stepPill}
        statusMessage={status}
      />
    </div>
  )
}
