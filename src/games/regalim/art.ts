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
import scenicVineyardUrl from '../../assets/art/regalim/scenic-vineyard.webp'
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
  vineyard: scenicVineyardUrl,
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
 * Balanced, breathable central puzzle map: still the main hero of the screen
 * (~760-790px wide, ~475-540px tall) while leaving generous ~240-260px side
 * margins for the village cottage(s), pilgrims, and Beit HaMikdash plus open sky.
 */
export function computeBoardLayout(cols: number, rows: number): BoardLayout {
  const maxW = 790
  const maxH = 540
  const tileSize = Math.min(Math.floor(maxW / cols), Math.floor(maxH / rows), 162)
  const width = cols * tileSize
  const height = rows * tileSize
  const x = Math.round(638 - width * 0.5)
  const y = Math.round(398 - height * 0.5)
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
  const vStart = { x: vEdge.x - 104, y: vEdge.y }
  const jEdge = tileEdgePoint(layout, variant.jerusalem.row, variant.jerusalem.col, DIR_E)
  const jEnd = { x: jEdge.x + 124, y: jEdge.y }

  const leadW = 0.85
  const exitW = 0.95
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
  mapWash: string
  tileWash: string
  tileWashLit: string
  tileInk: string
  stoneTones: readonly [string, string, string]
  stoneMortar: string
  stoneLitTones: readonly [string, string, string]
  stoneLitMortar: string
  vergeTint: string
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
    mapWash: 'rgba(255, 250, 234, 0.22)',
    tileWash: 'rgba(252, 248, 232, 0.34)',
    tileWashLit: 'rgba(255, 247, 214, 0.5)',
    tileInk: 'rgba(92, 68, 42, 0.34)',
    stoneTones: ['#e4dac8', '#d7cbb5', '#cbc0aa'],
    stoneMortar: '#a99a82',
    stoneLitTones: ['#fbf0cc', '#f3dca0', '#e8c87d'],
    stoneLitMortar: '#c49642',
    vergeTint: 'rgba(104, 134, 72, 0.32)',
    tuftColor: '#5c8444',
    flowerColor: '#df5544',
    bannerPrimary: '#2f8e68',
    bannerSecondary: '#f2bf49',
  },
  shavuot: {
    fallbackTop: '#6ab2dc',
    fallbackBottom: '#c29e4c',
    sunBeamRgb: '255, 226, 152',
    mapWash: 'rgba(255, 247, 224, 0.22)',
    tileWash: 'rgba(255, 247, 224, 0.34)',
    tileWashLit: 'rgba(255, 243, 204, 0.52)',
    tileInk: 'rgba(104, 74, 38, 0.36)',
    stoneTones: ['#e5d9c2', '#d7c8ac', '#c8b89b'],
    stoneMortar: '#a59172',
    stoneLitTones: ['#fcf0c8', '#f5da94', '#eac470'],
    stoneLitMortar: '#c08b32',
    vergeTint: 'rgba(166, 134, 62, 0.28)',
    tuftColor: '#9b7b35',
    flowerColor: '#5878cc',
    bannerPrimary: '#7c3aed',
    bannerSecondary: '#f5b832',
  },
  sukkot: {
    fallbackTop: '#cb8869',
    fallbackBottom: '#7c6b42',
    sunBeamRgb: '255, 206, 138',
    mapWash: 'rgba(252, 240, 218, 0.2)',
    tileWash: 'rgba(250, 240, 220, 0.32)',
    tileWashLit: 'rgba(255, 242, 206, 0.5)',
    tileInk: 'rgba(86, 58, 34, 0.38)',
    stoneTones: ['#dfd4c4', '#d1c3b0', '#c4b49f'],
    stoneMortar: '#9a8974',
    stoneLitTones: ['#faeac2', '#f2d38a', '#e6bc68'],
    stoneLitMortar: '#b97e2a',
    vergeTint: 'rgba(122, 108, 66, 0.28)',
    tuftColor: '#6d7c48',
    flowerColor: '#d46828',
    bannerPrimary: '#d97706',
    bannerSecondary: '#16a34a',
  },
}

/* ------------------------------------------- Offscreen Painterly Road Cache */

const roadTileCache = new Map<string, OffscreenCache>()

/**
 * Draws an organic hand-sketched limestone flagstone with slight natural
 * irregularity, watercolor pigment wash, and delicate sepia-ink outline —
 * matching the exact stone paths in jerusalem-gate.webp & village-house.webp.
 */
function drawOrganicFlagstone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  ang: number,
  len: number,
  wid: number,
  fill: string,
  inkColor: string,
  rng: () => number,
): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(ang + (rng() - 0.5) * 0.08)

  const hw = len * 0.5
  const hh = wid * 0.5
  const j = () => (rng() - 0.5) * Math.min(len, wid) * 0.14

  const p0x = -hw + j(), p0y = -hh + j()
  const p1x = hw + j(), p1y = -hh + j()
  const p2x = hw + j(), p2y = hh + j()
  const p3x = -hw + j(), p3y = hh + j()

  ctx.beginPath()
  ctx.moveTo(lerp(p3x, p0x, 0.72), lerp(p3y, p0y, 0.72))
  ctx.quadraticCurveTo(p0x, p0y, lerp(p0x, p1x, 0.28), lerp(p0y, p1y, 0.28))
  ctx.lineTo(lerp(p0x, p1x, 0.72), lerp(p0y, p1y, 0.72))
  ctx.quadraticCurveTo(p1x, p1y, lerp(p1x, p2x, 0.28), lerp(p1y, p2y, 0.28))
  ctx.lineTo(lerp(p1x, p2x, 0.72), lerp(p1y, p2y, 0.72))
  ctx.quadraticCurveTo(p2x, p2y, lerp(p2x, p3x, 0.28), lerp(p2y, p3y, 0.28))
  ctx.lineTo(lerp(p2x, p3x, 0.72), lerp(p2y, p3y, 0.72))
  ctx.quadraticCurveTo(p3x, p3y, lerp(p3x, p0x, 0.28), lerp(p3y, p0y, 0.28))
  ctx.closePath()

  ctx.fillStyle = fill
  ctx.fill()

  // Warm sunlit watercolor highlight along upper-left edge of stone
  ctx.fillStyle = 'rgba(255, 252, 240, 0.34)'
  ctx.beginPath()
  ctx.ellipse(-hw * 0.14, -hh * 0.28, hw * 0.56, hh * 0.32, -0.1, 0, Math.PI * 2)
  ctx.fill()

  // Subtle watercolor pigment grain speck
  ctx.fillStyle = 'rgba(110, 82, 52, 0.14)'
  ctx.beginPath()
  ctx.arc((rng() - 0.5) * hw, (rng() - 0.5) * hh, 1.1 + rng() * 1.1, 0, Math.PI * 2)
  ctx.fill()

  // Delicate brown pen-and-ink outline
  ctx.strokeStyle = inkColor
  ctx.lineWidth = 1.35
  ctx.lineJoin = 'round'
  ctx.stroke()

  ctx.restore()
}

function paintHandInkedCobbles(
  ctx: CanvasRenderingContext2D,
  kind: TileKind,
  s: number,
  pal: SeasonPalette,
  connected: boolean,
  bridge: boolean,
): void {
  const half = s * 0.5
  const roadW = s * 0.35
  const vergeW = roadW + 13
  const tones = connected ? pal.stoneLitTones : pal.stoneTones
  const mortar = connected ? pal.stoneLitMortar : pal.stoneMortar
  const ink = connected ? 'rgba(124, 78, 22, 0.56)' : 'rgba(84, 62, 42, 0.52)'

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

  // 1. Soft painterly earthy verge wash so the stone path settles naturally into the hills
  ctx.strokeStyle = pal.vergeTint
  ctx.lineWidth = vergeW + 8
  traceCenterline()
  ctx.stroke()

  // 2. Warm sandy mortar bed beneath the flagstones
  ctx.strokeStyle = mortar
  ctx.lineWidth = roadW + 7
  traceCenterline()
  ctx.stroke()

  ctx.strokeStyle = tones[1]
  ctx.lineWidth = roadW + 1
  traceCenterline()
  ctx.stroke()

  // 3. Hand-laid irregular Jerusalem flagstones!
  const rng = mulberry32(
    (kind === 'straight' ? 17 : kind === 'elbow' ? 31 : kind === 'tee' ? 47 : 61) +
      (connected ? 100 : 0),
  )

  const paintStraightStones = (x1: number, y1: number, x2: number, y2: number) => {
    const dx = x2 - x1
    const dy = y2 - y1
    const dist = Math.hypot(dx, dy)
    const ang = Math.atan2(dy, dx)
    const steps = Math.max(3, Math.round(dist / (s * 0.19)))
    const stepLen = dist / steps
    const laneOff = roadW * 0.23
    const nx = -dy / dist
    const ny = dx / dist

    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps
      const cx = lerp(x1, x2, t)
      const cy = lerp(y1, y2, t)
      const stagger = i % 2 === 0 ? 0.12 : -0.12
      const wStone = roadW * 0.43

      drawOrganicFlagstone(
        ctx,
        cx + nx * laneOff + Math.cos(ang) * stepLen * stagger,
        cy + ny * laneOff + Math.sin(ang) * stepLen * stagger,
        ang,
        stepLen * (0.86 + rng() * 0.12),
        wStone,
        tones[Math.floor(rng() * tones.length)],
        ink,
        rng,
      )
      drawOrganicFlagstone(
        ctx,
        cx - nx * laneOff - Math.cos(ang) * stepLen * stagger,
        cy - ny * laneOff - Math.sin(ang) * stepLen * stagger,
        ang,
        stepLen * (0.86 + rng() * 0.12),
        wStone,
        tones[Math.floor(rng() * tones.length)],
        ink,
        rng,
      )
    }
  }

  if (kind === 'straight') {
    paintStraightStones(-half + 3, 0, half - 3, 0)
  } else if (kind === 'elbow') {
    const count = 5
    const rOuter = half + roadW * 0.22
    const rInner = half - roadW * 0.22
    for (let i = 0; i < count; i++) {
      const a = Math.PI * 0.5 + ((i + 0.5) / count) * (Math.PI * 0.5)
      const tang = a + Math.PI * 0.5
      drawOrganicFlagstone(
        ctx,
        half + Math.cos(a) * rOuter,
        -half + Math.sin(a) * rOuter,
        tang,
        ((Math.PI * 0.5 * rOuter) / count) * 0.88,
        roadW * 0.42,
        tones[Math.floor(rng() * tones.length)],
        ink,
        rng,
      )
      drawOrganicFlagstone(
        ctx,
        half + Math.cos(a) * rInner,
        -half + Math.sin(a) * rInner,
        tang,
        ((Math.PI * 0.5 * rInner) / count) * 0.86,
        roadW * 0.4,
        tones[Math.floor(rng() * tones.length)],
        ink,
        rng,
      )
    }
  } else if (kind === 'tee') {
    paintStraightStones(-half + 3, 0, half - 3, 0)
    paintStraightStones(0, -roadW * 0.16, 0, -half + 3)
  } else if (kind === 'cross') {
    paintStraightStones(-half + 3, 0, half - 3, 0)
    paintStraightStones(0, -half + 3, 0, half - 3)
  }

  // 4. Delicate hand-inked outer curb strokes
  ctx.strokeStyle = ink
  ctx.lineWidth = 1.6
  if (kind === 'straight') {
    ctx.beginPath()
    ctx.moveTo(-half - 2, -roadW * 0.5 - 3.5)
    ctx.lineTo(half + 2, -roadW * 0.5 - 3.5)
    ctx.moveTo(-half - 2, roadW * 0.5 + 3.5)
    ctx.lineTo(half + 2, roadW * 0.5 + 3.5)
    ctx.stroke()
  } else if (kind === 'elbow') {
    ctx.beginPath()
    ctx.arc(half, -half, half + roadW * 0.5 + 3.5, Math.PI * 0.5, Math.PI)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(half, -half, half - roadW * 0.5 - 3.5, Math.PI * 0.5, Math.PI)
    ctx.stroke()
  }

  // 5. Soft sunlit golden wash down the center of connected roads
  if (connected) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = 'rgba(255, 240, 175, 0.28)'
    ctx.lineWidth = roadW * 0.62
    traceCenterline()
    ctx.stroke()
    ctx.restore()
  }

  // 6. Hand-inked Herodian stone bridge parapets on bridge tiles
  if (bridge && kind === 'straight') {
    const railY = roadW * 0.5 + 6
    const drawParapet = (y: number) => {
      const rw = s * 0.78
      const rh = 11
      const rx = -rw * 0.5
      ctx.fillStyle = 'rgba(62, 42, 22, 0.24)'
      roundRectPath(ctx, rx + 2, y - rh * 0.5 + 3, rw, rh, 3.5)
      ctx.fill()

      const blocks = 5
      const bw = rw / blocks
      for (let b = 0; b < blocks; b++) {
        drawOrganicFlagstone(
          ctx,
          rx + (b + 0.5) * bw,
          y,
          0,
          bw * 0.96,
          rh,
          connected ? '#faecc2' : '#ebe2d0',
          INK_SOFT,
          rng,
        )
      }
      for (const px of [rx - 1, rx + rw - 11]) {
        ctx.fillStyle = connected ? '#fff3cf' : '#f2ead9'
        roundRectPath(ctx, px, y - rh * 0.68, 12, rh * 1.36, 3)
        ctx.fill()
        ctx.strokeStyle = INK_SOFT
        ctx.lineWidth = 1.6
        ctx.stroke()
      }
    }
    drawParapet(-railY)
    drawParapet(railY)
  }

  // 7. Delicate hand-sketched watercolor grass & blossom tufts beside the stones
  if (!bridge) {
    const drawTuft = (tx: number, ty: number, withFlower: boolean) => {
      ctx.save()
      ctx.translate(tx, ty)
      ctx.strokeStyle = pal.tuftColor
      ctx.lineWidth = 1.7
      ctx.lineCap = 'round'
      for (const [dx, dy] of [[-5, -7], [0, -10], [5, -6]]) {
        ctx.beginPath()
        ctx.moveTo(0, 2)
        ctx.quadraticCurveTo(dx * 0.4, dy * 0.5, dx, dy)
        ctx.stroke()
      }
      if (withFlower) {
        ctx.fillStyle = pal.flowerColor
        ctx.beginPath()
        ctx.arc(3.5, -8.5, 3, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#fff9df'
        ctx.beginPath()
        ctx.arc(-3.5, -6.5, 2.3, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }

    if (kind === 'straight') {
      drawTuft(-half * 0.48, -half * 0.58, true)
      drawTuft(half * 0.46, half * 0.62, false)
    } else if (kind === 'elbow') {
      drawTuft(-half * 0.46, half * 0.48, true)
      drawTuft(-half * 0.62, -half * 0.3, false)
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
  const key = `v2:${regel}:${kind}:${connected ? 1 : 0}:${bridge ? 1 : 0}:${tileSize}`
  const existing = roadTileCache.get(key)
  if (existing) return existing

  const pal = PALETTES[regel]
  const pixelScale = tileSize >= 150 ? 1.5 : 2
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

/** Draws a short matching hand-inked stone stub connecting village/Jerusalem to the board. */
function drawFlagstoneStub(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  pal: SeasonPalette,
  lit: boolean,
  seed: number,
): void {
  const tones = lit ? pal.stoneLitTones : pal.stoneTones
  const mortar = lit ? pal.stoneLitMortar : pal.stoneMortar
  const ink = lit ? 'rgba(124, 78, 22, 0.56)' : 'rgba(84, 62, 42, 0.52)'
  const rng = mulberry32(seed)

  ctx.save()
  ctx.fillStyle = pal.vergeTint
  roundRectPath(ctx, x - 4, y - h * 0.5 - 6, w + 8, h + 12, 10)
  ctx.fill()

  ctx.fillStyle = mortar
  roundRectPath(ctx, x, y - h * 0.5 - 3, w, h + 6, 7)
  ctx.fill()
  ctx.strokeStyle = ink
  ctx.lineWidth = 1.6
  ctx.stroke()

  const cols = Math.max(2, Math.round(w / 24))
  const cw = w / cols
  for (let i = 0; i < cols; i++) {
    const cx = x + (i + 0.5) * cw
    drawOrganicFlagstone(ctx, cx, y - h * 0.22, 0, cw * 0.88, h * 0.43, tones[i % tones.length], ink, rng)
    drawOrganicFlagstone(ctx, cx, y + h * 0.22, 0, cw * 0.88, h * 0.43, tones[(i + 1) % tones.length], ink, rng)
  }
  ctx.restore()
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

  drawSunbeams(ctx, 1140, -30, time, 0.08 * (1 - twilight * 0.7), pal.sunBeamRgb)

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

  drawPaperOverlay(ctx, bounds, 0.024)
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
  const roadW = layout.tileSize * 0.35
  const stubLen = compact ? 92 : 108

  ctx.save()

  // Matching hand-inked flagstone entry stub
  drawFlagstoneStub(ctx, edge.x - stubLen, edge.y, stubLen + 4, roadW, pal, connectedStart, 71 + villageRow * 13)

  if (connectedStart) {
    drawSpriteGlow(ctx, edge.x - 10, edge.y, 44, 'gold', 0.38)
  } else {
    const pulse = 0.55 + 0.45 * Math.sin(time * 4.2)
    const gx = edge.x - 24 + Math.sin(time * 3.8) * 4.5
    ctx.strokeStyle = `rgba(255, 246, 198, ${0.95 * pulse})`
    ctx.lineWidth = 4.2
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(gx - 8, edge.y - 9)
    ctx.lineTo(gx + 3, edge.y)
    ctx.lineTo(gx - 8, edge.y + 9)
    ctx.stroke()
  }

  // Spaciously positioned watercolor village cottage nestled on the left hillside
  const houseH = compact ? 124 : 158
  const houseX = Math.max(houseH * 0.54, edge.x - (compact ? 148 : 154))
  const houseY = edge.y + (compact ? 12 : 16)

  if (images.village && images.village.complete && images.village.naturalWidth > 0) {
    drawSprite(ctx, images.village, houseX, houseY, {
      h: houseH,
      anchorX: 0.5,
      anchorY: 0.72,
      shadowAlpha: 0.22,
      shadowOffsetY: houseH * 0.18,
    })
  }

  ctx.restore()
}

/* ------------------------------------------- Right Anchor: Beit HaMikdash */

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
  const roadW = layout.tileSize * 0.35
  const allLit = litCount >= totalVillages

  ctx.save()

  // Hand-inked flagstone pathway leading straight into the Jerusalem gate steps
  drawFlagstoneStub(ctx, edge.x - 4, edge.y, 108, roadW, pal, allLit, 137 + jerusalemRow * 17)

  const spriteH = 262
  const gateCenterX = Math.min(1280 - spriteH * 0.48, edge.x + 134)
  const gateCenterY = clamp(edge.y - 26, 210, 510)

  // Warm radiant glow behind the Beit HaMikdash
  drawSpriteGlow(
    ctx,
    gateCenterX,
    gateCenterY - spriteH * 0.16,
    allLit ? 185 : 135,
    'gold',
    allLit ? 0.52 : 0.24,
  )

  if (images.jerusalem && images.jerusalem.complete && images.jerusalem.naturalWidth > 0) {
    drawSprite(ctx, images.jerusalem, gateCenterX, gateCenterY, {
      h: spriteH,
      anchorX: 0.48,
      anchorY: 0.58,
      shadowAlpha: 0.24,
      shadowOffsetY: spriteH * 0.37,
    })
  }

  // Radiant light pouring out of the open archway when solved
  if (gateOpen > 0.05) {
    drawSpriteGlow(
      ctx,
      gateCenterX + spriteH * 0.04,
      gateCenterY + spriteH * 0.14,
      88 * gateOpen,
      'gold',
      0.54 * gateOpen,
    )
  }

  // Glowing lantern halos right over the two wrought-iron lanterns flanking the gate
  const lanternLeftLit = litCount >= 1
  const lanternRightLit = litCount >= totalVillages
  if (lanternLeftLit) {
    drawSpriteGlow(ctx, gateCenterX - spriteH * 0.07, gateCenterY + spriteH * 0.04, 30, 'amber', 0.7)
  }
  if (lanternRightLit) {
    drawSpriteGlow(ctx, gateCenterX + spriteH * 0.21, gateCenterY + spriteH * 0.05, 30, 'amber', 0.7)
  }

  if (celebrating) {
    const bx = gateCenterX - spriteH * 0.22
    const by = gateCenterY - spriteH * 0.18
    for (let i = 0; i < 2; i++) {
      const px = bx + i * (spriteH * 0.46)
      const wave = Math.sin(time * 5 + i * 1.6) * 5
      ctx.strokeStyle = '#6b4725'
      ctx.lineWidth = 2.2
      ctx.beginPath()
      ctx.moveTo(px, by)
      ctx.lineTo(px, by - 32)
      ctx.stroke()
      ctx.fillStyle = i === 0 ? pal.bannerPrimary : pal.bannerSecondary
      ctx.beginPath()
      ctx.moveTo(px, by - 30)
      ctx.quadraticCurveTo(px + 13, by - 26 + wave * 0.5, px + 26, by - 23 + wave)
      ctx.lineTo(px + 20, by - 17 + wave * 0.7)
      ctx.lineTo(px + 26, by - 12 + wave)
      ctx.quadraticCurveTo(px + 12, by - 15 + wave * 0.4, px, by - 17)
      ctx.closePath()
      ctx.fill()
    }
  }

  if (celebrating && regel === 'sukkot') {
    drawFestoonLights(
      ctx,
      [
        {
          x1: gateCenterX - spriteH * 0.36,
          y1: gateCenterY - spriteH * 0.16,
          x2: gateCenterX + spriteH * 0.38,
          y2: gateCenterY - spriteH * 0.1,
          sag: 22,
          bulbs: 6,
        },
      ],
      time,
      1,
    )
  }

  ctx.restore()
}

/* ------------------------------------------- Light Map Frame & River */

/** Computes gentle organic river centerline x-offset at normalized vertical t in [0, 1]. */
function riverCurveX(baseX: number, t: number, amp: number): number {
  return baseX + Math.sin(t * Math.PI * 2.2 + 0.4) * amp
}

/**
 * Draws a light, breathable parchment-map outline (no heavy dark box!) and ONE
 * seamless, gently curving hand-painted watercolor river across the stream column.
 */
export function drawBoardFrame(
  ctx: CanvasRenderingContext2D,
  layout: BoardLayout,
  regel: RegelId,
  variant: LevelVariant,
  time: number,
): void {
  const pal = PALETTES[regel]
  const pad = 10

  ctx.save()

  // Soft, airy parchment-watercolor veil uniting the grid with the painted hillside
  ctx.fillStyle = pal.mapWash
  roundRectPath(
    ctx,
    layout.x - pad,
    layout.y - pad,
    layout.width + pad * 2,
    layout.height + pad * 2,
    20,
  )
  ctx.fill()

  // Delicate double sepia-ink & cream storybook map hairline (zero bulky frame)
  ctx.strokeStyle = 'rgba(255, 251, 238, 0.72)'
  ctx.lineWidth = 3.2
  roundRectPath(
    ctx,
    layout.x - pad + 1.5,
    layout.y - pad + 1.5,
    layout.width + pad * 2 - 3,
    layout.height + pad * 2 - 3,
    18,
  )
  ctx.stroke()

  ctx.strokeStyle = 'rgba(98, 70, 42, 0.44)'
  ctx.lineWidth = 1.6
  roundRectPath(
    ctx,
    layout.x - pad,
    layout.y - pad,
    layout.width + pad * 2,
    layout.height + pad * 2,
    20,
  )
  ctx.stroke()

  // ONE continuous, gently curving hand-painted watercolor river through the stream column
  if (variant.streamCells && variant.streamCells.length > 0) {
    const col = variant.streamCells[0][1]
    const baseX = layout.x + (col + 0.5) * layout.tileSize
    const streamW = layout.tileSize * 0.44
    const amp = layout.tileSize * 0.06

    ctx.save()
    roundRectPath(ctx, layout.x - 2, layout.y - 2, layout.width + 4, layout.height + 4, 14)
    ctx.clip()

    const traceRiver = (extraWidth: number) => {
      const steps = 28
      ctx.beginPath()
      for (let i = 0; i <= steps; i++) {
        const t = i / steps
        const py = layout.y - 8 + t * (layout.height + 16)
        const px = riverCurveX(baseX, t, amp) - (streamW * 0.5 + extraWidth)
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      for (let i = steps; i >= 0; i--) {
        const t = i / steps
        const py = layout.y - 8 + t * (layout.height + 16)
        const px = riverCurveX(baseX, t, amp) + (streamW * 0.5 + extraWidth)
        ctx.lineTo(px, py)
      }
      ctx.closePath()
    }

    // Soft mossy sandy riverbank wash
    ctx.fillStyle = 'rgba(138, 134, 92, 0.36)'
    traceRiver(10)
    ctx.fill()

    ctx.fillStyle = 'rgba(186, 174, 134, 0.5)'
    traceRiver(4)
    ctx.fill()

    // Watercolor river body
    const waterG = ctx.createLinearGradient(baseX - streamW * 0.6, 0, baseX + streamW * 0.6, 0)
    waterG.addColorStop(0, '#4f99bd')
    waterG.addColorStop(0.32, '#7bc8e2')
    waterG.addColorStop(0.68, '#8ed5ec')
    waterG.addColorStop(1, '#4f99bd')
    ctx.fillStyle = waterG
    traceRiver(0)
    ctx.fill()

    // Delicate sepia-ink shoreline strokes
    ctx.strokeStyle = 'rgba(84, 68, 48, 0.45)'
    ctx.lineWidth = 1.5
    traceRiver(0)
    ctx.stroke()

    // Gentle sunlit current shimmer lines gliding down the river
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.56)'
    ctx.lineWidth = 2
    ctx.lineCap = 'round'
    for (let i = 0; i < 11; i++) {
      const flowY = ((i * 54 + time * 30) % (layout.height + 24)) - 12
      const t = clamp(flowY / layout.height, 0, 1)
      const rx = riverCurveX(baseX, t, amp) + Math.sin(time * 2.2 + i * 1.3) * (streamW * 0.16)
      ctx.beginPath()
      ctx.moveTo(rx - 6, layout.y + flowY)
      ctx.quadraticCurveTo(rx, layout.y + flowY - 3, rx + 6, layout.y + flowY)
      ctx.stroke()
    }

    ctx.restore()
  }

  ctx.restore()
}

/* ------------------------------------------- Scenic Landmark Tiles */

function drawRiverbankDetails(
  ctx: CanvasRenderingContext2D,
  size: number,
  time: number,
  seed: number,
): void {
  // Subtle mossy riverbank stones, swaying reeds & floating lily pad right on the river!
  // Zero circular pond outline — the continuous river flows naturally right through!
  const half = size * 0.5
  const rng = mulberry32(seed)

  // Two smooth mossy stones tucked along the riverbanks
  const stones: Array<[number, number, number, number]> = [
    [-half * 0.28, -half * 0.16, size * 0.08, size * 0.055],
    [half * 0.27, half * 0.18, size * 0.075, size * 0.05],
  ]
  for (const [sx, sy, rx, ry] of stones) {
    ctx.fillStyle = '#c8beaa'
    ctx.strokeStyle = INK_SOFT
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.ellipse(sx, sy, rx, ry, (rng() - 0.5) * 0.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
  }

  // Swaying green reeds on the left/right banks
  const sway = Math.sin(time * 2.2 + seed) * 2.8
  ctx.strokeStyle = '#4e7c3e'
  ctx.lineWidth = 2
  ctx.lineCap = 'round'
  for (const [bx, by] of [
    [-half * 0.34, half * 0.28],
    [-half * 0.28, half * 0.3],
    [half * 0.32, -half * 0.12],
    [half * 0.37, -half * 0.08],
  ]) {
    ctx.beginPath()
    ctx.moveTo(bx, by)
    ctx.quadraticCurveTo(bx + sway * 0.4, by - 12, bx + sway, by - 22)
    ctx.stroke()
  }

  // Floating lily pad + tiny pink flower drifting gently in the current
  const drift = Math.sin(time * 1.9 + seed) * 2.5
  ctx.fillStyle = '#559b4e'
  ctx.strokeStyle = '#335d2d'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.arc(drift, 4, size * 0.085, 0.35, Math.PI * 2 - 0.35)
  ctx.lineTo(drift, 4)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  ctx.fillStyle = '#ffd0dc'
  ctx.beginPath()
  ctx.arc(drift + 1, 2, size * 0.032, 0, Math.PI * 2)
  ctx.fill()
}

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
    drawRiverbankDetails(ctx, size, time, seed)
    return
  }

  const img =
    scenic === 'wildflowers'
      ? images.wildflowers
      : scenic === 'wheat'
        ? images.wheat
        : scenic === 'vineyard'
          ? images.vineyard
          : scenic === 'sukkah'
            ? images.sukkah
            : images.olive

  if (img && img.complete && img.naturalWidth > 0) {
    const gentleSway =
      scenic === 'wheat' || scenic === 'wildflowers'
        ? Math.sin(time * 2.1 + seed) * 0.025
        : 0
    if (scenic === 'sukkah') {
      drawSpriteGlow(ctx, size * 0.08, -size * 0.06, half * 0.58, 'amber', 0.42)
    }
    drawSprite(ctx, img, 0, size * 0.02, {
      h: size * 0.88,
      rot: gentleSway,
      shadowAlpha: 0.18,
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
  const tileR = 13
  const seed = tile.row * 31 + tile.col * 17 + 7

  ctx.save()
  ctx.translate(center.x, center.y)

  if (tile.kind === 'scenic') {
    ctx.rotate(wobble)
    ctx.scale(scale, scale)

    // River ('pond') cells stay completely transparent so the continuous river flows cleanly through!
    // Other scenic landmarks sit directly on the open landscape with only a whisper-soft wash.
    if (tile.scenic !== 'pond') {
      ctx.fillStyle = 'rgba(255, 250, 236, 0.12)'
      roundRectPath(ctx, -half + inset, -half + inset, s - inset * 2, s - inset * 2, tileR)
      ctx.fill()
    }

    drawScenicTileArt(ctx, tile.scenic ?? 'wildflowers', images, s, time, seed)
    ctx.restore()
    return
  }

  // Rotatable cobblestone road tile
  ctx.scale(scale, scale)

  // Soft warm hover/focus glow
  if (hovered || focused) {
    ctx.fillStyle = 'rgba(255, 248, 208, 0.45)'
    roundRectPath(ctx, -half + 1, -half + 1, s - 2, s - 2, tileR + 2)
    ctx.fill()
  }

  // Translucent warm-parchment wash (except bridge tiles stay transparent over the flowing river!)
  if (!tile.bridge) {
    ctx.fillStyle = connected ? pal.tileWashLit : pal.tileWash
    roundRectPath(ctx, -half + inset, -half + inset, s - inset * 2, s - inset * 2, tileR)
    ctx.fill()
  } else {
    ctx.fillStyle = connected ? 'rgba(255, 246, 210, 0.22)' : 'rgba(255, 250, 236, 0.1)'
    roundRectPath(ctx, -half + inset, -half + inset, s - inset * 2, s - inset * 2, tileR)
    ctx.fill()
  }

  // Clipped painterly hand-inked cobblestones rotated smoothly by spring
  ctx.save()
  roundRectPath(ctx, -half + inset, -half + inset, s - inset * 2, s - inset * 2, tileR)
  ctx.clip()
  ctx.rotate(angleRad)
  const cachedRoad = getRoadOverlayCache(regel, tile.kind, connected, Boolean(tile.bridge), s)
  ctx.drawImage(cachedRoad.canvas, -half, -half, s, s)
  ctx.restore()

  // Subtle hand-inked tile frame
  ctx.strokeStyle = hovered || focused
    ? '#fff9dc'
    : connected
      ? 'rgba(235, 192, 92, 0.72)'
      : pal.tileInk
  ctx.lineWidth = hovered || focused ? 3 : 1.5
  roundRectPath(ctx, -half + inset, -half + inset, s - inset * 2, s - inset * 2, tileR)
  ctx.stroke()

  if (connected) {
    const shimmer = 0.12 + 0.07 * Math.sin(time * 3.4 + seed)
    drawSpriteGlow(ctx, 0, 0, half * 0.8, 'gold', shimmer)
  }

  // Crisp clockwise rotation cue ONLY on hovered/focused tile
  if (hovered || focused) {
    ctx.save()
    const bx = half - 20
    const by = -half + 20
    ctx.fillStyle = 'rgba(64, 42, 22, 0.56)'
    ctx.beginPath()
    ctx.arc(bx, by, 13, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#fff9df'
    ctx.lineWidth = 2.2
    ctx.lineCap = 'round'
    const r = 7.5
    ctx.beginPath()
    ctx.arc(bx, by, r, -Math.PI * 0.75, Math.PI * 0.45)
    ctx.stroke()
    const ax = bx + Math.cos(Math.PI * 0.45) * r
    const ay = by + Math.sin(Math.PI * 0.45) * r
    ctx.beginPath()
    ctx.moveTo(ax - 3.8, ay - 2.2)
    ctx.lineTo(ax + 1, ay + 1)
    ctx.lineTo(ax + 3.2, ay - 3.8)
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
  targetH = 100,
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

  const bob = walking ? Math.abs(Math.sin(time * 9.8)) * -7.5 : Math.sin(time * 2.8) * -2
  const tilt = walking ? Math.sin(time * 9.8) * 0.05 : Math.sin(time * 2.1) * 0.015

  ctx.save()
  ctx.globalAlpha = alpha

  if (regel === 'sukkot') {
    drawSpriteGlow(ctx, x + (facingLeft ? -26 : 26), y - targetH * 0.22 + bob, 40, 'amber', 0.46)
  }

  if (img && img.complete && img.naturalWidth > 0) {
    drawSprite(ctx, img, x, y + bob, {
      h: targetH,
      anchorX: 0.5,
      anchorY: 0.86,
      rot: tilt,
      scaleX: facingLeft ? -1 : 1,
      shadowAlpha: 0.26,
      shadowOffsetY: targetH * 0.12 - bob * 0.65,
    })
  } else {
    softShadow(ctx, x, y + 6, 20, 7, 0.26)
    ctx.fillStyle = '#f5d27a'
    ctx.beginPath()
    ctx.arc(x, y - 22 + bob, 15, 0, Math.PI * 2)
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
    if (wave < 0.42) continue
    ctx.fillStyle = `rgba(255, 252, 228, ${(wave - 0.42) * 0.82})`
    ctx.beginPath()
    ctx.arc(center.x, center.y, 2.5 + wave * 2.5, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}
