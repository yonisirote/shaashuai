import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ParticlePool,
  Spring1D,
  Spring2D,
  attachCanvasPointer,
  clamp,
  drawBackdrop,
  drawFeedbackBurst,
  isSoundMuted,
  setMuted,
  setupCanvas,
  sfx,
  softShadow,
  startAmbience,
  stopAmbience,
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
import ornPomUrl from '../../assets/art/sukkah/ornament-pomegranate.webp'
import ornEtrogUrl from '../../assets/art/sukkah/ornament-etrog.webp'
import { ITEMS, ITEM_BY_ID, SPRITE_H, SPRITE_W, type ItemId } from './items'
import {
  ITEM_DRAW_H,
  ITEM_DRAW_W,
  ITEM_HIT_R,
  SLOT_BY_ID,
  YARD_SPOTS,
  YARD_SPOT_BY_ID,
  allSlotsFilled,
  emptySlots,
  evaluateDrop,
} from './layout'
import { drawBalconyWarning, drawFinale, drawPavilion } from './pavilion'

const SOURCES = {
  day: dayUrl,
  night: nightUrl,
  'wall:wood-panels': wallWoodUrl,
  'wall:stone': wallStoneUrl,
  'wall:bricks': wallBricksUrl,
  'orn:pomegranate': ornPomUrl,
  'orn:etrog': ornEtrogUrl,
  ...(Object.fromEntries(ITEMS.map((it) => [it.id, it.src])) as Record<ItemId, string>),
}

interface ItemState {
  id: ItemId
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
const WALL_SFX: Record<string, 'wood' | 'stone' | 'bricks'> = {
  'wood-panels': 'wood',
  stone: 'stone',
  bricks: 'bricks',
}

function makeItems(): ItemState[] {
  return YARD_SPOTS.map((s, i) => ({
    id: s.id,
    pos: new Spring2D(s.x, s.y, REST_STIFF, REST_DAMP),
    scale: new Spring1D(1, 320, 14),
    tilt: new Spring1D(0, 200, 12),
    placed: false,
    seed: i * 1.7,
  }))
}

export default function SukkahGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { viewportRef, getCachedRect } = useViewport(canvasRef)
  const { images, ready } = useImageMap(SOURCES)
  const imagesRef = useRef(images)
  imagesRef.current = images

  const [muted, setMutedState] = useState(() => isSoundMuted())
  const [isWon, setIsWon] = useState(false)
  const [dark, setDark] = useState(false)
  const [status, setStatus] = useState('Drag building materials into the sukkah frame.')

  const itemsRef = useRef<ItemState[]>(makeItems())
  const slotsRef = useRef<Record<string, string | null>>(emptySlots())
  const agesRef = useRef<Record<string, number>>({})
  const dragRef = useRef<Drag | null>(null)
  const burstsRef = useRef<Burst[]>([])
  const particlesRef = useRef(new ParticlePool(320))
  const clockRef = useRef(0)
  const nightRef = useRef(0)
  const warnRef = useRef(0)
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
    p.burst(role === 'schach' ? 14 : 12, (i) => {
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

  const restart = useCallback(() => {
    itemsRef.current = makeItems()
    slotsRef.current = emptySlots()
    agesRef.current = {}
    dragRef.current = null
    burstsRef.current = []
    particlesRef.current.clear()
    nightRef.current = 0
    warnRef.current = 0
    winAtRef.current = null
    wonRef.current = false
    darkRef.current = false
    setIsWon(false)
    setDark(false)
    setStatus('Drag building materials into the sukkah frame.')
    startAmbience('sukkah-day')
  }, [])

  // Ambience lifecycle
  useEffect(() => {
    startAmbience('sukkah-day')
    return () => stopAmbience()
  }, [])

  // Pointer interaction
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    return attachCanvasPointer(canvas, () => viewportRef.current, getCachedRect, {
      dragThresholdPx: 6,
      onDown: (pt) => {
        if (wonRef.current) return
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
        // bring to front
        const arr = itemsRef.current
        arr.splice(arr.indexOf(best), 1)
        arr.push(best)
        best.pos.x.stiffness = HELD_STIFF
        best.pos.y.stiffness = HELD_STIFF
        best.pos.x.damping = HELD_DAMP
        best.pos.y.damping = HELD_DAMP
        best.pos.setTarget(pt.x, pt.y + LIFT_Y)
        best.scale.target = 1.2
        best.scale.impulse(5)
        dragRef.current = { id: best.id, startX: pt.x, startY: pt.y, moved: false }
        sfx.pick()
        setStatus(`Picked up ${best.id.replace('-', ' ')}.`)
      },
      onMove: (pt, moved) => {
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
        const home = YARD_SPOT_BY_ID[it.id]
        const dropX = pt.x
        const dropY = pt.y + LIFT_Y
        const nearHome = Math.hypot(pt.x - home.x, pt.y - home.y) < 70
        if (!d.moved || nearHome) {
          it.pos.setTarget(home.x, home.y)
          return
        }
        const res = evaluateDrop(it.id, dropX, dropY, { slots: slotsRef.current })
        const item = ITEM_BY_ID[it.id]
        if (res.outcome === 'place' && res.slotId) {
          const slot = SLOT_BY_ID[res.slotId]
          slotsRef.current[res.slotId] = it.id
          agesRef.current[res.slotId] = 0
          it.placed = true
          spawnBurst(slot.cx, slot.kind === 'wall' ? slot.cy - 40 : slot.cy - 10, 'good')
          spawnDust(slot.cx, slot.kind === 'wall' ? slot.cy + 70 : slot.cy, slot.kind)
          if (item.role === 'wall') sfx.placeWall(WALL_SFX[it.id] ?? 'wood')
          else sfx.placeSchach()
          const filled = allSlotsFilled({ slots: slotsRef.current })
          if (filled) winAtRef.current = clockRef.current + 0.9
          setStatus(
            filled
              ? 'The sukkah is complete!'
              : `Placed ${it.id.replace('-', ' ')} as a ${item.role === 'wall' ? 'wall' : 'roof covering'}.`,
          )
        } else if (res.outcome === 'hint') {
          it.pos.setTarget(home.x, home.y)
          spawnBurst(dropX, dropY - 20, 'hint')
          sfx.hint()
          setStatus(
            item.role === 'schach'
              ? 'Roof coverings must sit in the open sky, not under a balcony or walls.'
              : 'Walls stand upright below the roof.',
          )
        } else if (res.outcome === 'wrong') {
          it.pos.setTarget(home.x, home.y)
          spawnBurst(dropX, dropY - 20, 'bad')
          sfx.wrong()
          setStatus(`${it.id} is not a kosher sukkah material.`)
        } else {
          it.pos.setTarget(home.x, home.y)
        }
      },
      onCancel: () => {
        const d = dragRef.current
        dragRef.current = null
        if (!d) return
        const it = itemsRef.current.find((i) => i.id === d.id)
        if (!it) return
        const home = YARD_SPOT_BY_ID[it.id]
        it.pos.x.stiffness = REST_STIFF
        it.pos.y.stiffness = REST_STIFF
        it.pos.x.damping = REST_DAMP
        it.pos.y.damping = REST_DAMP
        it.scale.target = 1
        it.pos.setTarget(home.x, home.y)
      },
    })
  }, [viewportRef, getCachedRect, spawnBurst, spawnDust])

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

      // --- update
      for (const key of Object.keys(agesRef.current)) agesRef.current[key] += dt
      const drag = dragRef.current
      const dragItem = drag ? ITEM_BY_ID[drag.id] : null
      const warnTarget = dragItem?.role === 'schach' ? 1 : 0
      warnRef.current += (warnTarget - warnRef.current) * Math.min(1, dt * 8)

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
        particles.burst(30, (i) => ({
          kind: 'sparkle' as const,
          x: 430 + (Math.random() - 0.5) * 420,
          y: 300 + Math.random() * 200,
          vx: (Math.random() - 0.5) * 60,
          vy: -40 - Math.random() * 50,
          size: 8 + (i % 4) * 2,
          life: 1.4 + Math.random(),
          color: i % 2 ? '#ffe39a' : '#fff6d0',
        }))
        setStatus('Chag Sameach! The sukkah is built and glowing at night.')
      }
      if (wonRef.current) {
        nightRef.current = Math.min(1, nightRef.current + dt / 3)
        if (!darkRef.current && nightRef.current > 0.55) {
          darkRef.current = true
          setDark(true)
        }
        if (!vp.reducedMotion && Math.random() < dt * 9) {
          particles.spawn({
            kind: 'firefly',
            x: 200 + Math.random() * 480,
            y: 260 + Math.random() * 300,
            vx: (Math.random() - 0.5) * 24,
            vy: (Math.random() - 0.5) * 18,
            size: 3 + Math.random() * 2,
            life: 4 + Math.random() * 3,
          })
        }
      }
      particles.update(dt)
      burstsRef.current = burstsRef.current.filter((b) => t - b.t0 < BURST_LIFE)

      // --- draw
      setupCanvas(canvas, ctx, vp)
      const bounds = vp.worldBounds
      ctx.fillStyle = '#2d3a22'
      ctx.fillRect(bounds.minX, bounds.minY, bounds.width, bounds.height)
      if (imgs.day) drawBackdrop(ctx, imgs.day, bounds)
      if (imgs.night && nightRef.current > 0) {
        drawBackdrop(ctx, imgs.night, bounds, { alpha: nightRef.current })
      }

      drawPavilion(ctx, {
        slots: slotsRef.current,
        ages: agesRef.current,
        images: imgs,
        wallTextures: {
          'wood-panels': imgs['wall:wood-panels'],
          stone: imgs['wall:stone'],
          bricks: imgs['wall:bricks'],
        },
        ornaments: {
          pomegranate: imgs['orn:pomegranate'],
          etrog: imgs['orn:etrog'],
        },
        time: t,
        night: nightRef.current,
        dragRole: dragItem?.role ?? null,
      })
      drawBalconyWarning(ctx, t, warnRef.current)
      drawFinale(ctx, t, nightRef.current)

      // yard items (held item last)
      const items = itemsRef.current
      for (let pass = 0; pass < 2; pass++) {
        for (const it of items) {
          if (it.placed) continue
          const held = drag?.id === it.id
          if ((pass === 1) !== held) continue
          const home = YARD_SPOT_BY_ID[it.id]
          const bob = vp.reducedMotion ? 0 : Math.sin(t * 1.6 + it.seed) * 2.5
          const x = it.pos.x.value
          const y = it.pos.y.value + (held ? 0 : bob)
          const s = it.scale.value
          const lift = clamp((home.y - y) / 80, 0, 1.6)
          softShadow(
            ctx,
            held ? x + 10 : x,
            (held ? y + 48 + lift * 6 : home.y + 26),
            ITEM_DRAW_W * 0.36 * (1 - Math.min(0.3, lift * 0.1)),
            8.5,
            held ? 0.2 : 0.32,
          )
          const img = imgs[it.id]
          ctx.save()
          ctx.translate(x, y)
          ctx.rotate(it.tilt.value)
          ctx.scale(s, s)
          if (img) {
            ctx.drawImage(img, -ITEM_DRAW_W / 2, -ITEM_DRAW_H / 2, ITEM_DRAW_W, (ITEM_DRAW_W * SPRITE_H) / SPRITE_W)
          } else {
            ctx.fillStyle = '#b9955a'
            ctx.fillRect(-ITEM_DRAW_W / 2, -ITEM_DRAW_H / 2, ITEM_DRAW_W, ITEM_DRAW_H)
          }
          ctx.restore()
        }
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
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', touchAction: 'none', display: 'block' }}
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
