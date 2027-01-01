import {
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
import texCobbleUrl from '../../assets/art/regalim/tex-cobble.webp'
import roadBridgeUrl from '../../assets/art/regalim/road-bridge.webp'
import riverStripUrl from '../../assets/art/regalim/river-strip.webp'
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
  cobble: texCobbleUrl,
  bridge: roadBridgeUrl,
  river: riverStripUrl,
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
 * Balanced, breathable central puzzle map: main hero of the screen
 * (~756-790px wide, ~474-540px tall) with generous ~243-264px side shoulders
 * for the village cottage(s), pilgrims, and Beit HaMikdash plus open sky above.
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
  const compact = variant.villages.length > 1
  const vStart = { x: vEdge.x - (compact ? 68 : 74), y: vEdge.y + 12 }
  const jEdge = tileEdgePoint(layout, variant.jerusalem.row, variant.jerusalem.col, DIR_E)
  const jEnd = { x: jEdge.x + 124, y: jEdge.y }

  const leadW = 0.72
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
      alpha: 1,
    }
  }

  if (u >= leadW + path.length) {
    const k = (u - (leadW + path.length)) / exitW
    return {
      x: lerp(jEdge.x, jEnd.x, k),
      y: lerp(jEdge.y, jEnd.y, k),
      dx: 1,
      dy: 0,
      alpha: clamp(1 - Math.max(0, k - 0.62) / 0.38, 0, 1),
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
  vergeTint: string
  bannerPrimary: string
  bannerSecondary: string
}

const PALETTES: Record<RegelId, SeasonPalette> = {
  pesach: {
    fallbackTop: '#8cc7e8',
    fallbackBottom: '#6a9d56',
    sunBeamRgb: '255, 245, 200',
    mapWash: 'rgba(255, 250, 234, 0.2)',
    tileWash: 'rgba(252, 248, 232, 0.28)',
    tileWashLit: 'rgba(255, 247, 214, 0.44)',
    tileInk: 'rgba(92, 68, 42, 0.3)',
    vergeTint: 'rgba(92, 122, 62, 0.3)',
    bannerPrimary: '#2f8e68',
    bannerSecondary: '#f2bf49',
  },
  shavuot: {
    fallbackTop: '#6ab2dc',
    fallbackBottom: '#c29e4c',
    sunBeamRgb: '255, 226, 152',
    mapWash: 'rgba(255, 247, 224, 0.2)',
    tileWash: 'rgba(255, 247, 224, 0.28)',
    tileWashLit: 'rgba(255, 243, 204, 0.46)',
    tileInk: 'rgba(104, 74, 38, 0.32)',
    vergeTint: 'rgba(156, 122, 54, 0.28)',
    bannerPrimary: '#7c3aed',
    bannerSecondary: '#f5b832',
  },
  sukkot: {
    fallbackTop: '#cb8869',
    fallbackBottom: '#7c6b42',
    sunBeamRgb: '255, 206, 138',
    mapWash: 'rgba(252, 240, 218, 0.18)',
    tileWash: 'rgba(250, 240, 220, 0.26)',
    tileWashLit: 'rgba(255, 242, 206, 0.44)',
    tileInk: 'rgba(86, 58, 34, 0.34)',
    vergeTint: 'rgba(116, 102, 60, 0.28)',
    bannerPrimary: '#d97706',
    bannerSecondary: '#16a34a',
  },
}

/* ------------------------------------ Watercolor Texture Road & Bridge Cache */

const roadTileCache = new Map<string, OffscreenCache>()

function isImgReady(img?: HTMLImageElement): img is HTMLImageElement {
  return Boolean(img && img.complete && img.naturalWidth > 0)
}

function traceRoadCenterline(ctx: CanvasRenderingContext2D, kind: TileKind, half: number): void {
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

/**
 * Builds a high-DPI cached road or stone-bridge tile using our real generated
 * hand-painted watercolor cobblestone texture (`tex-cobble.webp`) and overhead
 * carved stone bridge illustration (`road-bridge.webp`).
 */
function getRoadOverlayCache(
  regel: RegelId,
  kind: TileKind,
  connected: boolean,
  bridge: boolean,
  tileSize: number,
  images: RegalimImages,
): OffscreenCache {
  const cobbleImg = isImgReady(images.cobble) ? images.cobble : null
  const bridgeImg = isImgReady(images.bridge) ? images.bridge : null
  const artTag = bridge ? (bridgeImg ? 'b1' : 'b0') : cobbleImg ? 'c1' : 'c0'
  const key = `v4:${artTag}:${regel}:${kind}:${connected ? 1 : 0}:${bridge ? 1 : 0}:${tileSize}`
  const existing = roadTileCache.get(key)
  if (existing) return existing

  const pal = PALETTES[regel]
  const pixelScale = tileSize >= 150 ? 1.5 : 2

  const cache = createOffscreenCache(
    tileSize,
    tileSize,
    (ctx, w, h) => {
      const half = tileSize * 0.5
      const roadW = tileSize * 0.38
      ctx.translate(w * 0.5, h * 0.5)

      // 1. Real hand-painted overhead limestone bridge sprite!
      if (bridge && kind === 'straight' && bridgeImg) {
        const bw = tileSize + 4
        const bh = tileSize * 0.54

        // Soft cast shadow onto the flowing watercolor river beneath
        ctx.fillStyle = 'rgba(34, 26, 16, 0.3)'
        roundRectPath(ctx, -bw * 0.5, -bh * 0.45 + 6, bw, bh * 0.94, 6)
        ctx.fill()

        // Draw real painted limestone bridge
        ctx.drawImage(bridgeImg, -bw * 0.5, -bh * 0.5, bw, bh)

        // Glaze unconnected (shaded cool stone) vs connected (warm golden sunlit stone)
        ctx.save()
        ctx.globalCompositeOperation = 'source-atop'
        if (connected) {
          ctx.fillStyle = 'rgba(255, 206, 78, 0.28)'
          ctx.fillRect(-half - 4, -half - 4, tileSize + 8, tileSize + 8)
        } else {
          ctx.fillStyle = 'rgba(84, 98, 118, 0.26)'
          ctx.fillRect(-half - 4, -half - 4, tileSize + 8, tileSize + 8)
        }
        ctx.restore()
        return
      }

      // 2. Real hand-painted Jerusalem cobblestone road masked cleanly to exact tile geometry!
      ctx.lineCap = 'butt'
      ctx.lineJoin = 'round'

      // Draw exact road mask shape
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = roadW
      traceRoadCenterline(ctx, kind, half)
      ctx.stroke()

      // Composite real hand-painted cobblestone watercolor texture inside the road mask
      ctx.save()
      ctx.globalCompositeOperation = 'source-in'
      if (cobbleImg) {
        // Scale cobble texture so flagstones feel right-sized across all grid densities
        const texScale = tileSize * 1.15
        ctx.drawImage(cobbleImg, -texScale * 0.5, -texScale * 0.5, texScale, texScale)
      } else {
        ctx.fillStyle = connected ? '#f2d994' : '#d8cebc'
        ctx.fillRect(-half, -half, tileSize, tileSize)
      }

      // Sunlit golden watercolor glaze when connected, shaded cool-stone wash when unconnected
      ctx.globalCompositeOperation = 'source-atop'
      if (connected) {
        ctx.fillStyle = 'rgba(255, 204, 72, 0.34)'
        ctx.fillRect(-half, -half, tileSize, tileSize)
        ctx.globalCompositeOperation = 'lighter'
        ctx.strokeStyle = 'rgba(255, 246, 200, 0.26)'
        ctx.lineWidth = roadW * 0.55
        traceRoadCenterline(ctx, kind, half)
        ctx.stroke()
      } else {
        ctx.fillStyle = 'rgba(86, 100, 120, 0.28)'
        ctx.fillRect(-half, -half, tileSize, tileSize)
      }
      ctx.restore()

      // Paint delicate sepia-ink stone curb & soft watercolor verge underneath the road!
      ctx.save()
      ctx.globalCompositeOperation = 'destination-over'

      // Crisp warm brown-ink curb outline matching Shaashuai pen-and-ink style
      ctx.strokeStyle = connected ? 'rgba(138, 86, 24, 0.72)' : 'rgba(82, 62, 42, 0.65)'
      ctx.lineWidth = roadW + 5.5
      traceRoadCenterline(ctx, kind, half)
      ctx.stroke()

      // Soft warm sand curb bevel
      ctx.strokeStyle = connected ? 'rgba(244, 212, 134, 0.75)' : 'rgba(210, 198, 178, 0.68)'
      ctx.lineWidth = roadW + 9
      traceRoadCenterline(ctx, kind, half)
      ctx.stroke()

      // Grounding watercolor verge wash blending road into the hillside
      ctx.strokeStyle = pal.vergeTint
      ctx.lineWidth = roadW + 17
      traceRoadCenterline(ctx, kind, half)
      ctx.stroke()

      ctx.restore()
    },
    pixelScale,
  )

  roadTileCache.set(key, cache)
  return cache
}

/** Draws a short road stub textured with the exact same hand-painted watercolor cobblestones. */
function drawFlagstoneStub(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  pal: SeasonPalette,
  images: RegalimImages,
  lit: boolean,
): void {
  const cobbleImg = isImgReady(images.cobble) ? images.cobble : null

  ctx.save()
  // Grounding watercolor verge
  ctx.fillStyle = pal.vergeTint
  roundRectPath(ctx, x - 4, y - h * 0.5 - 6, w + 8, h + 12, 10)
  ctx.fill()

  // Sepia ink curb border
  ctx.fillStyle = lit ? 'rgba(138, 86, 24, 0.72)' : 'rgba(82, 62, 42, 0.65)'
  roundRectPath(ctx, x - 1, y - h * 0.5 - 2.8, w + 2, h + 5.6, 6)
  ctx.fill()

  // Clipped real watercolor cobblestone fill
  ctx.save()
  roundRectPath(ctx, x, y - h * 0.5, w, h, 4)
  ctx.clip()
  if (cobbleImg) {
    ctx.drawImage(cobbleImg, x - 12, y - 80, 160, 160)
  } else {
    ctx.fillStyle = lit ? '#f2d994' : '#d8cebc'
    ctx.fillRect(x, y - h * 0.5, w, h)
  }
  ctx.fillStyle = lit ? 'rgba(255, 204, 72, 0.34)' : 'rgba(86, 100, 120, 0.28)'
  ctx.fillRect(x, y - h * 0.5, w, h)
  ctx.restore()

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

  if (isImgReady(bgImg)) {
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
  const roadW = layout.tileSize * 0.38
  const stubLen = compact ? 92 : 108

  ctx.save()

  drawFlagstoneStub(ctx, edge.x - stubLen, edge.y, stubLen + 4, roadW, pal, images, connectedStart)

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

  const houseH = compact ? 124 : 158
  const houseX = Math.max(houseH * 0.54, edge.x - (compact ? 148 : 154))
  const houseY = edge.y + (compact ? 12 : 16)

  if (isImgReady(images.village)) {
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
  const roadW = layout.tileSize * 0.38
  const allLit = litCount >= totalVillages

  ctx.save()

  drawFlagstoneStub(ctx, edge.x - 4, edge.y, 108, roadW, pal, images, allLit)

  const spriteH = 262
  const gateCenterX = Math.min(1280 - spriteH * 0.48, edge.x + 134)
  const gateCenterY = clamp(edge.y - 26, 210, 510)

  drawSpriteGlow(
    ctx,
    gateCenterX,
    gateCenterY - spriteH * 0.16,
    allLit ? 185 : 135,
    'gold',
    allLit ? 0.52 : 0.24,
  )

  if (isImgReady(images.jerusalem)) {
    drawSprite(ctx, images.jerusalem, gateCenterX, gateCenterY, {
      h: spriteH,
      anchorX: 0.48,
      anchorY: 0.58,
      shadowAlpha: 0.24,
      shadowOffsetY: spriteH * 0.37,
    })
  }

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

/* ------------------------------------------- Light Map Frame & Watercolor River */

export function drawBoardFrame(
  ctx: CanvasRenderingContext2D,
  layout: BoardLayout,
  regel: RegelId,
  variant: LevelVariant,
  images: RegalimImages,
  time: number,
): void {
  const pal = PALETTES[regel]
  const pad = 10

  ctx.save()

  // Airy parchment-watercolor wash uniting the puzzle grid with the painted hillside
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

  // Delicate double cream & sepia-ink storybook map hairline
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

  ctx.strokeStyle = 'rgba(98, 70, 42, 0.42)'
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

  // Real hand-painted ink-and-watercolor brook flowing seamlessly through the stream column!
  if (variant.streamCells && variant.streamCells.length > 0) {
    const col = variant.streamCells[0][1]
    const cx = layout.x + (col + 0.5) * layout.tileSize
    const riverW = Math.min(layout.tileSize * 1.06, 174)

    ctx.save()
    roundRectPath(ctx, layout.x - 4, layout.y - 4, layout.width + 8, layout.height + 8, 15)
    ctx.clip()

    if (isImgReady(images.river)) {
      ctx.drawImage(
        images.river,
        cx - riverW * 0.5,
        layout.y - 8,
        riverW,
        layout.height + 16,
      )
    } else {
      ctx.fillStyle = '#74c2de'
      ctx.fillRect(cx - riverW * 0.28, layout.y - 6, riverW * 0.56, layout.height + 12)
    }

    // Animated streaming water layer flowing smoothly downstream inside the painted brook!
    // Matches the gentle S-curve of river-strip.webp so mossy banks stay anchored while water streams.
    const riverCenterXAt = (normY: number): number =>
      cx + Math.sin(normY * Math.PI * 3.1 - 0.55) * (riverW * 0.085)

    const flowSpan = layout.height + 90
    ctx.lineCap = 'round'

    // 1. Sinuous pale-aqua & white watercolor current ribbons gliding downstream
    for (let lane = -1; lane <= 1; lane++) {
      const speed = lane === 0 ? 48 : 37 + lane * 4
      const count = 6
      for (let i = 0; i < count; i++) {
        const rawY = ((i * (flowSpan / count) + time * speed + lane * 34) % flowSpan) - 45
        const segLen = lane === 0 ? 44 : 32
        const n0 = clamp(rawY / layout.height, 0, 1)
        const n1 = clamp((rawY + segLen * 0.5) / layout.height, 0, 1)
        const n2 = clamp((rawY + segLen) / layout.height, 0, 1)
        const edgeFade = Math.sin(clamp(rawY / layout.height, 0, 1) * Math.PI)
        const xOff = lane * (riverW * 0.075)

        const x0 = riverCenterXAt(n0) + xOff
        const x1 = riverCenterXAt(n1) + xOff + Math.sin(time * 2.4 + i + lane) * 3
        const x2 = riverCenterXAt(n2) + xOff

        // Soft aqua current swell
        ctx.strokeStyle = `rgba(182, 236, 250, ${0.28 * edgeFade})`
        ctx.lineWidth = lane === 0 ? 5.2 : 3.6
        ctx.beginPath()
        ctx.moveTo(x0, layout.y + rawY)
        ctx.quadraticCurveTo(x1, layout.y + rawY + segLen * 0.5, x2, layout.y + rawY + segLen)
        ctx.stroke()

        // Crisp painted white foam streak along the crest
        ctx.strokeStyle = `rgba(255, 255, 250, ${0.52 * edgeFade})`
        ctx.lineWidth = lane === 0 ? 2.1 : 1.5
        ctx.beginPath()
        ctx.moveTo(x0, layout.y + rawY + 3)
        ctx.quadraticCurveTo(x1, layout.y + rawY + segLen * 0.5, x2, layout.y + rawY + segLen - 4)
        ctx.stroke()
      }
    }

    // 2. Gentle curved water-wave chevrons & sunlit glints drifting down the brook
    for (let i = 0; i < 9; i++) {
      const flowY = ((i * (flowSpan / 9) + time * 42) % flowSpan) - 30
      const normY = clamp(flowY / layout.height, 0, 1)
      const rx = riverCenterXAt(normY) + Math.sin(time * 2.0 + i * 1.9) * (riverW * 0.09)
      const tw = 0.35 + 0.65 * Math.sin(time * 3.8 + i * 1.7)
      ctx.strokeStyle = `rgba(255, 255, 245, ${0.54 * tw})`
      ctx.lineWidth = 1.8
      ctx.beginPath()
      ctx.moveTo(rx - 6.5, layout.y + flowY)
      ctx.quadraticCurveTo(rx, layout.y + flowY + 3.2, rx + 6.5, layout.y + flowY)
      ctx.stroke()
    }

    // 3. Subtle pulsing ripples around submerged pebbles
    for (let p = 0; p < 3; p++) {
      const py = layout.y + layout.height * (0.22 + p * 0.28)
      const px = riverCenterXAt(0.22 + p * 0.28) + (p % 2 === 0 ? -5 : 6)
      const phase = (time * 0.65 + p * 0.33) % 1
      ctx.strokeStyle = `rgba(255, 255, 248, ${(1 - phase) * 0.42})`
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.ellipse(px, py, 4 + phase * 11, 2.5 + phase * 6.5, 0, 0, Math.PI * 2)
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
  // River ('pond') cells stay completely open so the real painted watercolor river flows cleanly!
  if (scenic === 'pond') return

  const half = size * 0.5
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

  if (isImgReady(img)) {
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

    if (tile.scenic !== 'pond') {
      ctx.fillStyle = 'rgba(255, 250, 236, 0.1)'
      roundRectPath(ctx, -half + inset, -half + inset, s - inset * 2, s - inset * 2, tileR)
      ctx.fill()
    }

    drawScenicTileArt(ctx, tile.scenic ?? 'wildflowers', images, s, time, seed)
    ctx.restore()
    return
  }

  // Rotatable watercolor cobblestone road or stone bridge tile
  ctx.scale(scale, scale)

  if (hovered || focused) {
    ctx.fillStyle = 'rgba(255, 248, 208, 0.44)'
    roundRectPath(ctx, -half + 1, -half + 1, s - 2, s - 2, tileR + 2)
    ctx.fill()
  }

  if (!tile.bridge) {
    ctx.fillStyle = connected ? pal.tileWashLit : pal.tileWash
    roundRectPath(ctx, -half + inset, -half + inset, s - inset * 2, s - inset * 2, tileR)
    ctx.fill()
  } else {
    ctx.fillStyle = connected ? 'rgba(255, 246, 210, 0.18)' : 'rgba(255, 250, 236, 0.06)'
    roundRectPath(ctx, -half + inset, -half + inset, s - inset * 2, s - inset * 2, tileR)
    ctx.fill()
  }

  // Clipped real watercolor cobblestones or overhead stone bridge rotated smoothly by spring
  ctx.save()
  roundRectPath(ctx, -half + inset, -half + inset, s - inset * 2, s - inset * 2, tileR)
  ctx.clip()
  ctx.rotate(angleRad)
  const cachedRoad = getRoadOverlayCache(regel, tile.kind, connected, Boolean(tile.bridge), s, images)
  ctx.drawImage(cachedRoad.canvas, -half, -half, s, s)
  ctx.restore()

  // Delicate hand-inked tile frame
  ctx.strokeStyle = hovered || focused
    ? '#fff9dc'
    : connected
      ? 'rgba(235, 192, 92, 0.72)'
      : pal.tileInk
  ctx.lineWidth = hovered || focused ? 3 : 1.4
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

  if (isImgReady(img)) {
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
