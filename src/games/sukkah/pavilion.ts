import {
  createOffscreenCache,
  drawFestoonLights,
  drawSpriteGlow,
  easeOutBack,
  mulberry32,
  roundRectPath,
  softShadow,
  type FestoonSpan,
  type OffscreenCache,
} from '../../engine'
import { ITEM_BY_ID, SPRITE_H, SPRITE_W, type ItemId, type ItemRole } from './items'
import {
  BUILD_SPOTS,
  getPavilionGeometry,
  type BuildSpot,
  type BuildSpotId,
  type PavilionGeometry,
  type Pt,
  type SlotDef,
} from './layout'

export type WallMaterial = 'wood-panels' | 'stone' | 'bricks' | 'tied-curtain' | 'metal-wall'

/** Darkening per wall face for lighting (sun from upper-left). */
const WALL_SHADE: Record<string, number> = {
  'wall-left': 0.2,
  'wall-back': 0.08,
  'wall-right': 0.02,
}

export interface PavilionFrame {
  geo: PavilionGeometry
  /** 0..1 spring entrance when the wooden frame first pops into place. */
  framePop: number
  slots: Readonly<Record<string, ItemId | null | undefined>>
  /** Seconds since each slot was filled (for the settle pop). */
  ages: Readonly<Record<string, number>>
  images: Partial<Record<ItemId, HTMLImageElement>>
  /** Hand-painted watercolor wall panels for all 5 kosher wall materials. */
  wallTextures?: Partial<Record<WallMaterial, HTMLImageElement>>
  /** Hand-painted Sukkah hanging ornaments for night finale (drawn inside pavilion). */
  ornaments?: { pomegranate?: HTMLImageElement; etrog?: HTMLImageElement }
  time: number
  /** 0 day … 1 night. */
  night: number
  /** Which slot kind is currently active/highlighted. */
  activeRole: ItemRole | null
  /** Whether the user is actively dragging an item of activeRole. */
  draggingActive: boolean
}

export interface SkyBlockAnim {
  spot: BuildSpot
  t0: number
}

export interface WindGustAnim {
  x: number
  y: number
  dir: -1 | 1
  t0: number
}

// ---------------------------------------------------------------- fallback textures

const TEX_W = 360
const TEX_H = 300
const textures = new Map<WallMaterial, OffscreenCache>()

function getTexture(m: WallMaterial): OffscreenCache {
  const hit = textures.get(m)
  if (hit) return hit
  const tex = createOffscreenCache(TEX_W, TEX_H, (c, w, h) => paintMaterial(c, m, w, h))
  textures.set(m, tex)
  return tex
}

function paintMaterial(c: CanvasRenderingContext2D, m: WallMaterial, w: number, h: number): void {
  const rng = mulberry32(m.length * 977 + 13)
  if (m === 'tied-curtain') {
    c.fillStyle = '#f6eedc'
    c.fillRect(0, 0, w, h)
    const stripeW = 28
    for (let x = 0; x < w; x += stripeW * 2) {
      c.fillStyle = '#5c84b2'
      c.fillRect(x + 8, 0, stripeW * 0.72, h)
    }
    c.fillStyle = '#b4824c'
    c.fillRect(0, 0, w, 14)
    c.fillRect(0, h - 14, w, 14)
    return
  }
  if (m === 'metal-wall') {
    const ribW = 22
    for (let x = 0; x < w; x += ribW) {
      const g = c.createLinearGradient(x, 0, x + ribW, 0)
      g.addColorStop(0, '#8d969e')
      g.addColorStop(0.45, '#cfd6dc')
      g.addColorStop(1, '#7a838c')
      c.fillStyle = g
      c.fillRect(x, 0, ribW, h)
    }
    return
  }
  if (m === 'wood-panels') {
    const rowH = 24
    for (let y = 0; y < h; y += rowH) {
      const g = c.createLinearGradient(0, y, 0, y + rowH)
      const tone = 0.9 + rng() * 0.18
      g.addColorStop(0, `rgb(${Math.round(214 * tone)}, ${Math.round(160 * tone)}, ${Math.round(96 * tone)})`)
      g.addColorStop(1, `rgb(${Math.round(172 * tone)}, ${Math.round(118 * tone)}, ${Math.round(66 * tone)})`)
      c.fillStyle = g
      c.fillRect(0, y, w, rowH)
      c.fillStyle = 'rgba(52, 28, 12, 0.5)'
      c.fillRect(0, y + rowH - 2, w, 2)
    }
    return
  }
  if (m === 'stone') {
    c.fillStyle = '#c9b88f'
    c.fillRect(0, 0, w, h)
    const palette = ['#eadbb2', '#e0cd9f', '#f0e2bd', '#d8c493']
    let y = 0
    let row = 0
    while (y < h) {
      const rh = 38 + Math.floor(rng() * 14)
      let x = -(row % 2) * 40 - rng() * 20
      while (x < w) {
        const bw = 64 + Math.floor(rng() * 46)
        c.fillStyle = palette[Math.floor(rng() * palette.length)]
        roundRectPath(c, x + 2, y + 2, bw - 4, rh - 4, 4)
        c.fill()
        x += bw
      }
      y += rh
      row++
    }
    return
  }
  // bricks
  c.fillStyle = '#e2d1b0'
  c.fillRect(0, 0, w, h)
  const brickW = 46
  const brickH = 19
  const colors = ['#b8553a', '#c4643f', '#a64a33', '#c06a45']
  for (let y = 0, r = 0; y < h; y += brickH, r++) {
    for (let x = -(r % 2) * (brickW / 2); x < w; x += brickW) {
      c.fillStyle = colors[Math.floor(rng() * colors.length)]
      c.fillRect(x + 1.5, y + 1.5, brickW - 3, brickH - 3)
    }
  }
}

// ---------------------------------------------------------------- helpers

function quadPath(ctx: CanvasRenderingContext2D, q: Pt[]): void {
  ctx.beginPath()
  ctx.moveTo(q[0][0], q[0][1])
  for (let i = 1; i < q.length; i++) ctx.lineTo(q[i][0], q[i][1])
  ctx.closePath()
}

function popScale(age: number): number {
  if (age >= 0.45) return 1
  return 0.86 + 0.14 * easeOutBack(Math.max(0, age / 0.45))
}

const postGradients = new WeakMap<CanvasRenderingContext2D, Map<number, CanvasGradient>>()
const beamGradients = new WeakMap<CanvasRenderingContext2D, Map<number, CanvasGradient>>()
const eaveShadowGradients = new WeakMap<CanvasRenderingContext2D, CanvasGradient>()
const groundContactGradients = new WeakMap<CanvasRenderingContext2D, CanvasGradient>()
const schachShadowGradients = new WeakMap<CanvasRenderingContext2D, CanvasGradient>()

function getPostGradient(ctx: CanvasRenderingContext2D, w: number): CanvasGradient {
  let byWidth = postGradients.get(ctx)
  if (!byWidth) {
    byWidth = new Map()
    postGradients.set(ctx, byWidth)
  }
  let g = byWidth.get(w)
  if (!g) {
    g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0)
    g.addColorStop(0, '#9a6a3c')
    g.addColorStop(0.45, '#c88f55')
    g.addColorStop(1, '#7a4f2b')
    byWidth.set(w, g)
  }
  return g
}

function getBeamGradient(ctx: CanvasRenderingContext2D, t: number): CanvasGradient {
  let byThickness = beamGradients.get(ctx)
  if (!byThickness) {
    byThickness = new Map()
    beamGradients.set(ctx, byThickness)
  }
  let g = byThickness.get(t)
  if (!g) {
    g = ctx.createLinearGradient(0, -t / 2, 0, t / 2)
    g.addColorStop(0, '#d9a468')
    g.addColorStop(0.5, '#b57b46')
    g.addColorStop(1, '#7f5330')
    byThickness.set(t, g)
  }
  return g
}

function getEaveShadowGradient(ctx: CanvasRenderingContext2D): CanvasGradient {
  let g = eaveShadowGradients.get(ctx)
  if (!g) {
    g = ctx.createLinearGradient(0, 0, 0, 66)
    g.addColorStop(0, 'rgba(24, 14, 8, 0.36)')
    g.addColorStop(1, 'rgba(24, 14, 8, 0)')
    eaveShadowGradients.set(ctx, g)
  }
  return g
}

function getGroundContactGradient(ctx: CanvasRenderingContext2D): CanvasGradient {
  let g = groundContactGradients.get(ctx)
  if (!g) {
    g = ctx.createLinearGradient(0, 0, 0, 34)
    g.addColorStop(0, 'rgba(24, 14, 8, 0)')
    g.addColorStop(1, 'rgba(24, 14, 8, 0.3)')
    groundContactGradients.set(ctx, g)
  }
  return g
}

function getSchachShadowGradient(ctx: CanvasRenderingContext2D): CanvasGradient {
  let g = schachShadowGradients.get(ctx)
  if (!g) {
    g = ctx.createLinearGradient(0, 0, 0, 60)
    g.addColorStop(0, 'rgba(18, 36, 18, 0.34)')
    g.addColorStop(1, 'rgba(18, 36, 18, 0)')
    schachShadowGradients.set(ctx, g)
  }
  return g
}

function drawPost(ctx: CanvasRenderingContext2D, x: number, top: number, bottom: number, w: number): void {
  ctx.save()
  ctx.translate(x, 0)
  ctx.fillStyle = getPostGradient(ctx, w)
  roundRectPath(ctx, -w / 2, top, w, bottom - top, 3)
  ctx.fill()
  ctx.strokeStyle = 'rgba(60, 34, 16, 0.55)'
  ctx.lineWidth = 1.4
  ctx.stroke()
  for (let i = 0; i < 2; i++) {
    const py = i === 0 ? top + 14 : bottom - 18
    ctx.fillStyle = '#e6bd62'
    ctx.beginPath()
    ctx.arc(0, py, 3, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

function drawBeam(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, t: number): void {
  const ang = Math.atan2(y2 - y1, x2 - x1)
  const len = Math.hypot(x2 - x1, y2 - y1)
  ctx.save()
  ctx.translate(x1, y1)
  ctx.rotate(ang)
  ctx.fillStyle = getBeamGradient(ctx, t)
  roundRectPath(ctx, 0, -t / 2, len, t, 3)
  ctx.fill()
  ctx.strokeStyle = 'rgba(60, 34, 16, 0.5)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.restore()
}

function drawSlotOutline(
  ctx: CanvasRenderingContext2D,
  geo: PavilionGeometry,
  slot: SlotDef,
  time: number,
  emphasis: number,
): void {
  if (emphasis <= 0.02) return
  const pulse = 0.5 + 0.5 * Math.sin(time * 3.4)
  ctx.save()
  ctx.setLineDash([10, 8])
  ctx.lineDashOffset = -time * 16
  ctx.lineWidth = 2.4 + emphasis * 1.4
  ctx.strokeStyle = `rgba(255, 246, 204, ${0.35 + emphasis * (0.4 + 0.22 * pulse)})`
  ctx.fillStyle = `rgba(255, 240, 175, ${emphasis * (0.12 + 0.07 * pulse)})`
  const q = geo.wallQuads[slot.id]
  if (q) {
    quadPath(ctx, q)
  } else {
    const hw = geo.bayW * 0.47
    roundRectPath(ctx, slot.cx - hw, geo.eaveY - 28, hw * 2, 54, 14)
  }
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

function drawWall(
  ctx: CanvasRenderingContext2D,
  geo: PavilionGeometry,
  slot: SlotDef,
  itemId: ItemId,
  age: number,
  night: number,
  painted?: HTMLImageElement,
): void {
  const q = geo.wallQuads[slot.id]
  const material = itemId as WallMaterial
  const usePainted = painted && painted.complete && painted.naturalWidth > 0
  const texSrc: CanvasImageSource = usePainted ? painted : getTexture(material).canvas
  const srcW = usePainted ? painted.naturalWidth : TEX_W
  const srcH = usePainted ? painted.naturalHeight : TEX_H
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (const [px, py] of q) {
    minX = Math.min(minX, px)
    maxX = Math.max(maxX, px)
    minY = Math.min(minY, py)
    maxY = Math.max(maxY, py)
  }
  const ageAlpha = Math.min(1, age / 0.22)
  ctx.save()
  ctx.globalAlpha = ageAlpha
  quadPath(ctx, q)
  ctx.clip()
  const bw = maxX - minX
  const bh = maxY - minY
  if (slot.id === 'wall-back') {
    ctx.drawImage(texSrc, minX, minY, bw, bh)
  } else {
    const inset = Math.round(srcW * 0.08)
    ctx.drawImage(texSrc, inset, 0, srcW - inset * 2, srcH, minX, minY, bw, bh)
  }
  // directional face shade
  ctx.fillStyle = `rgba(30, 18, 10, ${WALL_SHADE[slot.id]})`
  ctx.fillRect(minX, minY, bw, bh)
  // top eave shadow
  ctx.save()
  ctx.translate(0, minY)
  ctx.fillStyle = getEaveShadowGradient(ctx)
  ctx.fillRect(minX, 0, bw, 66)
  ctx.restore()
  // ground contact
  ctx.save()
  ctx.translate(0, maxY - 34)
  ctx.fillStyle = getGroundContactGradient(ctx)
  ctx.fillRect(minX, 0, bw, 34)
  ctx.restore()
  if (night > 0) {
    ctx.fillStyle = `rgba(16, 20, 52, ${0.34 * night})`
    ctx.fillRect(minX, minY, bw, bh)
  }
  ctx.restore()
  quadPath(ctx, q)
  ctx.strokeStyle = 'rgba(50, 28, 14, 0.5)'
  ctx.lineWidth = 1.6
  ctx.stroke()
}

function drawSchachBay(
  ctx: CanvasRenderingContext2D,
  geo: PavilionGeometry,
  slot: SlotDef,
  itemId: ItemId,
  img: HTMLImageElement | undefined,
  age: number,
  time: number,
  night: number,
): void {
  const idx = Number(slot.id.split('-')[1])
  const s = popScale(age)
  const alpha = Math.min(1, age / 0.18)
  const sway = Math.sin(time * 0.8 + idx * 1.3) * 0.01
  const w = 148
  const h = (w * SPRITE_H) / SPRITE_W
  ctx.save()
  ctx.globalAlpha = alpha
  if (img) {
    const layers: Array<[number, number, number, number]> = [
      [-20, 4, -0.09, 0.9],
      [20, 3, 0.08, 0.91],
      [0, -4, idx % 2 ? 0.04 : -0.04, 0.96],
    ]
    for (const [dx, dy, rot, sc] of layers) {
      ctx.save()
      ctx.translate(slot.cx + dx, slot.cy + 4 + dy)
      ctx.rotate(rot + sway)
      ctx.scale(sc * s, sc * s * 0.76)
      ctx.drawImage(img, -w / 2, -h / 2, w, h)
      ctx.restore()
    }
  } else {
    ctx.fillStyle = ITEM_BY_ID[itemId].valid ? '#5b7a3a' : '#888'
    roundRectPath(ctx, slot.cx - 48, slot.cy - 20, 96, 40, 14)
    ctx.fill()
  }

  // Tiny twinkling starlight glints peeking through the natural schach gaps at night!
  if (night > 0.25) {
    const starAlpha = (night - 0.25) / 0.75
    ctx.fillStyle = '#fff9d6'
    for (let k = 0; k < 3; k++) {
      const tw = 0.45 + 0.55 * Math.sin(time * 3.1 + idx * 2.3 + k * 1.9)
      ctx.globalAlpha = starAlpha * tw * 0.9
      const sx = slot.cx - 24 + k * 24
      const sy = geo.eaveY - 12 + (k % 2) * 8
      ctx.beginPath()
      ctx.arc(sx, sy, 2.2, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.restore()
}

function drawSchachShadow(ctx: CanvasRenderingContext2D, geo: PavilionGeometry, slot: SlotDef, time: number): void {
  const hw = geo.bayW * 0.5
  const top = geo.backTopY - 2
  ctx.save()
  ctx.translate(0, top)
  ctx.fillStyle = getSchachShadowGradient(ctx)
  ctx.fillRect(slot.cx - hw, 0, hw * 2, 60)
  ctx.restore()
  ctx.fillStyle = 'rgba(255, 238, 170, 0.22)'
  const idx = Number(slot.id.split('-')[1])
  for (let i = 0; i < 4; i++) {
    const gx = slot.cx - hw + 10 + i * (hw * 0.48) + Math.sin(time * 0.6 + i + idx) * 2
    ctx.beginPath()
    ctx.ellipse(gx, top + 14 + (i % 2) * 10, 4.5, 2.8, 0.3, 0, Math.PI * 2)
    ctx.fill()
  }
}

// ---------------------------------------------------------------- Step 1: Spot Selection

/** Draw a lightweight preview silhouette of the wooden sukkah frame at a candidate spot. */
function drawGhostFrame(ctx: CanvasRenderingContext2D, spot: BuildSpot, alpha: number): void {
  const geo = getPavilionGeometry(spot.cx, spot.groundY)
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.strokeStyle = '#fff5cf'
  ctx.lineWidth = 4
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.setLineDash([10, 7])
  // Back frame
  ctx.strokeRect(
    geo.backLeftX,
    geo.backTopY,
    geo.backRightX - geo.backLeftX,
    geo.backBottomY - geo.backTopY,
  )
  // Front posts & beam
  ctx.beginPath()
  ctx.moveTo(geo.frontLeftX, geo.groundY)
  ctx.lineTo(geo.frontLeftX, geo.eaveY)
  ctx.lineTo(geo.frontRightX, geo.eaveY)
  ctx.lineTo(geo.frontRightX, geo.groundY)
  // Side roof rails
  ctx.moveTo(geo.frontLeftX, geo.eaveY)
  ctx.lineTo(geo.backLeftX, geo.backTopY)
  ctx.moveTo(geo.frontRightX, geo.eaveY)
  ctx.lineTo(geo.backRightX, geo.backTopY)
  ctx.stroke()
  ctx.restore()
}

export function drawBuildSpots(
  ctx: CanvasRenderingContext2D,
  time: number,
  hoveredId: BuildSpotId | null,
  rejectedIds: ReadonlySet<BuildSpotId>,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(time * 3.1)

  for (const spot of BUILD_SPOTS) {
    const isHovered = hoveredId === spot.id
    const isRejected = rejectedIds.has(spot.id)

    ctx.save()
    // Warm ground pad ellipse on the grass / patio
    const rx = isHovered ? 82 : 74
    const ry = isHovered ? 28 : 25
    const cy = spot.groundY - 6

    const fillG = ctx.createRadialGradient(spot.cx, cy, 8, spot.cx, cy, rx)
    if (isRejected) {
      fillG.addColorStop(0, 'rgba(239, 68, 68, 0.2)')
      fillG.addColorStop(1, 'rgba(239, 68, 68, 0.03)')
    } else if (isHovered) {
      fillG.addColorStop(0, 'rgba(255, 245, 190, 0.55)')
      fillG.addColorStop(1, 'rgba(255, 226, 130, 0.14)')
    } else {
      fillG.addColorStop(0, `rgba(255, 246, 200, ${0.34 + 0.12 * pulse})`)
      fillG.addColorStop(1, 'rgba(255, 224, 130, 0.08)')
    }
    ctx.fillStyle = fillG
    ctx.beginPath()
    ctx.ellipse(spot.cx, cy, rx, ry, 0, 0, Math.PI * 2)
    ctx.fill()

    // Dashed rim
    ctx.setLineDash([10, 7])
    ctx.lineDashOffset = -time * 18
    ctx.lineWidth = isHovered ? 3.5 : 2.6
    ctx.strokeStyle = isRejected
      ? 'rgba(248, 113, 113, 0.65)'
      : isHovered
        ? 'rgba(255, 250, 214, 0.98)'
        : `rgba(255, 244, 186, ${0.65 + 0.25 * pulse})`
    ctx.beginPath()
    ctx.ellipse(spot.cx, cy, rx, ry, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])

    // Friendly miniature sukkah-frame badge floating gently above the pad
    const bob = Math.sin(time * 2.6 + spot.cx * 0.02) * 4
    const bx = spot.cx
    const by = cy - 32 + bob
    ctx.fillStyle = isRejected ? 'rgba(185, 28, 28, 0.85)' : 'rgba(255, 250, 234, 0.94)'
    ctx.strokeStyle = isRejected ? '#fecaca' : '#b45309'
    ctx.lineWidth = 2.4
    ctx.beginPath()
    ctx.arc(bx, by, isHovered ? 23 : 20, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()

    if (isRejected) {
      // Crisp X icon on spots already checked and found blocked
      ctx.strokeStyle = '#fff5f5'
      ctx.lineWidth = 3.2
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(bx - 7, by - 7)
      ctx.lineTo(bx + 7, by + 7)
      ctx.moveTo(bx + 7, by - 7)
      ctx.lineTo(bx - 7, by + 7)
      ctx.stroke()
    } else {
      // Tiny wooden sukkah silhouette icon inside the pin
      ctx.strokeStyle = '#92400e'
      ctx.lineWidth = 2.4
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(bx - 9, by + 8)
      ctx.lineTo(bx - 9, by - 4)
      ctx.lineTo(bx + 9, by - 4)
      ctx.lineTo(bx + 9, by + 8)
      ctx.stroke()
      ctx.strokeStyle = '#3f8a36'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(bx - 11, by - 6)
      ctx.lineTo(bx + 11, by - 6)
      ctx.stroke()
    }
    ctx.restore()

    if (isHovered && !isRejected) {
      drawGhostFrame(ctx, spot, 0.58)
    }
  }
}

/**
 * Animated sky-ray obstruction indicator: shoots golden-red rays straight up from a
 * blocked spot so the player literally sees the tree branches or porch roof blocking the sky!
 */
export function drawSkyBlockEffect(ctx: CanvasRenderingContext2D, anim: SkyBlockAnim, now: number): void {
  const dur = 1.35
  const u = (now - anim.t0) / dur
  if (u <= 0 || u >= 1) return
  const spot = anim.spot
  const blockY = spot.blockerY ?? 290
  const startY = spot.groundY - 12
  const fade = u < 0.72 ? 1 : 1 - (u - 0.72) / 0.28
  const reach = Math.min(1, u / 0.28)
  const tipY = startY + (blockY - startY) * reach

  ctx.save()
  ctx.globalAlpha = fade

  // 5 vertical sky-check beams hitting the overhang / tree canopy
  for (let i = -2; i <= 2; i++) {
    const rx = spot.cx + i * 28
    const g = ctx.createLinearGradient(0, startY, 0, blockY)
    g.addColorStop(0, 'rgba(255, 224, 130, 0.15)')
    g.addColorStop(0.7, 'rgba(251, 146, 60, 0.7)')
    g.addColorStop(1, 'rgba(239, 68, 68, 0.92)')
    ctx.strokeStyle = g
    ctx.lineWidth = 4
    ctx.setLineDash([10, 8])
    ctx.lineDashOffset = -now * 90
    ctx.beginPath()
    ctx.moveTo(rx, startY)
    ctx.lineTo(rx, tipY)
    ctx.stroke()
  }
  ctx.setLineDash([])

  // Bold impact barrier right under the porch roof or tree canopy
  if (reach >= 0.85) {
    const impactU = Math.min(1, (u - 0.22) / 0.2)
    const bw = 96 + impactU * 14
    ctx.strokeStyle = '#ef4444'
    ctx.lineWidth = 6
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(spot.cx - bw, blockY + 6)
    ctx.quadraticCurveTo(spot.cx, blockY - 14, spot.cx + bw, blockY + 6)
    ctx.stroke()

    ctx.strokeStyle = '#fef2f2'
    ctx.lineWidth = 2.4
    ctx.beginPath()
    ctx.moveTo(spot.cx - bw + 12, blockY + 4)
    ctx.quadraticCurveTo(spot.cx, blockY - 10, spot.cx + bw - 12, blockY + 4)
    ctx.stroke()

    // Bouncing downward chevrons showing sky is blocked
    const bounce = Math.sin(u * Math.PI * 5) * 6
    ctx.strokeStyle = '#fca5a5'
    ctx.lineWidth = 3.2
    for (const dx of [-36, 0, 36]) {
      ctx.beginPath()
      ctx.moveTo(spot.cx + dx - 8, blockY + 20 + bounce)
      ctx.lineTo(spot.cx + dx, blockY + 29 + bounce)
      ctx.lineTo(spot.cx + dx + 8, blockY + 20 + bounce)
      ctx.stroke()
    }
  }
  ctx.restore()
}

/** Playful swirling storybook wind ribbons blowing across the sukkah when a flimsy wall is rejected. */
export function drawWindGust(ctx: CanvasRenderingContext2D, anim: WindGustAnim, now: number): void {
  const dur = 0.85
  const u = (now - anim.t0) / dur
  if (u <= 0 || u >= 1) return
  const fade = Math.sin(u * Math.PI)

  ctx.save()
  ctx.globalAlpha = fade * 0.85
  ctx.lineCap = 'round'
  for (let i = 0; i < 4; i++) {
    const y = anim.y - 54 + i * 36
    const travel = (u - 0.5) * 260 * anim.dir
    const x0 = anim.x - 110 * anim.dir + travel
    const x1 = anim.x + 110 * anim.dir + travel
    const curlX = x1 + 18 * anim.dir
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.92)' : 'rgba(186, 230, 253, 0.88)'
    ctx.lineWidth = i % 2 === 0 ? 4.5 : 3.2
    ctx.beginPath()
    ctx.moveTo(x0, y)
    ctx.bezierCurveTo(
      x0 + 70 * anim.dir,
      y - 16,
      x1 - 55 * anim.dir,
      y + 14,
      x1,
      y - 4,
    )
    // Little storybook swirl loop at tip
    ctx.quadraticCurveTo(curlX, y - 16, x1 - 4 * anim.dir, y - 22)
    ctx.stroke()
  }
  ctx.restore()
}

// ---------------------------------------------------------------- Main Pavilion

export function drawPavilion(ctx: CanvasRenderingContext2D, f: PavilionFrame): void {
  const geo = f.geo
  const pop = f.framePop >= 1 ? 1 : easeOutBack(Math.max(0.01, f.framePop))

  ctx.save()
  if (pop < 1) {
    ctx.translate(geo.cx, geo.groundY)
    ctx.scale(0.86 + 0.14 * pop, pop)
    ctx.translate(-geo.cx, -geo.groundY)
  }

  // Ground shadow pad
  softShadow(ctx, geo.cx, geo.groundY - 2, 232, 20, 0.34)

  // Back posts & back top beam
  drawPost(ctx, geo.backLeftX, geo.backTopY - 6, geo.backBottomY + 2, 12)
  drawPost(ctx, geo.backRightX, geo.backTopY - 6, geo.backBottomY + 2, 12)
  drawBeam(ctx, geo.backLeftX - 4, geo.backTopY - 4, geo.backRightX + 4, geo.backTopY - 4, 10)

  // Empty wall slot guides (visible during walls stage)
  const wallEmphasis = f.activeRole === 'wall' ? (f.draggingActive ? 1 : 0.6) : 0
  for (const slot of geo.wallSlots) {
    if (f.slots[slot.id]) continue
    drawSlotOutline(ctx, geo, slot, f.time, wallEmphasis)
  }

  // Filled walls (back first, then sides)
  for (const id of ['wall-back', 'wall-left', 'wall-right']) {
    const slot = geo.wallSlots.find((s) => s.id === id)
    const item = f.slots[id]
    if (slot && item) {
      drawWall(ctx, geo, slot, item, f.ages[id] ?? 1, f.night, f.wallTextures?.[item as WallMaterial])
    }
  }

  // Side beams
  drawBeam(ctx, geo.frontLeftX - 6, geo.eaveY, geo.backLeftX, geo.backTopY - 2, 10)
  drawBeam(ctx, geo.backRightX, geo.backTopY - 2, geo.frontRightX + 6, geo.eaveY, 10)

  // Roof rafters across the open span
  ctx.strokeStyle = '#8a5b34'
  ctx.lineWidth = 5
  ctx.lineCap = 'round'
  for (let i = 0; i <= 4; i++) {
    const rx = geo.frontLeftX + i * geo.bayW
    ctx.beginPath()
    ctx.moveTo(rx, geo.eaveY)
    ctx.lineTo(rx + (rx < geo.cx ? 4 : -4), geo.backTopY - 2)
    ctx.stroke()
  }

  for (const slot of geo.roofSlots) {
    if (f.slots[slot.id]) drawSchachShadow(ctx, geo, slot, f.time)
  }

  // Interior night finale decorations hang INSIDE behind front posts & schach
  if (f.night > 0.01) {
    drawInteriorFinale(ctx, geo, f.time, f.night, f.ornaments)
  }

  // Empty roof slot guides (visible during schach stage)
  const schachEmphasis = f.activeRole === 'schach' ? (f.draggingActive ? 1 : 0.65) : 0
  for (const slot of geo.roofSlots) {
    if (f.slots[slot.id]) continue
    drawSlotOutline(ctx, geo, slot, f.time, schachEmphasis)
  }

  // Front posts & foot plates sit cleanly beneath front beam and schach canopy
  drawPost(ctx, geo.frontLeftX, geo.eaveY - 2, geo.groundY + 4, 15)
  drawPost(ctx, geo.frontRightX, geo.eaveY - 2, geo.groundY + 4, 15)
  ctx.fillStyle = 'rgba(60, 40, 24, 0.7)'
  for (const px of [geo.frontLeftX, geo.frontRightX]) {
    ctx.beginPath()
    ctx.ellipse(px, geo.groundY + 5, 14, 5, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  // Front top beam + schach canopy draped cleanly over the top
  drawBeam(ctx, geo.frontLeftX - 14, geo.eaveY, geo.frontRightX + 14, geo.eaveY, 14)
  for (const slot of geo.roofSlots) {
    const item = f.slots[slot.id]
    if (item) {
      drawSchachBay(ctx, geo, slot, item, f.images[item], f.ages[slot.id] ?? 1, f.time, f.night)
    }
  }

  ctx.restore()
}

function drawInteriorFinale(
  ctx: CanvasRenderingContext2D,
  geo: PavilionGeometry,
  time: number,
  night: number,
  ornaments?: { pomegranate?: HTMLImageElement; etrog?: HTMLImageElement },
): void {
  drawSpriteGlow(ctx, geo.cx, geo.groundY - 110, 235, 'amber', 0.56 * night)
  drawSpriteGlow(ctx, geo.cx, geo.eaveY + 84, 150, 'gold', 0.4 * night)

  const colors = ['#ef5b6c', '#f8c445', '#4fb6e8', '#6cc47a', '#c27be0']
  ctx.save()
  ctx.globalAlpha = night
  const chainCount = 5
  for (let c = 0; c < chainCount; c++) {
    const u = (c + 0.5) / chainCount
    const x0 = geo.frontLeftX + 42 + u * (geo.frontRightX - geo.frontLeftX - 84)
    const sw = Math.sin(time * 1.1 + c * 1.7) * 3
    const links = 4 + (c % 3)
    for (let i = 0; i < links; i++) {
      const lx = x0 + sw * (i / links)
      const ly = geo.backTopY + 6 + i * 15
      ctx.strokeStyle = colors[(i + c) % colors.length]
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.ellipse(lx, ly, 5.2, 8.2, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
  }

  // Pomegranate / etrog garland hanging inside under the back/interior rafters
  const ornCount = 5
  for (let i = 0; i < ornCount; i++) {
    const u = (i + 0.5) / ornCount
    const gx = geo.backLeftX + 16 + u * (geo.backRightX - geo.backLeftX - 32)
    const sw = Math.sin(time * 1.3 + i * 0.9) * 2.5
    const gy = geo.backTopY + 42 + (i % 3) * 14
    ctx.strokeStyle = 'rgba(70, 48, 24, 0.7)'
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.moveTo(gx, geo.backTopY - 2)
    ctx.lineTo(gx + sw, gy + 6)
    ctx.stroke()
    const pom = i % 2 === 0
    const spr = pom ? ornaments?.pomegranate : ornaments?.etrog
    if (spr && spr.complete && spr.naturalWidth > 0) {
      const dh = 38
      const dw = dh * (spr.naturalWidth / spr.naturalHeight)
      ctx.save()
      ctx.translate(gx + sw, gy)
      ctx.rotate(sw * 0.03)
      ctx.drawImage(spr, -dw * 0.5, 0, dw, dh)
      ctx.restore()
    }
  }
  ctx.restore()
}

const FINALE_SPANS: FestoonSpan[] = [
  { x1: 0, y1: 0, x2: 0, y2: 0, sag: 0, bulbs: 7 },
  { x1: 0, y1: 0, x2: 0, y2: 0, sag: 0, bulbs: 7 },
  { x1: 0, y1: 0, x2: 0, y2: 0, sag: 0, bulbs: 7 },
]

export function drawFinale(
  ctx: CanvasRenderingContext2D,
  geo: PavilionGeometry,
  time: number,
  night: number,
): void {
  if (night <= 0.01) return
  const s0 = FINALE_SPANS[0]
  s0.x1 = geo.frontLeftX - 6
  s0.y1 = geo.eaveY + 6
  s0.x2 = geo.cx
  s0.y2 = geo.eaveY + 6
  s0.sag = 22 + Math.sin(time * 0.9) * 3
  s0.bulbs = 7
  const s1 = FINALE_SPANS[1]
  s1.x1 = geo.cx
  s1.y1 = geo.eaveY + 6
  s1.x2 = geo.frontRightX + 6
  s1.y2 = geo.eaveY + 6
  s1.sag = 22 + Math.sin(time * 0.9 + 1.4) * 3
  s1.bulbs = 7
  const s2 = FINALE_SPANS[2]
  s2.x1 = geo.backLeftX
  s2.y1 = geo.backTopY
  s2.x2 = geo.backRightX
  s2.y2 = geo.backTopY
  s2.sag = 26 + Math.sin(time * 0.8 + 0.6) * 3
  s2.bulbs = 7
  drawFestoonLights(ctx, FINALE_SPANS, time, night)

  const kinds = ['crimson', 'emerald', 'blue', 'gold'] as const
  const spanW = geo.frontRightX - geo.frontLeftX + 12
  for (let i = 0; i < 9; i++) {
    const t = (i + 0.5) / 9
    const bx = geo.frontLeftX - 6 + t * spanW
    const by = geo.eaveY + 6 + Math.sin(t * Math.PI) * 24 + 8
    const tw = 0.7 + 0.3 * Math.sin(time * 2.4 + i * 1.6)
    drawSpriteGlow(ctx, bx, by, 18, kinds[i % kinds.length], 0.48 * night * tw)
  }
}
