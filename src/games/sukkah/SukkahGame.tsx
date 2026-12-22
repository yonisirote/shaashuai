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
  type WallMaterial,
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

function compactTimed<T extends { t0: number }>(list: T[], now: number, life: number): void {
  if (list.length === 0) return
  let expired = false
  for (let i = 0; i < list.length; i++) {
    if (now - list[i].t0 >= life) {
      expired = true
      break
    }
  }
  if (!expired) return
  let write = 0
  for (let i = 0; i < list.length; i++) {
    const item = list[i]
    if (now - item.t0 < life) list[write++] = item
  }
  list.length = write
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
  const wallTexturesRef = useRef<Partial<Record<WallMaterial, HTMLImageElement>>>({})
  const ornamentsRef = useRef<{ pomegranate?: HTMLImageElement; etrog?: HTMLImageElement }>({})
  const syncedImagesRef = useRef<typeof images | null>(null)

  const [muted, setMutedState] = useState(() => isSoundMuted())
  const [stageUI, setStageUI] = useState<SukkahStage>('spot')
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
          // Keep supply reusable: pop a fresh copy right back onto the tray spot
          it.pos.snap(it.home.x, it.home.y)
          it.scale.snap(0.72)
          it.scale.target = 1
          it.tilt.snap(0)

          if (slot) {
            spawnBurst(slot.cx, slot.kind === 'wall' ? slot.cy - 36 : slot.cy - 8, 'good')
            spawnDust(slot.cx, slot.kind === 'wall' ? slot.cy + 64 : slot.cy, slot.kind)
          }

          if (item.role === 'wall') {
            sfx.placeWall(WALL_SFX[it.id] ?? 'wood')
            const wc = wallsFilledCount(slotsRef.current)
            if (wallsComplete(slotsRef.current)) {
              enterStage('schach')
              setStatus('All 3 sturdy walls are up! Now add kosher natural schach to the roof.')
            } else {
              setStatus(`Placed ${item.label} as a sturdy wall (${wc} of 3).`)
            }
          } else {
            sfx.placeSchach()
            const sc = schachFilledCount(slotsRef.current)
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
    const ctx = canvas?.getContext('2d', { alpha: false })
    if (!canvas || !ctx) return
    let raf = 0
    let last = performance.now()

    const frame = (now: number) => {
      if (document.hidden) return
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      clockRef.current += dt
      const t = clockRef.current
      const vp = viewportRef.current
      const imgs = imagesRef.current
      if (syncedImagesRef.current !== imgs) {
        syncedImagesRef.current = imgs
        const wallTextures = wallTexturesRef.current
        wallTextures['wood-panels'] = imgs['wall:wood-panels']
        wallTextures.stone = imgs['wall:stone']
        wallTextures.bricks = imgs['wall:bricks']
        wallTextures['tied-curtain'] = imgs['wall:tied-curtain']
        wallTextures['metal-wall'] = imgs['wall:metal-wall']
        const ornaments = ornamentsRef.current
        ornaments.pomegranate = imgs['orn:pomegranate']
        ornaments.etrog = imgs['orn:etrog']
      }
      const particles = particlesRef.current
      const stage = stageRef.current
      const geo = geoRef.current

      // --- update
      const ages = agesRef.current
      for (const key in ages) {
        if (ages[key] < 1) ages[key] += dt
      }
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
      compactTimed(burstsRef.current, t, BURST_LIFE)
      compactTimed(skyBlocksRef.current, t, 1.35)
      compactTimed(windGustsRef.current, t, 0.85)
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
          wallTextures: wallTexturesRef.current,
          ornaments: ornamentsRef.current,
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

  const toggleMute = useCallback(() => {
    const next = !isSoundMuted()
    setMuted(next)
    setMutedState(next)
  }, [])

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
        statusMessage={status}
      />
    </div>
  )
}
