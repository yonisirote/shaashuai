import {
  INK_SOFT,
  clamp,
  createOffscreenCache,
  drawBackdrop,
  drawFestoonLights,
  drawPaperOverlay,
  drawSprite,
  drawSpriteGlow,
  drawSunbeams,
  lerp,
  mulberry32,
  roundRectPath,
  softShadow,
  type OffscreenCache,
  type WorldBounds,
} from '../../engine'
import bgPesachUrl from '../../assets/art/regalim/bg-pesach.webp'
import bgShavuotUrl from '../../assets/art/regalim/bg-shavuot.webp'
import bgSukkotUrl from '../../assets/art/regalim/bg-sukkot.webp'
import jerusalemGateUrl from '../../assets/art/regalim/jerusalem-gate.webp'
import villageHouseUrl from '../../assets/art/regalim/village-house.webp'
import scenicWildflowersUrl from '../../assets/art/regalim/scenic-wildflowers.webp'
import scenicWheatUrl from '../../assets/art/regalim/scenic-wheat.webp'
import scenicSukkahUrl from '../../assets/art/regalim/scenic-sukkah.webp'
import scenicOliveUrl from '../../assets/art/regalim/scenic-olive.webp'
import scenicGrapesUrl from '../../assets/art/pesach/food-grapes.webp'
import pilgrimPesachUrl from '../../assets/art/regalim/pilgrim-pesach.webp'
import pilgrimShavuotUrl from '../../assets/art/regalim/pilgrim-shavuot.webp'
import pilgrimSukkotUrl from '../../assets/art/regalim/pilgrim-sukkot.webp'
import {
  DIR_E,
  DIR_N,
  DIR_S,
  DIR_W,
  type Dir,
  type GridTile,
  type LevelVariant,
  type PathStep,
  type RegelId,
  type ScenicKind,
  type TileKind,
} from './model'

export const REGALIM_ART_SOURCES = {
  'bg-pesach': bgPesachUrl,
  'bg-shavuot': bgShavuotUrl,
  'bg-sukkot': bgSukkotUrl,
  jerusalem: jerusalemGateUrl,
  village: villageHouseUrl,
  wildflowers: scenicWildflowersUrl,
  wheat: scenicWheatUrl,
  sukkah: scenicSukkahUrl,
  olive: scenicOliveUrl,
  grapes: scenicGrapesUrl,
  'pilgrim-pesach': pilgrimPesachUrl,
  'pilgrim-shavuot': pilgrimShavuotUrl,
  'pilgrim-sukkot': pilgrimSukkotUrl,
} as const

export type RegalimImages = Partial<Record<keyof typeof REGALIM_ART_SOURCES, HTMLImageElement>>

export interface BoardLayout {
  x: number
  y: number
  width: number
  height: number
  tileSize: number
  cols: number
  rows: number
}

/**
 * Computes a dominant, screen-filling central puzzle board (~60% of the viewport)
 * while leaving crisp left/right shoulders for the illustrated village & Jerusalem gate.
 */
export function computeBoardLayout(cols: number, rows: number): BoardLayout {
  const maxW = 910
  const maxH = 604
  const tileSize = Math.min(Math.floor(maxW / cols), Math.floor(maxH / rows), 200)
  const width = cols * tileSize
  const height = rows * tileSize
  const x = Math.round(636 - width * 0.5)
  const y = Math.round(386 - height * 0.5)
  return { x, y, width, height, tileSize, cols, rows }
}

export function tileCenter(layout: BoardLayout, row: number, col: number): { x: number; y: number } {
  return {
    x: layout.x + (col + 0.5) * layout.tileSize,
    y: layout.y + (row + 0.5) * layout.tileSize,
  }
}

export function tileEdgePoint(
  layout: BoardLayout,
  row: number,
  col: number,
  side: Dir,
): { x: number; y: number } {
  const c = tileCenter(layout, row, col)
  const half = layout.tileSize * 0.5
  if (side === DIR_N) return { x: c.x, y: c.y - half }
  if (side === DIR_E) return { x: c.x + half, y: c.y }
  if (side === DIR_S) return { x: c.x, y: c.y + half }
  return { x: c.x - half, y: c.y }
}

export interface SampledPathPose {
  x: number
  y: number
  dx: number
  dy: number
  alpha: number
}

/**
 * Samples a smooth continuous world position & velocity along a village's solved
 * PathStep[] from the village doorstep through every cobblestone tile curve
 * right into Jerusalem's open Golden Gate.
 */
export function sampleProcessionPose(
  layout: BoardLayout,
  variant: LevelVariant,
  villageIdx: number,
  path: readonly PathStep[],
  progress: number,
): SampledPathPose {
  const t = clamp(progress, 0, 1)
  const village = variant.villages[villageIdx]
  const vEdge = tileEdgePoint(layout, village.row, village.col, DIR_W)
  const vStart = { x: vEdge.x - 86, y: vEdge.y }
  const jEdge = tileEdgePoint(layout, variant.jerusalem.row, variant.jerusalem.col, DIR_E)
  const jEnd = { x: jEdge.x + 114, y: jEdge.y }

  const leadW = 0.72
  const exitW = 0.92
  const totalW = leadW + path.length + exitW
  const u = t * totalW

  if (u <= leadW) {
    const k = u / leadW
    return {
      x: lerp(vStart.x, vEdge.x, k),
      y: lerp(vStart.y, vEdge.y, k),
      dx: 1,
      dy: 0,
      alpha: clamp(k * 4.5, 0.3, 1),
    }
  }

  if (u >= leadW + path.length) {
    const k = (u - (leadW + path.length)) / exitW
    return {
      x: lerp(jEdge.x, jEnd.x, k),
      y: lerp(jEdge.y, jEnd.y, k),
      dx: 1,
      dy: 0,
      alpha: clamp(1 - Math.max(0, k - 0.56) / 0.44, 0, 1),
    }
  }

  const tileU = u - leadW
  const stepIdx = Math.min(path.length - 1, Math.floor(tileU))
  const localT = clamp(tileU - stepIdx, 0, 1)
  const step = path[stepIdx]

  const p0 = tileEdgePoint(layout, step.row, step.col, step.enterFrom)
  const p1 = tileCenter(layout, step.row, step.col)
  const p2 = tileEdgePoint(layout, step.row, step.col, step.exitTo)

  const inv = 1 - localT
  const x = inv * inv * p0.x + 2 * inv * localT * p1.x + localT * localT * p2.x
  const y = inv * inv * p0.y + 2 * inv * localT * p1.y + localT * localT * p2.y
  const dx = 2 * inv * (p1.x - p0.x) + 2 * localT * (p2.x - p1.x)
  const dy = 2 * inv * (p1.y - p0.y) + 2 * localT * (p2.y - p1.y)

  return { x, y, dx, dy, alpha: 1 }
}

/* ----------------------------------------------------- Seasonal Palettes */

interface SeasonPalette {
  fallbackTop: string
  fallbackBottom: string
  sunBeamRgb: string
  frameRim: string
  frameBody: string
  frameBed: string
  tileWashTop: string
  tileWashBottom: string
  tileLitTop: string
  tileLitBottom: string
  tileInk: string
  stoneBase: string
  stoneLight: string
  stoneShadow: string
  stoneLitBase: string
  stoneLitLight: string
  stoneLitShadow: string
  tuftColor: string
  flowerColor: string
  bannerPrimary: string
  bannerSecondary: string
}

const PALETTES: Record<RegelId, SeasonPalette> = {
  pesach: {
    fallbackTop: '#8cc7e8',
    fallbackBottom: '#6a9d56',
    sunBeamRgb: '255, 245, 200',
    frameRim: '#f3e5c5',
    frameBody: '#8a7254',
    frameBed: '#5b8248',
    tileWashTop: '#b7d493',
    tileWashBottom: '#8fb46c',
    tileLitTop: '#cde3a0',
    tileLitBottom: '#9fc573',
    tileInk: 'rgba(72, 56, 36, 0.42)',
    stoneBase: '#dfd5c3',
    stoneLight: '#f3ece0',
    stoneShadow: '#a79982',
    stoneLitBase: '#f7db92',
    stoneLitLight: '#fff4cb',
    stoneLitShadow: '#c79538',
    tuftColor: '#669448',
    flowerColor: '#e25444',
    bannerPrimary: '#2f8e68',
    bannerSecondary: '#f2bf49',
  },
  shavuot: {
    fallbackTop: '#6ab2dc',
    fallbackBottom: '#c29e4c',
    sunBeamRgb: '255, 226, 152',
    frameRim: '#f6e4bd',
    frameBody: '#8e6b40',
    frameBed: '#927439',
    tileWashTop: '#e7cf8e',
    tileWashBottom: '#c8a85c',
    tileLitTop: '#f3dc98',
    tileLitBottom: '#d8b663',
    tileInk: 'rgba(92, 66, 30, 0.44)',
    stoneBase: '#dfd3be',
    stoneLight: '#f4ebd9',
    stoneShadow: '#a69374',
    stoneLitBase: '#f9d87c',
    stoneLitLight: '#fff3c2',
    stoneLitShadow: '#c78c28',
    tuftColor: '#a88636',
    flowerColor: '#5c7cd6',
    bannerPrimary: '#7c3aed',
    bannerSecondary: '#f5b832',
  },
  sukkot: {
    fallbackTop: '#cb8869',
    fallbackBottom: '#7c6b42',
    sunBeamRgb: '255, 206, 138',
    frameRim: '#f0d8b2',
    frameBody: '#73543b',
    frameBed: '#645435',
    tileWashTop: '#cbb784',
    tileWashBottom: '#a28c5c',
    tileLitTop: '#dfc78c',
    tileLitBottom: '#b99f62',
    tileInk: 'rgba(72, 50, 28, 0.46)',
    stoneBase: '#d8cdc0',
    stoneLight: '#eee6db',
    stoneShadow: '#9b8c7b',
    stoneLitBase: '#f7cf73',
    stoneLitLight: '#ffefc0',
    stoneLitShadow: '#c28326',
    tuftColor: '#73824c',
    flowerColor: '#d96b27',
    bannerPrimary: '#d97706',
    bannerSecondary: '#16a34a',
  },
}

/* ------------------------------------------- Offscreen Painterly Road Cache */

const roadTileCache = new Map<string, OffscreenCache>()

/**
 * Draws organic hand-inked Jerusalem cobblestones along a line or arc so every
 * road piece looks like a genuine ink-and-watercolor picture-book illustration.
 */
function paintHandInkedCobbles(
  ctx: CanvasRenderingContext2D,
  kind: TileKind,
  s: number,
  pal: SeasonPalette,
  connected: boolean,
  bridge: boolean,
): void {
  const half = s * 0.5
  const roadW = s * 0.36
  const curbW = roadW + 10
  const baseFill = connected ? pal.stoneLitBase : pal.stoneBase
  const lightFill = connected ? pal.stoneLitLight : pal.stoneLight
  const shadowFill = connected ? pal.stoneLitShadow : pal.stoneShadow

  const traceCenterline = () => {
    ctx.beginPath()
    if (kind === 'straight') {
      ctx.moveTo(-half - 4, 0)
      ctx.lineTo(half + 4, 0)
    } else if (kind === 'elbow') {
      ctx.arc(half, -half, half, Math.PI * 0.5, Math.PI)
    } else if (kind === 'tee') {
      ctx.moveTo(-half - 4, 0)
      ctx.lineTo(half + 4, 0)
      ctx.moveTo(0, 0)
      ctx.lineTo(0, -half - 4)
    } else if (kind === 'cross') {
      ctx.moveTo(-half - 4, 0)
      ctx.lineTo(half + 4, 0)
      ctx.moveTo(0, -half - 4)
      ctx.lineTo(0, half + 4)
    }
  }

  ctx.lineCap = 'butt'
  ctx.lineJoin = 'round'

  // 1. Soft watercolor shadow edge along the road verge
  ctx.strokeStyle = 'rgba(62, 42, 22, 0.24)'
  ctx.lineWidth = curbW + 6
  traceCenterline()
  ctx.stroke()

  // 2. Hand-inked outer curb stone border
  ctx.strokeStyle = shadowFill
  ctx.lineWidth = curbW
  traceCenterline()
  ctx.stroke()

  // 3. Warm limestone road mortar bed
  ctx.strokeStyle = baseFill
  ctx.lineWidth = roadW
  traceCenterline()
  ctx.stroke()

  // 4. Individual hand-laid rounded limestone flagstones along the path!
  const rng = mulberry32(
    (kind === 'straight' ? 11 : kind === 'elbow' ? 23 : kind === 'tee' ? 37 : 53) +
      (connected ? 100 : 0),
  )

  const drawStoneBlock = (x: number, y: number, ang: number, len: number, wid: number) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(ang)
    const shade = rng()
    ctx.fillStyle = shade > 0.55 ? lightFill : shade > 0.22 ? baseFill : shadowFill
    ctx.globalAlpha = shade > 0.22 ? 0.92 : 0.45
    roundRectPath(ctx, -len * 0.5, -wid * 0.5, len, wid, Math.min(len, wid) * 0.32)
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.strokeStyle = connected ? 'rgba(138, 86, 22, 0.48)' : 'rgba(84, 68, 52, 0.42)'
    ctx.lineWidth = 1.35
    ctx.stroke()

    // Subtle cream specular highlight on top facet
    ctx.fillStyle = 'rgba(255, 252, 240, 0.34)'
    roundRectPath(ctx, -len * 0.38, -wid * 0.36, len * 0.72, wid * 0.28, 2)
    ctx.fill()
    ctx.restore()
  }

  const paintStraightStones = (x1: number, y1: number, x2: number, y2: number) => {
    const dx = x2 - x1
    const dy = y2 - y1
    const dist = Math.hypot(dx, dy)
    const ang = Math.atan2(dy, dx)
    const steps = Math.max(3, Math.round(dist / (s * 0.165)))
    const stepLen = dist / steps
    const laneOff = roadW * 0.22
    const nx = -dy / dist
    const ny = dx / dist

    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps
      const cx = lerp(x1, x2, t)
      const cy = lerp(y1, y2, t)
      const stagger = i % 2 === 0 ? 0.08 : -0.08
      const s1 = stepLen * (0.82 + rng() * 0.1)
      const s2 = stepLen * (0.82 + rng() * 0.1)
      const wStone = roadW * 0.39

      drawStoneBlock(
        cx + nx * laneOff + Math.cos(ang) * stepLen * stagger,
        cy + ny * laneOff + Math.sin(ang) * stepLen * stagger,
        ang,
        s1,
        wStone,
      )
      drawStoneBlock(
        cx - nx * laneOff - Math.cos(ang) * stepLen * stagger,
        cy - ny * laneOff - Math.sin(ang) * stepLen * stagger,
        ang,
        s2,
        wStone,
      )
    }
  }

  if (kind === 'straight') {
    paintStraightStones(-half + 4, 0, half - 4, 0)
  } else if (kind === 'elbow') {
    const count = 6
    const rOuter = half + roadW * 0.21
    const rInner = half - roadW * 0.21
    for (let i = 0; i < count; i++) {
      const a = Math.PI * 0.5 + ((i + 0.5) / count) * (Math.PI * 0.5)
      const tang = a + Math.PI * 0.5
      drawStoneBlock(
        half + Math.cos(a) * rOuter,
        -half + Math.sin(a) * rOuter,
        tang,
        (Math.PI * 0.5 * rOuter) / count * 0.84,
        roadW * 0.38,
      )
      drawStoneBlock(
        half + Math.cos(a) * rInner,
        -half + Math.sin(a) * rInner,
        tang,
        (Math.PI * 0.5 * rInner) / count * 0.82,
        roadW * 0.36,
      )
    }
  } else if (kind === 'tee') {
    paintStraightStones(-half + 4, 0, half - 4, 0)
    paintStraightStones(0, -roadW * 0.18, 0, -half + 4)
  } else if (kind === 'cross') {
    paintStraightStones(-half + 4, 0, half - 4, 0)
    paintStraightStones(0, -half + 4, 0, half - 4)
  }

  // 5. Delicate brown ink curb edge lines (matches Shaashuai pen-and-ink style!)
  ctx.strokeStyle = connected ? 'rgba(130, 82, 20, 0.55)' : 'rgba(78, 60, 44, 0.52)'
  ctx.lineWidth = 1.8
  const strokeOffset = (offset: number) => {
    ctx.beginPath()
    if (kind === 'straight') {
      ctx.moveTo(-half - 2, offset)
      ctx.lineTo(half + 2, offset)
    } else if (kind === 'elbow') {
      ctx.arc(half, -half, half + offset, Math.PI * 0.5, Math.PI)
    }
    ctx.stroke()
  }
  if (kind === 'straight' || kind === 'elbow') {
    strokeOffset(curbW * 0.5)
    strokeOffset(-curbW * 0.5)
  }

  // 6. Luminous golden sunlight wash down the middle when connected
  if (connected) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = 'rgba(255, 244, 185, 0.34)'
    ctx.lineWidth = roadW * 0.55
    traceCenterline()
    ctx.stroke()
    ctx.restore()
  }

  // 7. Hand-inked carved limestone bridge parapets on bridge tiles
  if (bridge && kind === 'straight') {
    const railY = roadW * 0.5 + 5
    const drawParapet = (y: number) => {
      const rw = s * 0.72
      const rh = 11
      const rx = -rw * 0.5
      // Shadow beneath parapet
      ctx.fillStyle = 'rgba(54, 38, 22, 0.25)'
      roundRectPath(ctx, rx + 2, y - rh * 0.5 + 3, rw, rh, 4)
      ctx.fill()
      // Limestone wall blocks
      ctx.fillStyle = connected ? '#f8e6b4' : '#e8decb'
      roundRectPath(ctx, rx, y - rh * 0.5, rw, rh, 4)
      ctx.fill()
      ctx.strokeStyle = INK_SOFT
      ctx.lineWidth = 1.8
      ctx.stroke()
      // Individual stone block joints
      for (let b = 1; b <= 4; b++) {
        const bx = rx + (rw * b) / 5
        ctx.beginPath()
        ctx.moveTo(bx, y - rh * 0.5 + 1)
        ctx.lineTo(bx, y + rh * 0.5 - 1)
        ctx.stroke()
      }
      // End post caps
      for (const px of [rx - 2, rx + rw - 10]) {
        ctx.fillStyle = connected ? '#fff1c9' : '#f1e9d8'
        roundRectPath(ctx, px, y - rh * 0.65, 12, rh * 1.3, 3)
        ctx.fill()
        ctx.stroke()
      }
    }
    drawParapet(-railY)
    drawParapet(railY)
  }

  // 8. Soft botanical corner accents (grass blades, wildflowers, tiny pebbles)
  if (!bridge) {
    const drawTuft = (tx: number, ty: number, withFlower: boolean) => {
      ctx.save()
      ctx.translate(tx, ty)
      ctx.strokeStyle = pal.tuftColor
      ctx.lineWidth = 2
      ctx.lineCap = 'round'
      for (const [dx, dy] of [[-6, -8], [0, -11], [6, -7]]) {
        ctx.beginPath()
        ctx.moveTo(0, 2)
        ctx.quadraticCurveTo(dx * 0.4, dy * 0.5, dx, dy)
        ctx.stroke()
      }
      if (withFlower) {
        ctx.fillStyle = pal.flowerColor
        ctx.beginPath()
        ctx.arc(4, -9, 3.6, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#fff9df'
        ctx.beginPath()
        ctx.arc(-4, -7, 2.8, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }

    if (kind === 'straight') {
      drawTuft(-half * 0.48, -half * 0.56, true)
      drawTuft(half * 0.46, half * 0.62, false)
    } else if (kind === 'elbow') {
      drawTuft(-half * 0.46, half * 0.48, true)
      drawTuft(-half * 0.62, -half * 0.28, false)
    }
  }
}

function getRoadOverlayCache(
  regel: RegelId,
  kind: TileKind,
  connected: boolean,
  bridge: boolean,
  tileSize: number,
): OffscreenCache {
  const key = `${regel}:${kind}:${connected ? 1 : 0}:${bridge ? 1 : 0}:${tileSize}`
  const existing = roadTileCache.get(key)
  if (existing) return existing

  const pal = PALETTES[regel]
  const pixelScale = tileSize >= 160 ? 1.5 : 2
  const cache = createOffscreenCache(
    tileSize,
    tileSize,
    (ctx, w, h) => {
      ctx.translate(w * 0.5, h * 0.5)
      paintHandInkedCobbles(ctx, kind, tileSize, pal, connected, bridge)
    },
    pixelScale,
  )
  roadTileCache.set(key, cache)
  return cache
}

/* ----------------------------------------------------- Backdrop Renderer */

export function drawRegelBackdrop(
  ctx: CanvasRenderingContext2D,
  bounds: WorldBounds,
  regel: RegelId,
  images: RegalimImages,
  time: number,
  twilight = 0,
): void {
  const pal = PALETTES[regel]
  const bgKey =
    regel === 'pesach' ? 'bg-pesach' : regel === 'shavuot' ? 'bg-shavuot' : 'bg-sukkot'
  const bgImg = images[bgKey]

  if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
    drawBackdrop(ctx, bgImg, bounds)
  } else {
    const g = ctx.createLinearGradient(0, bounds.minY, 0, bounds.maxY)
    g.addColorStop(0, pal.fallbackTop)
    g.addColorStop(1, pal.fallbackBottom)
    ctx.fillStyle = g
    ctx.fillRect(bounds.minX, bounds.minY, bounds.width, bounds.height)
  }

  // Gentle animated warm sunbeams streaming from the upper-right sky
  drawSunbeams(ctx, 1140, -30, time, 0.08 * (1 - twilight * 0.7), pal.sunBeamRgb)

  // Starry twilight veil for the Sukkot Grand Finale!
  if (twilight > 0.01) {
    ctx.save()
    const nightGrad = ctx.createLinearGradient(0, bounds.minY, 0, bounds.maxY)
    nightGrad.addColorStop(0, `rgba(16, 20, 52, ${0.74 * twilight})`)
    nightGrad.addColorStop(0.55, `rgba(34, 24, 62, ${0.46 * twilight})`)
    nightGrad.addColorStop(1, `rgba(22, 16, 38, ${0.34 * twilight})`)
    ctx.fillStyle = nightGrad
    ctx.fillRect(bounds.minX, bounds.minY, bounds.width, bounds.height)

    const srng = mulberry32(9001)
    for (let i = 0; i < 40; i++) {
      const sx = bounds.minX + 30 + srng() * (bounds.width - 60)
      const sy = bounds.minY + 14 + srng() * 145
      const tw = 0.45 + 0.55 * Math.sin(time * 2.6 + i * 1.4)
      const r = (1.3 + srng() * 2.0) * tw
      ctx.fillStyle =
        i % 3 === 0
          ? `rgba(255, 242, 180, ${twilight * tw})`
          : `rgba(232, 242, 255, ${twilight * tw * 0.85})`
      ctx.beginPath()
      ctx.arc(sx, sy, r, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }

  drawPaperOverlay(ctx, bounds, 0.025)
}

/* ------------------------------------------------ Left Anchor: Village(s) */

export function drawVillageAnchor(
  ctx: CanvasRenderingContext2D,
  layout: BoardLayout,
  regel: RegelId,
  images: RegalimImages,
  villageRow: number,
  connectedStart: boolean,
  time: number,
  compact: boolean,
): void {
  const pal = PALETTES[regel]
  const edge = tileEdgePoint(layout, villageRow, 0, DIR_W)
  const roadW = layout.tileSize * 0.36
  const stubLen = compact ? 74 : 96

  ctx.save()

  // Hand-inked stone entry stub connecting village directly to the board's West edge
  ctx.fillStyle = connectedStart ? pal.stoneLitBase : pal.stoneBase
  ctx.strokeStyle = connectedStart ? pal.stoneLitShadow : pal.stoneShadow
  ctx.lineWidth = 3.2
  roundRectPath(ctx, edge.x - stubLen, edge.y - roadW * 0.5, stubLen + 8, roadW, 8)
  ctx.fill()
  ctx.stroke()

  if (connectedStart) {
    drawSpriteGlow(ctx, edge.x - 10, edge.y, 46, 'gold', 0.4)
  } else {
    // Gentle animated golden chevron inviting the player to connect the village road
    const pulse = 0.55 + 0.45 * Math.sin(time * 4.2)
    const gx = edge.x - 24 + Math.sin(time * 3.8) * 4.5
    ctx.strokeStyle = `rgba(255, 245, 190, ${0.92 * pulse})`
    ctx.lineWidth = 4.2
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(gx - 8, edge.y - 9)
    ctx.lineTo(gx + 3, edge.y)
    ctx.lineTo(gx - 8, edge.y + 9)
    ctx.stroke()
  }

  // Illustrated watercolor Jerusalem-stone village cottage!
  const houseH = compact ? 132 : 178
  const houseX = Math.max(houseH * 0.46, edge.x - (compact ? 94 : 118))
  const houseY = edge.y + (compact ? 8 : 16)

  if (images.village && images.village.complete && images.village.naturalWidth > 0) {
    drawSprite(ctx, images.village, houseX, houseY, {
      h: houseH,
      anchorX: 0.5,
      anchorY: 0.72,
      shadowAlpha: 0.24,
      shadowOffsetY: houseH * 0.19,
    })
  } else {
    softShadow(ctx, houseX, houseY + 26, 48, 12, 0.24)
    ctx.fillStyle = '#f2e4c6'
    roundRectPath(ctx, houseX - 38, houseY - 36, 76, 62, 8)
    ctx.fill()
    ctx.strokeStyle = INK_SOFT
    ctx.lineWidth = 2
    ctx.stroke()
  }

  ctx.restore()
}

/* ------------------------------------------- Right Anchor: Golden Jerusalem */

export function drawJerusalemAnchor(
  ctx: CanvasRenderingContext2D,
  layout: BoardLayout,
  regel: RegelId,
  images: RegalimImages,
  jerusalemRow: number,
  gateOpen: number,
  litCount: number,
  totalVillages: number,
  time: number,
  celebrating: boolean,
): void {
  const pal = PALETTES[regel]
  const edge = tileEdgePoint(layout, jerusalemRow, layout.cols - 1, DIR_E)
  const roadW = layout.tileSize * 0.36
  const allLit = litCount >= totalVillages

  ctx.save()

  // Warm stone road stub bridging right from the board edge into Jerusalem's gateway
  ctx.fillStyle = allLit ? pal.stoneLitBase : pal.stoneBase
  ctx.strokeStyle = allLit ? pal.stoneLitShadow : pal.stoneShadow
  ctx.lineWidth = 3.2
  roundRectPath(ctx, edge.x - 6, edge.y - roadW * 0.5, 92, roadW, 8)
  ctx.fill()
  ctx.stroke()

  const spriteH = Math.min(350, layout.height * 0.58)
  const gateCenterX = Math.min(1280 - spriteH * 0.36, edge.x + 114)
  const gateCenterY = clamp(edge.y - 22, 195, 515)

  // Warm golden sanctuary glow behind the illustrated Golden Dome & Gate
  drawSpriteGlow(
    ctx,
    gateCenterX,
    gateCenterY - spriteH * 0.14,
    allLit ? 195 : 145,
    'gold',
    allLit ? 0.55 : 0.28,
  )

  if (images.jerusalem && images.jerusalem.complete && images.jerusalem.naturalWidth > 0) {
    drawSprite(ctx, images.jerusalem, gateCenterX, gateCenterY, {
      h: spriteH,
      anchorX: 0.46,
      anchorY: 0.56,
      shadowAlpha: 0.28,
      shadowOffsetY: spriteH * 0.39,
    })
  } else {
    ctx.fillStyle = '#efdcb4'
    roundRectPath(ctx, edge.x + 36, edge.y - 90, 160, 180, 12)
    ctx.fill()
    ctx.strokeStyle = INK_SOFT
    ctx.lineWidth = 2.4
    ctx.stroke()
  }

  // Radiant light pouring out of Jerusalem's open arched gate when solved!
  if (gateOpen > 0.05) {
    drawSpriteGlow(
      ctx,
      edge.x + 104,
      edge.y - 10,
      95 * gateOpen,
      'gold',
      0.55 * gateOpen,
    )
  }

  // Glowing lantern halos right over the two wrought-iron hanging lanterns flanking the gate
  const lanternLeftLit = litCount >= 1
  const lanternRightLit = litCount >= totalVillages
  if (lanternLeftLit) {
    drawSpriteGlow(ctx, gateCenterX - spriteH * 0.06, gateCenterY - spriteH * 0.01, 34, 'amber', 0.72)
  }
  if (lanternRightLit) {
    drawSpriteGlow(ctx, gateCenterX + spriteH * 0.26, gateCenterY - spriteH * 0.01, 34, 'amber', 0.72)
  }

  // Fluttering festive banners above the ramparts when celebrating!
  if (celebrating) {
    const bx = gateCenterX - spriteH * 0.14
    const by = gateCenterY - spriteH * 0.32
    for (let i = 0; i < 2; i++) {
      const px = bx + i * (spriteH * 0.32)
      const wave = Math.sin(time * 5 + i * 1.6) * 5.5
      ctx.strokeStyle = '#6b4725'
      ctx.lineWidth = 2.4
      ctx.beginPath()
      ctx.moveTo(px, by)
      ctx.lineTo(px, by - 36)
      ctx.stroke()
      ctx.fillStyle = i === 0 ? pal.bannerPrimary : pal.bannerSecondary
      ctx.beginPath()
      ctx.moveTo(px, by - 34)
      ctx.quadraticCurveTo(px + 15, by - 30 + wave * 0.5, px + 30, by - 27 + wave)
      ctx.lineTo(px + 23, by - 20 + wave * 0.7)
      ctx.lineTo(px + 30, by - 14 + wave)
      ctx.quadraticCurveTo(px + 14, by - 17 + wave * 0.4, px, by - 19)
      ctx.closePath()
      ctx.fill()
    }
  }

  // Warm twilight string lights along Jerusalem's ramparts on the Sukkot Grand Finale!
  if (celebrating && regel === 'sukkot') {
    drawFestoonLights(
      ctx,
      [
        {
          x1: gateCenterX - spriteH * 0.34,
          y1: gateCenterY - spriteH * 0.24,
          x2: gateCenterX + spriteH * 0.38,
          y2: gateCenterY - spriteH * 0.16,
          sag: 24,
          bulbs: 6,
        },
      ],
      time,
      1,
    )
  }

  ctx.restore()
}

/* ------------------------------------------- Puzzle Board Frame & Stream */

export function drawBoardFrame(
  ctx: CanvasRenderingContext2D,
  layout: BoardLayout,
  regel: RegelId,
  variant: LevelVariant,
  time: number,
): void {
  const pal = PALETTES[regel]
  const pad = 12

  ctx.save()

  // Grounded soft shadow beneath the carved stone map frame
  ctx.fillStyle = 'rgba(38, 24, 10, 0.24)'
  roundRectPath(
    ctx,
    layout.x - pad + 4,
    layout.y - pad + 10,
    layout.width + pad * 2,
    layout.height + pad * 2,
    24,
  )
  ctx.fill()

  // Warm carved Jerusalem-stone border frame
  const rimGrad = ctx.createLinearGradient(layout.x, layout.y - pad, layout.x, layout.y + layout.height + pad)
  rimGrad.addColorStop(0, pal.frameRim)
  rimGrad.addColorStop(0.5, pal.frameBody)
  rimGrad.addColorStop(1, '#5d452c')
  ctx.fillStyle = rimGrad
  roundRectPath(ctx, layout.x - pad, layout.y - pad, layout.width + pad * 2, layout.height + pad * 2, 22)
  ctx.fill()
  ctx.strokeStyle = 'rgba(72, 48, 26, 0.58)'
  ctx.lineWidth = 2.4
  ctx.stroke()

  // Soft parchment highlight along top inner rim
  ctx.strokeStyle = 'rgba(255, 250, 232, 0.65)'
  ctx.lineWidth = 1.6
  roundRectPath(ctx, layout.x - pad + 3, layout.y - pad + 3, layout.width + pad * 2 - 6, layout.height + pad * 2 - 6, 19)
  ctx.stroke()

  // Recessed garden mosaic bed
  ctx.fillStyle = pal.frameBed
  roundRectPath(ctx, layout.x - 3, layout.y - 3, layout.width + 6, layout.height + 6, 14)
  ctx.fill()

  // Continuous painted watercolor brook running behind stream columns
  if (variant.streamCells && variant.streamCells.length > 0) {
    const col = variant.streamCells[0][1]
    const sx = layout.x + (col + 0.5) * layout.tileSize
    const streamW = layout.tileSize * 0.38

    ctx.save()
    roundRectPath(ctx, layout.x - 3, layout.y - 3, layout.width + 6, layout.height + 6, 14)
    ctx.clip()

    const waterG = ctx.createLinearGradient(sx - streamW * 0.5, 0, sx + streamW * 0.5, 0)
    waterG.addColorStop(0, '#4a9ac2')
    waterG.addColorStop(0.5, '#85d2eb')
    waterG.addColorStop(1, '#4a9ac2')
    ctx.fillStyle = waterG
    ctx.fillRect(sx - streamW * 0.5, layout.y - 4, streamW, layout.height + 8)

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)'
    ctx.lineWidth = 2.2
    ctx.lineCap = 'round'
    for (let i = 0; i < 10; i++) {
      const ry = layout.y + ((i * 64 + time * 34) % (layout.height + 24)) - 12
      const rx = sx + Math.sin(time * 2.1 + i) * 6
      ctx.beginPath()
      ctx.moveTo(rx - 8, ry)
      ctx.quadraticCurveTo(rx, ry - 3.5, rx + 8, ry)
      ctx.stroke()
    }
    ctx.restore()
  }

  ctx.restore()
}

/* ------------------------------------------- Scenic Landmark Tiles */

function drawScenicTileArt(
  ctx: CanvasRenderingContext2D,
  scenic: ScenicKind,
  images: RegalimImages,
  size: number,
  time: number,
  seed: number,
): void {
  const half = size * 0.5

  if (scenic === 'pond') {
    // Hand-painted watercolor spring brook pond with reeds & water lilies
    const waterG = ctx.createRadialGradient(-8, -8, 6, 0, 2, half * 0.72)
    waterG.addColorStop(0, '#9ee6fa')
    waterG.addColorStop(0.58, '#53a9d4')
    waterG.addColorStop(1, '#347fa8')
    ctx.fillStyle = waterG
    ctx.beginPath()
    ctx.ellipse(0, 3, half * 0.72, half * 0.56, 0.06, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#a89674'
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.strokeStyle = INK_SOFT
    ctx.lineWidth = 1.4
    ctx.stroke()

    const sh = Math.sin(time * 2.3 + seed) * 5
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.68)'
    ctx.lineWidth = 2.2
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(-18 + sh, -6)
    ctx.lineTo(8 + sh, -6)
    ctx.moveTo(-8 - sh, 10)
    ctx.lineTo(18 - sh, 10)
    ctx.stroke()

    // Two lily pads + pink blossom
    ctx.fillStyle = '#4f9c4e'
    ctx.strokeStyle = '#2d5c2b'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.arc(14, 8, size * 0.09, 0.35, Math.PI * 2 - 0.35)
    ctx.lineTo(14, 8)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#ffccd9'
    ctx.beginPath()
    ctx.arc(14, 6, size * 0.036, 0, Math.PI * 2)
    ctx.fill()
    return
  }

  if (scenic === 'vineyard') {
    // Timber pergola + real watercolor grape clusters from Shaashuai's art library!
    ctx.strokeStyle = '#6d4726'
    ctx.lineWidth = 4.2
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(-half * 0.54, half * 0.52)
    ctx.lineTo(-half * 0.54, -half * 0.42)
    ctx.moveTo(half * 0.54, half * 0.52)
    ctx.lineTo(half * 0.54, -half * 0.42)
    ctx.moveTo(-half * 0.64, -half * 0.34)
    ctx.lineTo(half * 0.64, -half * 0.34)
    ctx.stroke()

    // Watercolor vine canopy leaves
    ctx.fillStyle = '#5c9443'
    ctx.strokeStyle = '#385e29'
    ctx.lineWidth = 1.4
    for (const [lx, ly, lr] of [
      [-half * 0.34, -half * 0.32, half * 0.2],
      [0, -half * 0.38, half * 0.23],
      [half * 0.34, -half * 0.32, half * 0.2],
    ]) {
      ctx.beginPath()
      ctx.arc(lx, ly, lr, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }

    if (images.grapes && images.grapes.complete && images.grapes.naturalWidth > 0) {
      drawSprite(ctx, images.grapes, -half * 0.22, half * 0.1, {
        h: size * 0.44,
        rot: -0.08,
        shadowAlpha: 0.16,
      })
      drawSprite(ctx, images.grapes, half * 0.22, half * 0.08, {
        h: size * 0.42,
        rot: 0.1,
        shadowAlpha: 0.16,
      })
    }
    return
  }

  const img =
    scenic === 'wildflowers'
      ? images.wildflowers
      : scenic === 'wheat'
        ? images.wheat
        : scenic === 'sukkah'
          ? images.sukkah
          : images.olive

  if (img && img.complete && img.naturalWidth > 0) {
    const gentleSway =
      scenic === 'wheat' || scenic === 'wildflowers'
        ? Math.sin(time * 2.1 + seed) * 0.025
        : 0
    if (scenic === 'sukkah') {
      drawSpriteGlow(ctx, 2, 2, half * 0.65, 'amber', 0.38)
    }
    drawSprite(ctx, img, 0, size * 0.03, {
      h: size * 0.84,
      rot: gentleSway,
      shadowAlpha: 0.2,
      shadowOffsetY: size * 0.34,
    })
  }
}

/* ----------------------------------------------------- Individual Tile */

export interface TileDrawParams {
  tile: GridTile
  layout: BoardLayout
  regel: RegelId
  images: RegalimImages
  angleRad: number
  scale: number
  wobble: number
  connected: boolean
  hovered: boolean
  focused: boolean
  time: number
}

export function drawPuzzleTile(ctx: CanvasRenderingContext2D, p: TileDrawParams): void {
  const { tile, layout, regel, images, angleRad, scale, wobble, connected, hovered, focused, time } = p
  const pal = PALETTES[regel]
  const s = layout.tileSize
  const half = s * 0.5
  const center = tileCenter(layout, tile.row, tile.col)
  const inset = 3.5
  const tileR = 14
  const seed = tile.row * 31 + tile.col * 17 + 7

  ctx.save()
  ctx.translate(center.x, center.y)

  if (tile.kind === 'scenic') {
    ctx.rotate(wobble)
    ctx.scale(scale, scale)

    const bgGrad = ctx.createLinearGradient(0, -half, 0, half)
    bgGrad.addColorStop(0, tile.scenic === 'pond' ? '#8ac29a' : pal.tileWashTop)
    bgGrad.addColorStop(1, tile.scenic === 'pond' ? '#669e7c' : pal.tileWashBottom)
    ctx.fillStyle = bgGrad
    roundRectPath(ctx, -half + inset, -half + inset, s - inset * 2, s - inset * 2, tileR)
    ctx.fill()

    ctx.strokeStyle = 'rgba(255, 250, 232, 0.34)'
    ctx.lineWidth = 1.6
    ctx.stroke()

    drawScenicTileArt(ctx, tile.scenic ?? 'wildflowers', images, s, time, seed)
    ctx.restore()
    return
  }

  // Rotatable cobblestone road tile
  ctx.scale(scale, scale)

  // Soft warm hover/focus halo
  if (hovered || focused) {
    ctx.fillStyle = 'rgba(255, 246, 198, 0.42)'
    roundRectPath(ctx, -half + 0.5, -half + 0.5, s - 1, s - 1, tileR + 2)
    ctx.fill()
  }

  // Watercolor meadow tile backing
  const tileGrad = ctx.createLinearGradient(0, -half, 0, half)
  tileGrad.addColorStop(0, connected ? pal.tileLitTop : pal.tileWashTop)
  tileGrad.addColorStop(1, connected ? pal.tileLitBottom : pal.tileWashBottom)
  ctx.fillStyle = tileGrad
  roundRectPath(ctx, -half + inset, -half + inset, s - inset * 2, s - inset * 2, tileR)
  ctx.fill()

  // Clipped painterly interior
  ctx.save()
  roundRectPath(ctx, -half + inset, -half + inset, s - inset * 2, s - inset * 2, tileR)
  ctx.clip()

  // Animated stream flowing underneath bridge tiles (world-vertical!)
  if (tile.bridge) {
    const bw = s * 0.38
    const wg = ctx.createLinearGradient(-bw * 0.5, 0, bw * 0.5, 0)
    wg.addColorStop(0, '#4697c0')
    wg.addColorStop(0.5, '#82d0eb')
    wg.addColorStop(1, '#4697c0')
    ctx.fillStyle = wg
    ctx.fillRect(-bw * 0.5, -half, bw, s)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)'
    ctx.lineWidth = 2
    ctx.lineCap = 'round'
    for (let k = 0; k < 2; k++) {
      const ry = ((time * 32 + seed * 13 + k * (s * 0.5)) % s) - half
      ctx.beginPath()
      ctx.moveTo(-8, ry)
      ctx.quadraticCurveTo(0, ry - 3, 8, ry)
      ctx.stroke()
    }
  }

  // Cached hand-inked cobblestone artwork rotated smoothly by the tile's spring!
  ctx.rotate(angleRad)
  const cachedRoad = getRoadOverlayCache(regel, tile.kind, connected, Boolean(tile.bridge), s)
  ctx.drawImage(cachedRoad.canvas, -half, -half, s, s)
  ctx.restore()

  // Tile card border & subtle top sunlight bevel
  ctx.strokeStyle = hovered || focused
    ? '#fff9d8'
    : connected
      ? 'rgba(255, 236, 152, 0.78)'
      : pal.tileInk
  ctx.lineWidth = hovered || focused ? 3.2 : 1.9
  roundRectPath(ctx, -half + inset, -half + inset, s - inset * 2, s - inset * 2, tileR)
  ctx.stroke()

  if (connected) {
    const shimmer = 0.14 + 0.08 * Math.sin(time * 3.4 + seed)
    drawSpriteGlow(ctx, 0, 0, half * 0.84, 'gold', shimmer)
  }

  // Crisp clockwise rotation hint badge ONLY on hovered/focused tile
  if (hovered || focused) {
    ctx.save()
    const bx = half - 22
    const by = -half + 22
    ctx.fillStyle = 'rgba(56, 36, 20, 0.52)'
    ctx.beginPath()
    ctx.arc(bx, by, 14, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#fff9df'
    ctx.lineWidth = 2.4
    ctx.lineCap = 'round'
    const r = 8
    ctx.beginPath()
    ctx.arc(bx, by, r, -Math.PI * 0.75, Math.PI * 0.45)
    ctx.stroke()
    const ax = bx + Math.cos(Math.PI * 0.45) * r
    const ay = by + Math.sin(Math.PI * 0.45) * r
    ctx.beginPath()
    ctx.moveTo(ax - 4, ay - 2.5)
    ctx.lineTo(ax + 1, ay + 1)
    ctx.lineTo(ax + 3.5, ay - 4)
    ctx.stroke()
    ctx.restore()
  }

  ctx.restore()
}

/* ------------------------------------------- Animated Illustrated Pilgrims */

export function drawPilgrimGroup(
  ctx: CanvasRenderingContext2D,
  regel: RegelId,
  images: RegalimImages,
  x: number,
  y: number,
  time: number,
  walking: boolean,
  alpha = 1,
  targetH = 104,
  facingLeft = false,
): void {
  if (alpha <= 0.01) return
  const key =
    regel === 'pesach'
      ? 'pilgrim-pesach'
      : regel === 'shavuot'
        ? 'pilgrim-shavuot'
        : 'pilgrim-sukkot'
  const img = images[key]

  const bob = walking ? Math.abs(Math.sin(time * 9.8)) * -8 : Math.sin(time * 2.8) * -2.2
  const tilt = walking ? Math.sin(time * 9.8) * 0.055 : Math.sin(time * 2.1) * 0.015

  ctx.save()
  ctx.globalAlpha = alpha

  if (regel === 'sukkot') {
    // Warm glowing lantern aura carried by the Sukkot child!
    drawSpriteGlow(ctx, x + (facingLeft ? -28 : 28), y - targetH * 0.22 + bob, 44, 'amber', 0.48)
  }

  if (img && img.complete && img.naturalWidth > 0) {
    drawSprite(ctx, img, x, y + bob, {
      h: targetH,
      anchorX: 0.5,
      anchorY: 0.86,
      rot: tilt,
      scaleX: facingLeft ? -1 : 1,
      shadowAlpha: 0.28,
      shadowOffsetY: targetH * 0.12 - bob * 0.65,
    })
  } else {
    softShadow(ctx, x, y + 6, 22, 7, 0.28)
    ctx.fillStyle = '#f5d27a'
    ctx.beginPath()
    ctx.arc(x, y - 24 + bob, 16, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.restore()
}

/* ------------------------------------------- Road Sunlit Shimmer Motes */

export function drawConnectedFlowCue(
  ctx: CanvasRenderingContext2D,
  layout: BoardLayout,
  connectedKeys: ReadonlySet<string>,
  depthMap: ReadonlyMap<string, number>,
  time: number,
): void {
  ctx.save()
  for (const key of connectedKeys) {
    const [rStr, cStr] = key.split(',')
    const r = Number(rStr)
    const c = Number(cStr)
    const d = depthMap.get(key) ?? 1
    const center = tileCenter(layout, r, c)
    const wave = 0.5 + 0.5 * Math.sin(time * 4.4 - d * 0.85)
    if (wave < 0.4) continue
    ctx.fillStyle = `rgba(255, 252, 228, ${(wave - 0.4) * 0.85})`
    ctx.beginPath()
    ctx.arc(center.x, center.y, 2.8 + wave * 2.8, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}
