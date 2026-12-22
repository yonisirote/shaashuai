import type { ViewportState } from './viewport'

export type GlowKind = 'amber' | 'gold' | 'white' | 'blue' | 'emerald' | 'crimson'

const GLOW_STOPS: Record<GlowKind, [string, string, string]> = {
  amber: ['rgba(255, 224, 150, 0.85)', 'rgba(255, 166, 62, 0.34)', 'rgba(255, 136, 30, 0)'],
  gold: ['rgba(255, 248, 200, 0.9)', 'rgba(255, 206, 84, 0.35)', 'rgba(255, 178, 44, 0)'],
  white: ['rgba(255, 255, 250, 0.85)', 'rgba(255, 242, 210, 0.3)', 'rgba(255, 242, 210, 0)'],
  blue: ['rgba(176, 220, 255, 0.85)', 'rgba(104, 174, 248, 0.3)', 'rgba(72, 134, 232, 0)'],
  emerald: ['rgba(168, 255, 212, 0.85)', 'rgba(32, 204, 132, 0.3)', 'rgba(16, 185, 129, 0)'],
  crimson: ['rgba(255, 174, 156, 0.85)', 'rgba(244, 82, 68, 0.32)', 'rgba(220, 38, 38, 0)'],
}

const glowSpriteCache = new Map<GlowKind, HTMLCanvasElement>()

function getGlowSprite(kind: GlowKind): HTMLCanvasElement {
  const cached = glowSpriteCache.get(kind)
  if (cached) return cached

  const size = 128
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const gctx = c.getContext('2d')
  if (gctx) {
    const [inner, mid, outer] = GLOW_STOPS[kind]
    const half = size * 0.5
    const grad = gctx.createRadialGradient(half, half, 0, half, half, half)
    grad.addColorStop(0, inner)
    grad.addColorStop(0.42, mid)
    grad.addColorStop(1, outer)
    gctx.fillStyle = grad
    gctx.fillRect(0, 0, size, size)
  }
  glowSpriteCache.set(kind, c)
  return c
}

export function drawSpriteGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  kind: GlowKind = 'amber',
  alpha = 0.5,
  additive = true,
): void {
  if (radius <= 0 || alpha <= 0.005) return
  const sprite = getGlowSprite(kind)
  ctx.save()
  if (additive) ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = Math.min(1, alpha)
  ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2)
  ctx.restore()
}

export interface CandleFlameOptions {
  scale?: number
  lean?: number
  intensity?: number
  seed?: number
  haloRadius?: number
}

export function drawCandleFlame(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  opts: CandleFlameOptions = {},
): void {
  const scale = opts.scale ?? 1
  const lean = opts.lean ?? 0
  const intensity = opts.intensity ?? 1
  const seed = opts.seed ?? 0
  const haloRadius = opts.haloRadius ?? 54 * scale

  const sway =
    Math.sin(time * 6.8 + seed * 1.7) * 1.9 +
    Math.sin(time * 12.4 + seed * 3.1) * 0.9 +
    lean * 10
  const stretch = 1 + Math.sin(time * 9.2 + seed * 2.3) * 0.08
  const pulse = 0.9 + Math.sin(time * 8.1 + seed) * 0.1

  drawSpriteGlow(ctx, x, y - 14 * scale, haloRadius * pulse, 'amber', 0.42 * intensity)

  ctx.save()
  ctx.translate(x, y)
  ctx.scale(scale, scale * stretch)

  ctx.fillStyle = 'rgba(255, 146, 36, 0.94)'
  ctx.beginPath()
  ctx.moveTo(0, 2)
  ctx.bezierCurveTo(-9.5, -3, -8.5, -18, sway * 0.45, -31)
  ctx.bezierCurveTo(8.5, -18, 9.5, -3, 0, 2)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = 'rgba(255, 214, 86, 0.96)'
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.bezierCurveTo(-6.2, -3.5, -5.4, -14.5, sway * 0.34, -24)
  ctx.bezierCurveTo(5.4, -14.5, 6.2, -3.5, 0, 0)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#fff9df'
  ctx.beginPath()
  ctx.moveTo(0, -1.5)
  ctx.bezierCurveTo(-3.1, -4, -2.8, -10.5, sway * 0.2, -16)
  ctx.bezierCurveTo(2.8, -10.5, 3.1, -4, 0, -1.5)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = 'rgba(84, 152, 255, 0.55)'
  ctx.beginPath()
  ctx.ellipse(0, -1.5, 2.8, 3, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.restore()
}

export interface FestoonSpan {
  x1: number
  y1: number
  x2: number
  y2: number
  sag: number
  bulbs: number
}

export function drawFestoonLights(
  ctx: CanvasRenderingContext2D,
  spans: FestoonSpan[],
  time: number,
  litProgress = 1,
): void {
  if (litProgress <= 0) return

  for (let sIdx = 0; sIdx < spans.length; sIdx++) {
    const span = spans[sIdx]
    const cx = (span.x1 + span.x2) * 0.5
    const cy = (span.y1 + span.y2) * 0.5 + span.sag

    ctx.save()
    ctx.strokeStyle = '#2d2520'
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.moveTo(span.x1, span.y1)
    ctx.quadraticCurveTo(cx, cy, span.x2, span.y2)
    ctx.stroke()
    ctx.restore()

    for (let i = 1; i <= span.bulbs; i++) {
      const t = i / (span.bulbs + 1)
      const inv = 1 - t
      const bx = inv * inv * span.x1 + 2 * inv * t * cx + t * t * span.x2
      const by = inv * inv * span.y1 + 2 * inv * t * cy + t * t * span.y2
      const twinkle = 0.88 + 0.12 * Math.sin(time * 2.7 + i * 1.4 + sIdx * 2.1)
      const glowAlpha = litProgress * twinkle

      drawSpriteGlow(ctx, bx, by + 6, 38 * glowAlpha, 'gold', 0.44 * glowAlpha)

      ctx.save()
      ctx.translate(bx, by)
      ctx.fillStyle = '#332922'
      ctx.fillRect(-2.5, -1, 5, 4)
      ctx.fillStyle = glowAlpha > 0.2 ? '#fff4b8' : '#b7a98f'
      ctx.beginPath()
      ctx.ellipse(0, 7, 4.8, 6.2, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = 'rgba(130, 88, 42, 0.55)'
      ctx.lineWidth = 1
      ctx.stroke()
      ctx.restore()
    }
  }
}

const SUNBEAM_RAYS = [
  [-0.18, 0.08, 760],
  [0.05, 0.11, 880],
  [0.24, 0.07, 720],
] as const

/** Gentle volumetric sunbeams streaming diagonally from a warm light source. */
export function drawSunbeams(
  ctx: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  time: number,
  alpha = 0.09,
  color = '255, 234, 178',
): void {
  if (alpha <= 0.002) return
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < SUNBEAM_RAYS.length; i++) {
    const [angOff, spread, len] = SUNBEAM_RAYS[i]
    const pulse = 0.72 + 0.28 * Math.sin(time * 0.7 + i * 1.9)
    const baseAngle = Math.PI * 0.42 + angOff
    const tipX = originX + Math.cos(baseAngle) * len
    const tipY = originY + Math.sin(baseAngle) * len
    const rayGrad = ctx.createLinearGradient(originX, originY, tipX, tipY)
    rayGrad.addColorStop(0, `rgba(${color}, ${alpha * pulse * 1.1})`)
    rayGrad.addColorStop(0.55, `rgba(${color}, ${alpha * pulse * 0.48})`)
    rayGrad.addColorStop(1, `rgba(${color}, 0)`)
    ctx.fillStyle = rayGrad
    ctx.beginPath()
    ctx.moveTo(originX, originY)
    ctx.lineTo(
      originX + Math.cos(baseAngle - spread) * len,
      originY + Math.sin(baseAngle - spread) * len,
    )
    ctx.lineTo(
      originX + Math.cos(baseAngle + spread) * len,
      originY + Math.sin(baseAngle + spread) * len,
    )
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()
}

let spotlightBrushCanvas: HTMLCanvasElement | null = null

function getSpotlightBrush(): HTMLCanvasElement {
  if (spotlightBrushCanvas) return spotlightBrushCanvas
  const size = 256
  const half = size * 0.5
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const bctx = c.getContext('2d')
  if (bctx) {
    const grad = bctx.createRadialGradient(half, half, half * 0.1, half, half, half)
    grad.addColorStop(0, 'rgba(0, 0, 0, 1)')
    grad.addColorStop(0.46, 'rgba(0, 0, 0, 0.95)')
    grad.addColorStop(0.74, 'rgba(0, 0, 0, 0.62)')
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)')
    bctx.fillStyle = grad
    bctx.fillRect(0, 0, size, size)
  }
  spotlightBrushCanvas = c
  return c
}

export class SpotlightMask {
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D | null
  private w = 0
  private h = 0

  constructor() {
    this.canvas = document.createElement('canvas')
    this.ctx = this.canvas.getContext('2d')
  }

  private ensureSize(vp: ViewportState): void {
    const maxDim = vp.isLowPower ? 440 : 600
    const aspect = vp.cssW / Math.max(1, vp.cssH)
    let targetW = Math.round(vp.cssW * 0.5)
    let targetH = Math.round(vp.cssH * 0.5)
    if (targetW > maxDim || targetH > maxDim) {
      if (aspect >= 1) {
        targetW = maxDim
        targetH = Math.max(1, Math.round(maxDim / aspect))
      } else {
        targetH = maxDim
        targetW = Math.max(1, Math.round(maxDim * aspect))
      }
    }
    targetW = Math.max(64, targetW)
    targetH = Math.max(64, targetH)
    if (this.w !== targetW || this.h !== targetH) {
      this.w = targetW
      this.h = targetH
      this.canvas.width = targetW
      this.canvas.height = targetH
    }
  }

  render(
    mainCtx: CanvasRenderingContext2D,
    vp: ViewportState,
    worldX: number,
    worldY: number,
    radius: number,
    time: number,
    darknessAlpha = 0.935,
  ): void {
    this.ensureSize(vp)
    const mctx = this.ctx
    if (!mctx) return

    const { worldBounds } = vp
    const flicker = 1 + Math.sin(time * 7.2) * 0.02 + Math.sin(time * 13.7) * 0.012
    const mx = ((worldX - worldBounds.minX) / worldBounds.width) * this.w
    const my = ((worldY - worldBounds.minY) / worldBounds.height) * this.h
    const mr = ((radius * flicker) / worldBounds.width) * this.w

    mctx.globalCompositeOperation = 'source-over'
    mctx.clearRect(0, 0, this.w, this.h)
    mctx.fillStyle = `rgba(7, 6, 15, ${darknessAlpha})`
    mctx.fillRect(0, 0, this.w, this.h)

    mctx.globalCompositeOperation = 'destination-out'
    mctx.drawImage(getSpotlightBrush(), mx - mr, my - mr, mr * 2, mr * 2)
    mctx.globalCompositeOperation = 'source-over'

    mainCtx.drawImage(
      this.canvas,
      worldBounds.minX,
      worldBounds.minY,
      worldBounds.width,
      worldBounds.height,
    )

    drawSpriteGlow(mainCtx, worldX, worldY, radius * 1.05 * flicker, 'amber', 0.2)
  }
}
