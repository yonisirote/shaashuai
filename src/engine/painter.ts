import type { WorldBounds } from './viewport'

export const INK_DARK = '#382419'
export const INK_SOFT = '#5c4030'

export function mulberry32(seed: number): () => number {
  let a = (seed >>> 0) || 1
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface OffscreenCache {
  canvas: HTMLCanvasElement
  w: number
  h: number
}

export function createOffscreenCache(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  pixelScale = 1,
): OffscreenCache {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(w * pixelScale))
  canvas.height = Math.max(1, Math.round(h * pixelScale))
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.setTransform(pixelScale, 0, 0, pixelScale, 0, 0)
    draw(ctx, w, h)
  }
  return { canvas, w, h }
}

let paperTileCanvas: HTMLCanvasElement | null = null
const paperPatternCache = new WeakMap<CanvasRenderingContext2D, CanvasPattern | null>()

function getPaperTile(): HTMLCanvasElement {
  if (paperTileCanvas) return paperTileCanvas
  const size = 256
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const pctx = c.getContext('2d')
  if (pctx) {
    const rng = mulberry32(4207)
    for (let i = 0; i < 2200; i++) {
      const x = rng() * size
      const y = rng() * size
      const r = 0.6 + rng() * 1.4
      const warm = rng() > 0.48
      pctx.fillStyle = warm ? 'rgba(255, 248, 230, 0.4)' : 'rgba(90, 62, 38, 0.3)'
      pctx.beginPath()
      pctx.arc(x, y, r, 0, Math.PI * 2)
      pctx.fill()
    }
  }
  paperTileCanvas = c
  return c
}

export function getPaperPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (paperPatternCache.has(ctx)) return paperPatternCache.get(ctx) ?? null
  const pat = ctx.createPattern(getPaperTile(), 'repeat')
  paperPatternCache.set(ctx, pat)
  return pat
}

export function drawPaperOverlay(
  ctx: CanvasRenderingContext2D,
  bounds: WorldBounds,
  alpha = 0.032,
): void {
  const pat = getPaperPattern(ctx)
  if (!pat) return
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = pat
  ctx.fillRect(bounds.minX, bounds.minY, bounds.width, bounds.height)
  ctx.restore()
}

export function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w * 0.5, h * 0.5)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + w - radius, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius)
  ctx.lineTo(x + w, y + h - radius)
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h)
  ctx.lineTo(x + radius, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius)
  ctx.lineTo(x, y + radius)
  ctx.quadraticCurveTo(x, y, x + radius, y)
  ctx.closePath()
}

export function softShadow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  alpha = 0.24,
  rgb = '28, 18, 12',
): void {
  ctx.save()
  ctx.fillStyle = `rgba(${rgb}, ${alpha * 0.42})`
  ctx.beginPath()
  ctx.ellipse(cx, cy, rx * 1.18, ry * 1.18, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = `rgba(${rgb}, ${alpha * 0.72})`
  ctx.beginPath()
  ctx.ellipse(cx, cy, rx * 0.85, ry * 0.85, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

export type FeedbackKind = 'good' | 'bad' | 'hint'

export function drawFeedbackBurst(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  kind: FeedbackKind,
  progress: number,
): void {
  if (progress <= 0 || progress >= 1) return

  let scale = 1
  if (progress < 0.24) {
    const t = progress / 0.24
    const c1 = 1.70158
    const c3 = c1 + 1
    scale = 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2)
  } else if (progress > 0.72) {
    scale = 1 + (progress - 0.72) * 0.35
  }

  const alpha =
    progress < 0.1 ? progress / 0.1 : progress > 0.68 ? 1 - (progress - 0.68) / 0.32 : 1
  const floatY = kind === 'good' ? -24 * Math.pow(progress, 0.8) : -12 * progress
  const shakeX =
    kind === 'bad' && progress < 0.45
      ? Math.sin(progress * Math.PI * 10) * 6 * (1 - progress / 0.45)
      : 0

  const palette =
    kind === 'good'
      ? {
          fillTop: '#34d399',
          fillBottom: '#059669',
          ring: '#d1fae5',
          glow: 'rgba(16, 185, 129, 0.45)',
        }
      : kind === 'bad'
        ? {
            fillTop: '#fb7185',
            fillBottom: '#e11d48',
            ring: '#ffe4e6',
            glow: 'rgba(244, 63, 94, 0.42)',
          }
        : {
            fillTop: '#fcd34d',
            fillBottom: '#d97706',
            ring: '#fef3c7',
            glow: 'rgba(245, 158, 11, 0.45)',
          }

  ctx.save()
  ctx.translate(x + shakeX, y + floatY)
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha))

  if (progress < 0.65) {
    const rt = progress / 0.65
    ctx.save()
    ctx.globalAlpha = alpha * (1 - rt) * 0.65
    ctx.strokeStyle = palette.ring
    ctx.lineWidth = 4 * (1 - rt * 0.5)
    ctx.beginPath()
    ctx.arc(0, 0, 34 + rt * 36, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }

  ctx.scale(scale, scale)

  softShadow(ctx, 0, 8, 34, 16, 0.32)
  ctx.fillStyle = palette.glow
  ctx.beginPath()
  ctx.arc(0, 0, 40, 0, Math.PI * 2)
  ctx.fill()

  const grad = ctx.createLinearGradient(0, -34, 0, 34)
  grad.addColorStop(0, palette.fillTop)
  grad.addColorStop(1, palette.fillBottom)
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.arc(0, 0, 33, 0, Math.PI * 2)
  ctx.fill()

  ctx.lineWidth = 4
  ctx.strokeStyle = palette.ring
  ctx.stroke()

  ctx.fillStyle = 'rgba(255, 255, 255, 0.24)'
  ctx.beginPath()
  ctx.ellipse(-4, -14, 18, 9, -0.2, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = '#ffffff'
  ctx.fillStyle = '#ffffff'
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  if (kind === 'good') {
    ctx.lineWidth = 6.5
    ctx.beginPath()
    ctx.moveTo(-14, 1)
    ctx.lineTo(-4, 11)
    ctx.lineTo(15, -10)
    ctx.stroke()

    if (progress < 0.7) {
      ctx.lineWidth = 2.6
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3
        const r1 = 39 + progress * 10
        const r2 = r1 + 8
        ctx.beginPath()
        ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1)
        ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2)
        ctx.stroke()
      }
    }
  } else if (kind === 'bad') {
    ctx.lineWidth = 6.2
    ctx.beginPath()
    ctx.moveTo(-11, -11)
    ctx.lineTo(11, 11)
    ctx.moveTo(11, -11)
    ctx.lineTo(-11, 11)
    ctx.stroke()
  } else {
    // Friendly "not here" nudge: a rounded exclamation mark with tiny sparkles.
    ctx.lineWidth = 6.5
    ctx.beginPath()
    ctx.moveTo(0, -16)
    ctx.lineTo(0, 4)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(0, 14, 3.6, 0, Math.PI * 2)
    ctx.fill()

    if (progress < 0.7) {
      ctx.lineWidth = 2.6
      for (const a of [-2.35, -0.8]) {
        const r1 = 39 + progress * 10
        const r2 = r1 + 8
        ctx.beginPath()
        ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1)
        ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2)
        ctx.stroke()
      }
    }
  }

  ctx.restore()
}
