import { useCallback, useEffect, useRef, useState } from 'react'
import { GameHud } from '../../components/GameHud'
import {
  ParticlePool,
  SpotlightMask,
  Spring1D,
  Spring2D,
  attachCanvasPointer,
  clamp,
  drawBackdrop,
  drawSprite,
  drawSpriteGlow,
  easeOutCubic,
  isSoundMuted,
  mulberry32,
  setMuted,
  setupCanvas,
  sfx,
  smoothstep,
  startAmbience,
  stopAmbience,
  stopChametz,
  unlockAudio,
  useImageMap,
  useViewport,
} from '../../engine'
import {
  COVER_FOOD_SIZE,
  coverFoodLift,
  drawCoverBack,
  drawCoverFront,
} from './covers'
import {
  CANDLE_TOOL_SRC,
  CHAMETZ_FOODS,
  COVER_SRC,
  FEATHER_TOOL_SRC,
  FINALE_SRC,
  FOOD_SRC,
  KOSHER_FOODS,
  LIGHT_RADIUS,
  ROOMS,
  dealRoom,
  isChametz,
  type ChametzFoodId,
  type DealtSpot,
  type FoodId,
} from './layout'

const FIRE_X = 640
const FIRE_Y = 595
const SWEEP_SECONDS = 0.95
const ROOM_FADE_SECONDS = 0.9
const FINALE_FADE_SECONDS = 1.8
const DARKNESS = 0.92

function buildSources(): Record<string, string> {
  // Prioritized key order so Room 1, tools, covers, and foods load/paint first.
  const out: Record<string, string> = {
    [`room:${ROOMS[0].id}`]: ROOMS[0].src,
    'tool:candle': CANDLE_TOOL_SRC,
    'tool:feather': FEATHER_TOOL_SRC,
  }
  for (const [kind, url] of Object.entries(COVER_SRC)) {
    if (url) out[`cover:${kind}`] = url
  }
  for (const id of [...CHAMETZ_FOODS, ...KOSHER_FOODS] as FoodId[]) out[`food:${id}`] = FOOD_SRC[id]
  for (let i = 1; i < ROOMS.length; i++) {
    const r = ROOMS[i]
    out[`room:${r.id}`] = r.src
  }
  out.finale = FINALE_SRC
  return out
}
const IMAGE_SOURCES = buildSources()

interface SpotState {
  open: Spring1D
  wobble: Spring1D
  opened: boolean
}

interface FinaleItem {
  id: ChametzFoodId
  startX: number
  startY: number
  launchAt: number
  burned: boolean
  spin: number
}

interface Game {
  gen: number
  roomIndex: number
  prevRoom: number | null
  fade: number
  deal: DealtSpot[]
  states: SpotState[]
  phase: 'search' | 'finale'
  locked: boolean
  collected: ChametzFoodId[]
  sweep: { spot: number; t: number; dir: number } | null
  light: Spring2D
  ptr: { x: number; y: number; visible: boolean; touch: boolean }
  tool: number
  particles: ParticlePool
  mask: SpotlightMask
  finT: number
  finFade: number
  finItems: FinaleItem[]
  burned: number
  emberAcc: number
  rng: () => number
}

function makeStates(deal: DealtSpot[]): SpotState[] {
  return deal.map((s) => {
    const open = new Spring1D(0, 170, 14)
    if (s.openByDefault) open.snap(1)
    return { open, wobble: new Spring1D(0, 240, 10), opened: !!s.openByDefault }
  })
}

function createGame(): Game {
  const deal = dealRoom(ROOMS[0].id)
  return {
    gen: 0,
    roomIndex: 0,
    prevRoom: null,
    fade: 1,
    deal,
    states: makeStates(deal),
    phase: 'search',
    locked: false,
    collected: [],
    sweep: null,
    light: new Spring2D(640, 360, 280, 26),
    ptr: { x: 640, y: 360, visible: false, touch: false },
    tool: 0,
    particles: new ParticlePool(640),
    mask: new SpotlightMask(),
    finT: 0,
    finFade: 0,
    finItems: [],
    burned: 0,
    emberAcc: 0,
    rng: mulberry32((Math.random() * 1e9) | 0),
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}

// ---------------------------------------------------------------------------
// Painted tool: candle + feather
// ---------------------------------------------------------------------------

function drawFeather(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rot: number,
  sprite?: HTMLImageElement,
  flipX = false,
): void {
  ctx.save()
  ctx.translate(x, y)
  if (flipX) ctx.scale(-1, 1)
  ctx.rotate(rot)
  if (sprite && sprite.complete && sprite.naturalWidth > 0) {
    const dh = 96
    const dw = dh * (sprite.naturalWidth / sprite.naturalHeight)
    ctx.drawImage(sprite, -dw * 0.35, -dh + 8, dw, dh)
    ctx.restore()
    return
  }
  const len = 86
  ctx.fillStyle = 'rgba(20,12,8,0.22)'
  ctx.beginPath()
  ctx.ellipse(4, 6, 12, 4, 0, 0, Math.PI * 2)
  ctx.fill()
  const g = ctx.createLinearGradient(-14, 0, 14, 0)
  g.addColorStop(0, '#d9cdb5')
  g.addColorStop(0.5, '#fffaf0')
  g.addColorStop(1, '#d6c7a6')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.moveTo(0, -12)
  ctx.bezierCurveTo(-26, -34, -22, -len * 0.8, 0, -len)
  ctx.bezierCurveTo(24, -len * 0.75, 28, -34, 0, -12)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = '#9d8a66'
  ctx.lineWidth = 1.4
  ctx.stroke()
  ctx.strokeStyle = 'rgba(150,130,95,0.55)'
  ctx.lineWidth = 1
  for (let i = 0; i < 9; i++) {
    const yy = -18 - i * 7.2
    const sp = 17 * Math.sin(((i + 1) / 10) * Math.PI) + 2
    ctx.beginPath()
    ctx.moveTo(0, yy)
    ctx.lineTo(-sp, yy - 7)
    ctx.moveTo(0, yy)
    ctx.lineTo(sp, yy - 7)
    ctx.stroke()
  }
  ctx.strokeStyle = '#7b6844'
  ctx.lineWidth = 2.4
  ctx.beginPath()
  ctx.moveTo(0, 8)
  ctx.lineTo(0, -len + 2)
  ctx.stroke()
  ctx.restore()
}

const flameGradients = new WeakMap<CanvasRenderingContext2D, CanvasGradient>()

function getFlameGradient(ctx: CanvasRenderingContext2D): CanvasGradient {
  let fg = flameGradients.get(ctx)
  if (!fg) {
    fg = ctx.createLinearGradient(0, 0, 0, -24)
    fg.addColorStop(0, '#fff7d6')
    fg.addColorStop(0.45, '#ffc94d')
    fg.addColorStop(1, '#ff7a1a')
    flameGradients.set(ctx, fg)
  }
  return fg
}

const fallbackFlameGradients = new WeakMap<CanvasRenderingContext2D, CanvasGradient>()

function getFallbackFlameGradient(ctx: CanvasRenderingContext2D): CanvasGradient {
  let fg = fallbackFlameGradients.get(ctx)
  if (!fg) {
    fg = ctx.createLinearGradient(0, 0, 0, -22)
    fg.addColorStop(0, '#fff7d6')
    fg.addColorStop(0.45, '#ffc94d')
    fg.addColorStop(1, '#ff7a1a')
    fallbackFlameGradients.set(ctx, fg)
  }
  return fg
}

function drawCandle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  sprite?: HTMLImageElement,
  rot = 0,
): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  const fl = 1 + Math.sin(time * 9) * 0.07 + Math.sin(time * 15.3) * 0.04
  const sway = Math.sin(time * 6.3) * 1.6
  if (sprite && sprite.complete && sprite.naturalWidth > 0) {
    const dh = 86
    const dw = dh * (sprite.naturalWidth / sprite.naturalHeight)
    ctx.fillStyle = 'rgba(20,12,8,0.26)'
    ctx.beginPath()
    ctx.ellipse(2, 8, 28, 8, 0, 0, Math.PI * 2)
    ctx.fill()
    // Offset slightly right so the candle shaft & wick sit cleanly at x = 0 while brass ring extends right.
    ctx.drawImage(sprite, -dw * 0.42, -dh + 14, dw, dh)
    drawSpriteGlow(ctx, sway, -74, 46 * fl, 'amber', 0.58)
    ctx.save()
    ctx.translate(sway, -67)
    ctx.scale(1, fl)
    ctx.fillStyle = getFlameGradient(ctx)
    ctx.beginPath()
    ctx.moveTo(0, 2)
    ctx.bezierCurveTo(-8, -3, -6, -15, 0, -24)
    ctx.bezierCurveTo(6, -15, 8, -3, 0, 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.85)'
    ctx.beginPath()
    ctx.ellipse(0, -5, 2.2, 4.2, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
    ctx.restore()
    return
  }
  ctx.fillStyle = 'rgba(20,12,8,0.25)'
  ctx.beginPath()
  ctx.ellipse(2, 5, 26, 7, 0, 0, Math.PI * 2)
  ctx.fill()
  // Brass saucer + ring handle
  const bg = ctx.createLinearGradient(-22, 0, 22, 0)
  bg.addColorStop(0, '#9a6f24')
  bg.addColorStop(0.4, '#f1cf72')
  bg.addColorStop(1, '#8a6120')
  ctx.fillStyle = bg
  ctx.beginPath()
  ctx.ellipse(0, 0, 23, 7, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#6e4d14'
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(-26, -2, 8, 0, Math.PI * 2)
  ctx.strokeStyle = '#c99a3a'
  ctx.lineWidth = 3
  ctx.stroke()
  // Wax
  const wg = ctx.createLinearGradient(-8, 0, 8, 0)
  wg.addColorStop(0, '#e8dcbc')
  wg.addColorStop(0.5, '#fffbe9')
  wg.addColorStop(1, '#d8c89e')
  ctx.fillStyle = wg
  ctx.fillRect(-8, -46, 16, 44)
  ctx.beginPath()
  ctx.ellipse(0, -46, 8, 3, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#fff3cf'
  ctx.fill()
  ctx.fillStyle = '#f4e7bf'
  ctx.beginPath()
  ctx.moveTo(3, -46)
  ctx.quadraticCurveTo(7, -36, 5, -30)
  ctx.lineTo(2, -32)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = '#3b2a1c'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(0, -47)
  ctx.lineTo(0, -53)
  ctx.stroke()
  // Flame (fallback branch uses fl and sway declared above)
  drawSpriteGlow(ctx, sway, -62, 44 * fl, 'amber', 0.55)
  ctx.save()
  ctx.translate(sway, -54)
  ctx.scale(1, fl)
  ctx.fillStyle = getFallbackFlameGradient(ctx)
  ctx.beginPath()
  ctx.moveTo(0, 2)
  ctx.bezierCurveTo(-8, -3, -6, -14, 0, -23)
  ctx.bezierCurveTo(6, -14, 8, -3, 0, 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.8)'
  ctx.beginPath()
  ctx.ellipse(0, -5, 2.2, 4, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  ctx.restore()
}

// ---------------------------------------------------------------------------
// Bonfire
// ---------------------------------------------------------------------------

const FLAME_LAYERS: {
  n: number
  spread: number
  w: number
  h: number
  rgb: [number, number, number]
}[] = [
  { n: 7, spread: 92, w: 60, h: 230, rgb: [255, 72, 18] },
  { n: 6, spread: 66, w: 46, h: 178, rgb: [255, 150, 32] },
  { n: 5, spread: 40, w: 32, h: 124, rgb: [255, 214, 92] },
  { n: 3, spread: 18, w: 20, h: 74, rgb: [255, 250, 205] },
]

function drawBonfire(ctx: CanvasRenderingContext2D, t: number, k: number): void {
  if (k <= 0.02) return
  drawSpriteGlow(ctx, FIRE_X, FIRE_Y - 110 * k, 120 + 330 * k, 'amber', 0.55 * k)
  drawSpriteGlow(ctx, FIRE_X, FIRE_Y - 40, 60 + 150 * k, 'gold', 0.6 * k)
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  for (let li = 0; li < FLAME_LAYERS.length; li++) {
    const layer = FLAME_LAYERS[li]
    for (let j = 0; j < layer.n; j++) {
      const u = (j + 0.5) / layer.n - 0.5
      const ox = u * layer.spread * 2
      const wob =
        0.72 +
        0.2 * Math.sin(t * (6.5 + j * 1.3) + j * 2.1 + li) +
        0.1 * Math.sin(t * (13 + j) + li * 1.7)
      const hh = layer.h * k * wob * (1 - Math.abs(u) * 0.75)
      if (hh < 4) continue
      const sway = Math.sin(t * 3 + j * 1.9 + li) * 15 * k
      const bx = FIRE_X + ox
      const r = layer.rgb[0]
      const g = layer.rgb[1]
      const b = layer.rgb[2]
      const grad = ctx.createLinearGradient(0, FIRE_Y, 0, FIRE_Y - hh)
      grad.addColorStop(0, `rgba(${r},${g},${b},0.78)`)
      grad.addColorStop(0.65, `rgba(${r},${g},${b},0.34)`)
      grad.addColorStop(1, `rgba(${r},${g},${b},0)`)
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.moveTo(bx - layer.w / 2, FIRE_Y)
      ctx.quadraticCurveTo(bx - layer.w * 0.62, FIRE_Y - hh * 0.5, bx + sway, FIRE_Y - hh)
      ctx.quadraticCurveTo(bx + layer.w * 0.62, FIRE_Y - hh * 0.5, bx + layer.w / 2, FIRE_Y)
      ctx.closePath()
      ctx.fill()
    }
  }
  ctx.restore()
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function PesachGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const { viewportRef, getCachedRect } = useViewport(canvasRef)
  const { images } = useImageMap(IMAGE_SOURCES)
  const imagesRef = useRef(images)
  imagesRef.current = images

  const gameRef = useRef<Game | null>(null)
  if (gameRef.current === null) gameRef.current = createGame()
  const mountedRef = useRef(true)

  const [roomUI, setRoomUI] = useState(0)
  const [isWon, setIsWon] = useState(false)
  const [muted, setMutedState] = useState(() => isSoundMuted())

  const restart = useCallback(() => {
    const g = gameRef.current
    if (!g) return
    g.gen++
    stopChametz()
    stopAmbience()
    g.roomIndex = 0
    g.prevRoom = null
    g.fade = 1
    g.deal = dealRoom(ROOMS[0].id)
    g.states = makeStates(g.deal)
    g.phase = 'search'
    g.locked = false
    g.collected = []
    g.sweep = null
    g.finT = 0
    g.finFade = 0
    g.finItems = []
    g.burned = 0
    g.emberAcc = 0
    g.particles.clear()
    setIsWon(false)
    setRoomUI(0)
    startAmbience('pesach')
  }, [])

  const toggleMute = useCallback(() => {
    setMutedState((m) => {
      setMuted(!m)
      return !m
    })
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { alpha: false })
    const g = gameRef.current
    if (!ctx || !g) return

    mountedRef.current = true
    startAmbience('pesach')

    const alive = (run: number) => mountedRef.current && g.gen === run

    const puff = (x: number, y: number, n: number) => {
      g.particles.burst(n, () => ({
        kind: 'dust',
        x: x + (g.rng() - 0.5) * 50,
        y: y + (g.rng() - 0.2) * 24,
        vx: (g.rng() - 0.5) * 70,
        vy: -14 - g.rng() * 34,
        ay: 12,
        size: 3 + g.rng() * 4,
        life: 0.7 + g.rng() * 0.5,
        color: 'rgba(222,200,160,0.7)',
        alpha: 0.8,
      }))
    }

    const shimmer = (x: number, y: number) => {
      g.particles.burst(9, () => ({
        kind: 'sparkle',
        x: x + (g.rng() - 0.5) * 60,
        y: y + (g.rng() - 0.5) * 40,
        vx: (g.rng() - 0.5) * 40,
        vy: -20 - g.rng() * 30,
        size: 4 + g.rng() * 4,
        life: 0.8 + g.rng() * 0.4,
        color: '#ffcf86',
        alpha: 0.85,
      }))
    }

    const beginFinale = () => {
      g.phase = 'finale'
      g.finT = 0
      g.finFade = 0
      g.burned = 0
      g.emberAcc = 0
      g.sweep = null
      g.particles.clear()
      const items = g.collected.slice(0, 10)
      g.finItems = items.map((id, i) => ({
        id,
        startX: 160 + (i * 960) / Math.max(1, items.length - 1),
        startY: 652,
        launchAt: 2.0 + i * 0.55,
        burned: false,
        spin: (i % 2 === 0 ? 1 : -1) * (4 + (i % 3)),
      }))
      setIsWon(true)
      stopAmbience()
      startAmbience('pesach-fire')
      sfx.biur()
      sfx.win()
    }

    const advance = () => {
      if (g.roomIndex >= ROOMS.length - 1) {
        beginFinale()
        return
      }
      g.prevRoom = g.roomIndex
      g.roomIndex++
      g.deal = dealRoom(ROOMS[g.roomIndex].id)
      g.states = makeStates(g.deal)
      g.fade = 0
      g.sweep = null
      setRoomUI(g.roomIndex)
    }

    const startSweep = (index: number) => {
      const spot = g.deal[index]
      const food = spot.food
      if (!food || !isChametz(food)) return
      const run = g.gen
      g.locked = true
      g.sweep = { spot: index, t: 0, dir: spot.x > 640 ? -1 : 1 }
      sfx.sweep()
      shimmer(spot.x, spot.y)
      void (async () => {
        await Promise.all([sfx.chametz(), sleep(1250)])
        if (!alive(run) || g.phase !== 'search') return
        g.collected.push(food)
        advance()
      })()
    }

    const tap = (x: number, y: number) => {
      if (g.phase !== 'search' || g.locked || g.fade < 1) return
      let best = -1
      let bd = 1.1
      for (let i = 0; i < g.deal.length; i++) {
        const s = g.deal[i]
        const dSpot = Math.hypot((x - s.x) / (s.w * 0.5 + 8), (y - s.y) / (s.h * 0.5 + 8))
        let d = dSpot
        if (g.states[i].opened && s.food) {
          const lift = coverFoodLift(s.kind, s.h)
          if (lift > 0) {
            const dFood = Math.hypot(
              (x - s.x) / (s.w * 0.5 + 8),
              (y - (s.y - lift)) / (s.h * 0.5 + 8),
            )
            d = Math.min(d, dFood)
          }
        }
        if (d < bd) {
          bd = d
          best = i
        }
      }
      if (best < 0) return
      const s = g.deal[best]
      const st = g.states[best]
      if (!st.opened) {
        st.opened = true
        st.open.target = 1
        sfx.openCover(s.kind)
        puff(s.x, s.y + s.h * 0.2, 10)
        return
      }
      if (s.food === null) {
        puff(s.x, s.y + s.h * 0.2, 4)
        return
      }
      if (isChametz(s.food)) {
        startSweep(best)
      } else {
        sfx.snackNudge()
        st.wobble.impulse(11)
        shimmer(s.x, s.y)
      }
    }

    const setPointer = (x: number, y: number, e: PointerEvent) => {
      g.ptr.x = x
      g.ptr.y = y
      g.ptr.touch = e.pointerType === 'touch'
      const overHud = e.clientY < 76 && (e.clientX < 260 || e.clientX > window.innerWidth - 170)
      g.ptr.visible = !overHud
    }

    const detach = attachCanvasPointer(canvas, () => viewportRef.current, getCachedRect, {
      onDown: (pt, e) => {
        unlockAudio()
        setPointer(pt.x, pt.y, e)
      },
      onMove: (pt, _moved, e) => setPointer(pt.x, pt.y, e),
      onHoverMove: (pt, e) => setPointer(pt.x, pt.y, e),
      onUp: (pt, moved, e) => {
        setPointer(pt.x, pt.y, e)
        if (!moved) tap(pt.x, pt.y)
      },
    })
    const onLeave = () => {
      g.ptr.visible = false
    }
    canvas.addEventListener('pointerleave', onLeave)

    // Pre-roll dust mote seeds.
    const motes = Array.from({ length: 26 }, (_, i) => ({
      a: i * 2.399963,
      r: Math.sqrt(((i * 0.6180339) % 1) * 0.92 + 0.06),
      s: 0.15 + ((i * 7) % 5) * 0.05,
      b: ((i * 13) % 7) / 7,
    }))

    const update = (dt: number) => {
      // Light follows pointer smoothly (or the spot being swept).
      let tx = g.ptr.x
      let ty = g.ptr.y
      if (g.sweep) {
        const s = g.deal[g.sweep.spot]
        tx = s.x
        ty = s.y - 10
      }
      g.light.setTarget(tx, ty)
      g.light.step(dt)
      g.tool += ((g.ptr.visible ? 1 : 0) - g.tool) * Math.min(1, dt * 9)

      for (const st of g.states) {
        st.open.step(dt)
        st.wobble.target = 0
        st.wobble.step(dt)
      }

      if (g.fade < 1) {
        g.fade = Math.min(1, g.fade + dt / ROOM_FADE_SECONDS)
        if (g.fade >= 1) {
          g.prevRoom = null
          if (g.phase === 'search') g.locked = false
        }
      }

      if (g.sweep) {
        const sw = g.sweep
        const spot = g.deal[sw.spot]
        sw.t = Math.min(1, sw.t + dt / SWEEP_SECONDS)
        if (sw.t < 0.95) {
          const fx = spot.x - sw.dir * 70 + sw.dir * sw.t * 140
          for (let i = 0; i < 2; i++) {
            g.particles.spawn({
              kind: 'crumb',
              x: fx + (g.rng() - 0.5) * 20,
              y: spot.y + 12 + (g.rng() - 0.5) * 14,
              vx: sw.dir * (80 + g.rng() * 120),
              vy: -50 - g.rng() * 80,
              ay: 260,
              size: 2 + g.rng() * 2.6,
              life: 0.7 + g.rng() * 0.4,
              color: g.rng() > 0.5 ? '#c99a5b' : '#e6c58a',
              rot: g.rng() * 6,
              vrot: (g.rng() - 0.5) * 10,
            })
          }
          if (g.rng() < 0.4) {
            g.particles.spawn({
              kind: 'sparkle',
              x: fx,
              y: spot.y - 8,
              vx: sw.dir * 40,
              vy: -30,
              size: 5,
              life: 0.7,
              color: '#ffe08a',
            })
          }
        }
      }

      if (g.phase === 'finale') {
        g.finT += dt
        g.finFade = Math.min(1, g.finFade + dt / FINALE_FADE_SECONDS)
        for (const it of g.finItems) {
          const u = (g.finT - it.launchAt) / 1.15
          if (u >= 1 && !it.burned) {
            it.burned = true
            g.burned++
            sfx.sweep()
            g.particles.burst(16, () => ({
              kind: 'ember',
              x: FIRE_X + (g.rng() - 0.5) * 50,
              y: FIRE_Y - 40,
              vx: (g.rng() - 0.5) * 160,
              vy: -120 - g.rng() * 200,
              ay: -30,
              size: 2.5 + g.rng() * 3,
              life: 1.4 + g.rng() * 1.4,
              color: g.rng() > 0.5 ? '#ff9a3c' : '#ffd36a',
            }))
            g.particles.burst(5, () => ({
              kind: 'sparkle',
              x: FIRE_X + (g.rng() - 0.5) * 60,
              y: FIRE_Y - 80,
              vx: (g.rng() - 0.5) * 120,
              vy: -80 - g.rng() * 90,
              size: 5 + g.rng() * 4,
              life: 0.9,
              color: '#fff0a8',
            }))
          }
        }
        const k = fireIntensity()
        g.emberAcc += dt * 70 * k
        while (g.emberAcc >= 1) {
          g.emberAcc -= 1
          g.particles.spawn({
            kind: 'ember',
            x: FIRE_X + (g.rng() - 0.5) * 120,
            y: FIRE_Y - 30 - g.rng() * 40,
            vx: (g.rng() - 0.5) * 50,
            vy: -90 - g.rng() * 170,
            ay: -18,
            size: 1.8 + g.rng() * 2.6,
            life: 1.2 + g.rng() * 2,
            color: g.rng() > 0.45 ? '#ff9a3c' : '#ffd36a',
          })
          if (g.rng() < 0.12) {
            g.particles.spawn({
              kind: 'smoke',
              x: FIRE_X + (g.rng() - 0.5) * 60,
              y: FIRE_Y - 200 * k,
              vx: (g.rng() - 0.5) * 20,
              vy: -40 - g.rng() * 30,
              size: 18 + g.rng() * 16,
              life: 2.4,
              color: 'rgba(90,76,70,0.18)',
              alpha: 0.5,
            })
          }
        }
      }

      g.particles.update(dt)
    }

    const fireIntensity = (): number => {
      const ramp = smoothstep(0.4, 2.2, g.finT)
      const n = Math.max(1, g.finItems.length)
      return ramp * (0.4 + 0.6 * (g.burned / n))
    }

    const drawSpotFood = (
      spot: DealtSpot,
      st: SpotState,
      p: number,
      sw: { spot: number; t: number; dir: number } | null,
    ) => {
      if (!spot.food || p <= 0.05) return
      const imgs = imagesRef.current
      const img = imgs[`food:${spot.food}` as keyof typeof imgs]
      if (!img) return
      const pc = clamp(p, 0, 1)
      const lift = coverFoodLift(spot.kind, spot.h) * pc
      const size = COVER_FOOD_SIZE[spot.kind] * (0.82 + 0.18 * pc)
      const wob = st.wobble.value
      let alpha = smoothstep(0.08, 0.42, p)
      let ox = 0
      let oy = -lift
      let rot = wob * 0.5
      if (sw) {
        const e = easeOutCubic(sw.t)
        ox = sw.dir * e * 190
        oy -= Math.sin(e * Math.PI) * 26
        rot = sw.dir * e * 2.4
        alpha *= 1 - smoothstep(0.45, 1, sw.t)
      }
      const bob = 1 + Math.abs(wob) * 0.1
      drawSprite(ctx, img, ox, oy, {
        h: size,
        rot,
        scaleX: bob,
        scaleY: 2 - bob,
        alpha,
        shadowAlpha: 0.22 * alpha,
      })
    }

    const renderSpots = (roomIdx: number) => {
      const deal = g.deal
      const states = g.states
      const imgs = imagesRef.current
      // Layer 1: all cover backs (plates, cavities, dusty patches)
      for (let i = 0; i < deal.length; i++) {
        const spot = deal[i]
        const st = states[i]
        const coverSprite = imgs[`cover:${spot.kind}` as keyof typeof imgs]
        ctx.save()
        ctx.translate(spot.x, spot.y)
        drawCoverBack(ctx, spot.kind, spot.w, spot.h, st.open.value, i + roomIdx, coverSprite)
        ctx.restore()
      }
      // Layer 2: all covers (opened covers first so closed covers & revealed foods are never obscured)
      for (let pass = 0; pass < 2; pass++) {
        const drawOpened = pass === 0
        for (let i = 0; i < deal.length; i++) {
          const spot = deal[i]
          const st = states[i]
          const isOpen = st.open.value > 0.05
          if (isOpen !== drawOpened) continue
          const dir = spot.x >= 640 ? 1 : -1
          const coverSprite = imgs[`cover:${spot.kind}` as keyof typeof imgs]
          ctx.save()
          ctx.translate(spot.x, spot.y)
          drawCoverFront(ctx, spot.kind, spot.w, spot.h, st.open.value, i + roomIdx, dir, coverSprite)
          ctx.restore()
        }
      }
      // Layer 3: all revealed foods sit cleanly above opened covers so nothing blocks tapping them
      for (let i = 0; i < deal.length; i++) {
        if (g.sweep && g.sweep.spot === i) continue
        const spot = deal[i]
        const st = states[i]
        if (!spot.food || st.open.value <= 0.05) continue
        ctx.save()
        ctx.translate(spot.x, spot.y)
        drawSpotFood(spot, st, st.open.value, null)
        ctx.restore()
      }
    }

    const render = (time: number) => {
      const vp = viewportRef.current
      setupCanvas(canvas, ctx, vp)
      const imgs = imagesRef.current
      const wb = vp.worldBounds

      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.fillStyle = '#0b0912'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.restore()

      const roomImg = (idx: number) => imgs[`room:${ROOMS[idx].id}` as keyof typeof imgs]
      const finaleImg = imgs['finale' as keyof typeof imgs]

      // Room layer (stays beneath the finale while it fades in).
      if (g.phase === 'search' || g.finFade < 1) {
        if (g.prevRoom !== null && g.fade < 1) {
          const prev = roomImg(g.prevRoom)
          if (prev) drawBackdrop(ctx, prev, wb)
        }
        const cur = roomImg(g.roomIndex)
        if (cur) {
          drawBackdrop(ctx, cur, wb, { alpha: g.prevRoom !== null ? easeOutCubic(g.fade) : 1 })
        }
        if (g.phase === 'search') {
          ctx.save()
          ctx.globalAlpha = g.prevRoom !== null ? easeOutCubic(g.fade) : 1
          renderSpots(g.roomIndex)
          if (g.sweep) {
            const sw = g.sweep
            const spot = g.deal[sw.spot]
            const st = g.states[sw.spot]
            ctx.save()
            ctx.translate(spot.x, spot.y)
            drawSpotFood(spot, st, st.open.value, sw)
            ctx.restore()
          }
          ctx.restore()
        }
      }

      const lx = g.light.x.value
      const ly = g.light.y.value

      if (g.phase === 'search' || g.finFade < 1) {
        const dark = DARKNESS * (1 - (g.phase === 'finale' ? g.finFade : 0))
        if (dark > 0.02) g.mask.render(ctx, vp, lx, ly, LIGHT_RADIUS, time, dark)
        if (g.phase === 'search' && !vp.reducedMotion) {
          ctx.save()
          ctx.globalCompositeOperation = 'lighter'
          for (const m of motes) {
            const ang = m.a + time * m.s
            const rr = LIGHT_RADIUS * 0.92 * m.r
            const mx = lx + Math.cos(ang) * rr + Math.sin(time * 0.7 + m.b * 9) * 8
            const my = ly + Math.sin(ang * 1.1) * rr * 0.8 - ((time * 6 * m.s + m.b * 40) % 24)
            const a = (1 - m.r) * 0.55 + 0.08
            ctx.fillStyle = `rgba(255,232,170,${a.toFixed(3)})`
            ctx.beginPath()
            ctx.arc(mx, my, 1.1 + m.b * 1.3, 0, Math.PI * 2)
            ctx.fill()
          }
          ctx.restore()
        }
      }

      if (g.phase === 'search') {
        g.particles.draw(ctx, time)
        // Candle & feather tool framed symmetrically around the active cursor center,
        // angled inward toward the exact click/tap point so targeting is crystal clear.
        const sw = g.sweep
        if (g.tool > 0.02 || sw) {
          ctx.save()
          const a = sw ? 1 : g.tool
          ctx.globalAlpha = a
          const touch = g.ptr.touch
          const tx = sw ? lx : g.ptr.x
          const ty = sw ? ly : g.ptr.y + (touch ? -54 : 0)
          const candleSprite = imgs['tool:candle' as keyof typeof imgs]
          const featherSprite = imgs['tool:feather' as keyof typeof imgs]

          // Candle on the left-lower side, angled gently inward toward (tx, ty)
          const candleX = tx - 52
          const candleY = ty + 54
          drawCandle(ctx, candleX, candleY, time, candleSprite, 0.22)

          if (sw) {
            const spot = g.deal[sw.spot]
            const e = easeOutCubic(sw.t)
            const fx = spot.x - sw.dir * 70 + sw.dir * e * 140
            drawFeather(
              ctx,
              fx,
              spot.y + 34,
              sw.dir * (0.9 + Math.sin(sw.t * Math.PI * 4) * 0.25),
              featherSprite,
            )
          } else {
            // Feather mirrored on the right-lower side so its natural curve leans inward toward (tx, ty)
            drawFeather(
              ctx,
              tx + 54,
              ty + 54,
              0.08 + Math.sin(time * 1.6) * 0.035,
              featherSprite,
              true,
            )

            // Crisp warm glowing center indicator right between the angled candle & feather
            const pulse = 0.85 + 0.15 * Math.sin(time * 5.2)
            ctx.save()
            ctx.translate(tx, ty)
            ctx.strokeStyle = `rgba(255, 240, 180, ${(0.92 * pulse).toFixed(3)})`
            ctx.lineWidth = 2.4
            ctx.beginPath()
            ctx.arc(0, 0, 10, 0, Math.PI * 2)
            ctx.stroke()
            ctx.fillStyle = '#fff9de'
            ctx.beginPath()
            ctx.arc(0, 0, 3.4, 0, Math.PI * 2)
            ctx.fill()
            ctx.restore()
          }
          ctx.restore()
        }
      }

      if (g.phase === 'finale') {
        if (finaleImg) drawBackdrop(ctx, finaleImg, wb, { alpha: easeOutCubic(g.finFade) })
        ctx.save()
        ctx.globalAlpha = easeOutCubic(g.finFade)
        const k = fireIntensity()
        drawBonfire(ctx, time, k)

        // Collected chametz waiting, then tossed into the fire.
        for (const it of g.finItems) {
          const img = imgs[`food:${it.id}` as keyof typeof imgs]
          if (!img || it.burned) continue
          const u = clamp((g.finT - it.launchAt) / 1.15, 0, 1)
          const e = easeOutCubic(u)
          const tx = FIRE_X + (it.startX - FIRE_X) * 0.04
          const ty = FIRE_Y - 50
          const x = it.startX + (tx - it.startX) * e
          const y = it.startY + (ty - it.startY) * e - Math.sin(u * Math.PI) * 230
          const bob = u === 0 ? Math.sin(time * 2 + it.startX) * 3 : 0
          drawSprite(ctx, img, x, y + bob, {
            h: 78 * (1 - u * 0.45),
            rot: u * it.spin,
            alpha: (0.5 + 0.5 * smoothstep(0, 0.4, g.finT)) * (1 - smoothstep(0.8, 1, u)),
            shadowAlpha: u === 0 ? 0.2 : 0,
          })
          if (u > 0.55) {
            drawSpriteGlow(ctx, x, y, 50 * (u - 0.4), 'crimson', 0.5 * u)
          }
        }
        g.particles.draw(ctx, time)
        ctx.restore()
      }
    }

    let raf = 0
    let last = performance.now()
    let time = 0
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      time += dt
      update(dt)
      render(time)
    }
    const start = () => {
      if (raf) return
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
    const stop = () => {
      if (raf) {
        cancelAnimationFrame(raf)
        raf = 0
      }
    }
    const onVisibilityChange = () => {
      if (document.hidden) stop()
      else start()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    if (!document.hidden) start()

    return () => {
      mountedRef.current = false
      g.gen++
      stop()
      document.removeEventListener('visibilitychange', onVisibilityChange)
      detach()
      canvas.removeEventListener('pointerleave', onLeave)
      stopChametz()
      stopAmbience()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const pipTone = isWon ? 'light' : 'dark'
  const pips = (
    <div
      role="img"
      aria-label={`${Math.min(roomUI + 1, ROOMS.length)} / ${ROOMS.length}`}
      className="flex items-center gap-1.5 rounded-full px-3 py-2"
      style={{
        background: pipTone === 'dark' ? 'rgba(12,9,22,0.78)' : 'rgba(255,246,226,0.88)',
      }}
    >
      {ROOMS.map((r, i) => {
        const current = !isWon && i === roomUI
        const done = isWon || i < roomUI
        return (
          <span
            key={r.id}
            aria-hidden="true"
            style={{
              display: 'block',
              width: 8,
              height: 12,
              borderRadius: '50% 50% 50% 50% / 62% 62% 38% 38%',
              background: done || current ? 'linear-gradient(#fff2b0, #f2b536)' : 'rgba(242,181,54,0.26)',
              border: pipTone === 'light' && !done && !current ? '1px solid rgba(120,80,20,0.4)' : 'none',
              transform: current ? 'scale(1.45)' : 'scale(1)',
              boxShadow: current ? '0 0 9px 2px rgba(255,200,80,0.85)' : 'none',
              opacity: done && !current ? 0.85 : 1,
              transition: 'transform 0.3s, box-shadow 0.3s, opacity 0.3s',
            }}
          />
        )
      })}
    </div>
  )

  return (
    <div className="fixed inset-0 overflow-hidden" style={{ background: '#0b0912' }}>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="Find the chametz"
        className="absolute inset-0 h-full w-full"
        style={{ touchAction: 'none', cursor: isWon ? 'default' : 'pointer' }}
      />
      <GameHud
        tone={isWon ? 'light' : 'dark'}
        muted={muted}
        onToggleMute={toggleMute}
        onRestart={restart}
        won={isWon}
        leftSlot={pips}
      />
    </div>
  )
}

export { PesachGame }
