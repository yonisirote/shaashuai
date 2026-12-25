import {
  clamp,
  drawCandleFlame,
  drawSprite,
  drawSpriteGlow,
  easeOutCubic,
  lerp,
  roundRectPath,
  smoothstep,
  softShadow,
} from '../../engine'
import {
  CANDLE_DRAW_H,
  CANDLE_WICK_FRAC,
  CUP_DRAW_H,
  ITEMS,
  LANTERNS,
  MATCHBOX_DRAW_W,
  SHELF_LEDGE,
  SLOTS,
  STAR_COUNT,
  STAR_POSITIONS,
  TRAY_CENTER,
  TRAY_DRAW_H,
  TRAY_DRAW_W,
  type HavdalahItemId,
  type Pt,
} from './layout'

/* -------------------------------------------------------------- primitives */

export function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  inner = r * 0.24,
): void {
  ctx.beginPath()
  ctx.moveTo(x, y - r)
  ctx.quadraticCurveTo(x + inner, y - inner, x + r, y)
  ctx.quadraticCurveTo(x + inner, y + inner, x, y + r)
  ctx.quadraticCurveTo(x - inner, y + inner, x - r, y)
  ctx.quadraticCurveTo(x - inner, y - inner, x, y - r)
  ctx.closePath()
}

export function fivePointStarPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outer: number,
  inner = outer * 0.46,
): void {
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const r = i % 2 === 0 ? outer : inner
    const px = x + Math.cos(a) * r
    const py = y + Math.sin(a) * r
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
}

/* ------------------------------------------------------------------- stars */

export function drawFoundGoldenStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  time: number,
  pop = 1,
): void {
  const pulse = 0.94 + 0.06 * Math.sin(time * 3.1 + x * 0.013)
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(pop * pulse, pop * pulse)

  drawSpriteGlow(ctx, 0, 0, r * 4.1, 'gold', 0.56)
  drawSpriteGlow(ctx, 0, 0, r * 2.2, 'amber', 0.32)

  ctx.save()
  ctx.rotate(time * 0.12 + x * 0.002)
  ctx.strokeStyle = 'rgba(255, 236, 160, 0.58)'
  ctx.lineWidth = Math.max(1, r * 0.09)
  ctx.lineCap = 'round'
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    const r1 = r * 1.3
    const r2 = r * (i % 2 === 0 ? 2.55 : 2.0)
    ctx.beginPath()
    ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1)
    ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2)
    ctx.stroke()
  }
  ctx.restore()

  const g = ctx.createRadialGradient(-r * 0.22, -r * 0.28, r * 0.08, 0, 0, r * 1.15)
  g.addColorStop(0, '#fffbe2')
  g.addColorStop(0.5, '#ffe174')
  g.addColorStop(1, '#f3a51c')
  ctx.fillStyle = g
  fivePointStarPath(ctx, 0, 0, r, r * 0.46)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255, 252, 230, 0.9)'
  ctx.lineWidth = Math.max(1, r * 0.09)
  ctx.stroke()

  ctx.fillStyle = 'rgba(255, 255, 255, 0.68)'
  ctx.beginPath()
  ctx.arc(-r * 0.2, -r * 0.26, r * 0.14, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function drawUndiscoveredStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  index: number,
  hinted: boolean,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(time * 2.15 + index * 1.6)
  const hintPulse = hinted ? 0.5 + 0.5 * Math.sin(time * 9.2 + index * 0.9) : 0
  ctx.save()
  ctx.translate(x, y)

  drawSpriteGlow(ctx, 0, 0, 34 + pulse * 9 + hintPulse * 18, 'gold', 0.14 + pulse * 0.09 + hintPulse * 0.2)

  // Gentle pulsing golden outline ring.
  ctx.strokeStyle = `rgba(255, 226, 148, ${0.32 + pulse * 0.26 + hintPulse * 0.32})`
  ctx.lineWidth = 2 + hintPulse * 0.9
  ctx.beginPath()
  ctx.arc(0, 0, 23 + pulse * 4 + hintPulse * 3, 0, Math.PI * 2)
  ctx.stroke()

  if (hinted) {
    ctx.save()
    ctx.strokeStyle = `rgba(255, 242, 190, ${0.3 + hintPulse * 0.45})`
    ctx.lineWidth = 1.8
    ctx.setLineDash([7, 8])
    ctx.lineDashOffset = -time * 22
    ctx.beginPath()
    ctx.arc(0, 0, 35 + hintPulse * 5, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }

  // Faint four-point twinkle at the heart.
  ctx.fillStyle = `rgba(255, 247, 214, ${0.52 + pulse * 0.38})`
  drawFourPointStar(ctx, 0, 0, 10 + pulse * 3.5, 2.6)
  ctx.fill()

  ctx.fillStyle = `rgba(255, 255, 255, ${0.25 + pulse * 0.25})`
  ctx.beginPath()
  ctx.arc(0, 0, 2.4 + pulse, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

export function drawSkyStars(
  ctx: CanvasRenderingContext2D,
  time: number,
  found: readonly boolean[],
  foundAt: readonly (number | null)[],
  hintUntil: number,
): void {
  for (let i = 0; i < STAR_COUNT; i++) {
    const p = STAR_POSITIONS[i]
    if (found[i]) {
      const age = foundAt[i] !== null ? time - (foundAt[i] as number) : 10
      const pop = age < 0.55 ? 1 + Math.sin((Math.max(0, age) / 0.55) * Math.PI) * 0.48 : 1
      drawFoundGoldenStar(ctx, p.x, p.y, 20, time, pop)
    } else {
      drawUndiscoveredStar(ctx, p.x, p.y, time, i, time < hintUntil)
    }
  }
}

/* -------------------------------------------------------------- tray & cup */

export function drawTray(ctx: CanvasRenderingContext2D, img?: HTMLImageElement): void {
  softShadow(ctx, TRAY_CENTER.x, TRAY_CENTER.y + 24, 208, 38, 0.25, '24, 14, 8')
  if (img) {
    drawSprite(ctx, img, TRAY_CENTER.x, TRAY_CENTER.y, { w: TRAY_DRAW_W, anchorY: 0.5 })
    return
  }
  ctx.save()
  ctx.fillStyle = '#c9cbd0'
  ctx.beginPath()
  ctx.ellipse(TRAY_CENTER.x, TRAY_CENTER.y, TRAY_DRAW_W * 0.48, TRAY_DRAW_H * 0.48, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#edeef1'
  ctx.beginPath()
  ctx.ellipse(TRAY_CENTER.x, TRAY_CENTER.y - 2, TRAY_DRAW_W * 0.37, TRAY_DRAW_H * 0.36, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,126,138,0.5)'
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.restore()
}

export interface CupDrawOptions {
  liquid?: number
  lift?: number
  tilt?: number
  shiftX?: number
}

/** Draws the silver kiddush cup plus a clipped, ruby liquid fill. */
export function drawCupWithLiquid(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | undefined,
  cx: number,
  cy: number,
  drawH = CUP_DRAW_H,
  opts: CupDrawOptions = {},
): void {
  const naturalRatio = img && img.naturalWidth > 0 && img.naturalHeight > 0
    ? img.naturalWidth / img.naturalHeight
    : 288 / 420
  const drawW = drawH * naturalRatio
  // Top oval opening of the opaque sterling silver goblet (measured on kiddush-cup.webp).
  const rimY = -drawH * 0.5 + drawH * 0.096
  const rimRx = drawW * 0.362
  const rimRy = drawH * 0.068
  const bowlBottomY = -drawH * 0.5 + drawH * 0.545
  const liquid = clamp(opts.liquid ?? 0, 0, 1)

  ctx.save()
  ctx.translate(cx + (opts.shiftX ?? 0), cy - (opts.lift ?? 0))
  const tilt = opts.tilt ?? 0
  if (tilt !== 0) {
    ctx.translate(0, drawH * 0.46)
    ctx.rotate(tilt)
    ctx.translate(0, -drawH * 0.46)
  }

  if (img) {
    drawSprite(ctx, img, 0, 0, { h: drawH })
  } else {
    ctx.fillStyle = '#d9dce2'
    ctx.beginPath()
    ctx.moveTo(-rimRx, rimY)
    ctx.bezierCurveTo(-rimRx, rimY + drawH * 0.22, -drawW * 0.22, bowlBottomY, 0, bowlBottomY)
    ctx.bezierCurveTo(drawW * 0.22, bowlBottomY, rimRx, rimY + drawH * 0.22, rimRx, rimY)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#b8bcc5'
    ctx.fillRect(-drawW * 0.07, bowlBottomY - 2, drawW * 0.14, drawH * 0.28)
    ctx.beginPath()
    ctx.ellipse(0, drawH * 0.36, drawW * 0.45, drawH * 0.095, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.ellipse(0, rimY, rimRx, rimRy, 0, 0, Math.PI * 2)
    ctx.fillStyle = '#eceef2'
    ctx.fill()
  }

  if (liquid > 0.002) {
    // Clip strictly to the inner silver mouth ellipse so the opaque embossed outer goblet stays crisp.
    ctx.save()
    ctx.beginPath()
    ctx.ellipse(0, rimY, rimRx * 0.93, rimRy * 0.88, 0, 0, Math.PI * 2)
    ctx.clip()

    const riseY = lerp(rimY + rimRy * 0.88, rimY - rimRy * 0.04, easeOutCubic(liquid))
    const poolRy = rimRy * (0.36 + 0.54 * liquid)
    const poolRx = rimRx * (0.62 + 0.33 * liquid)

    const bodyGrad = ctx.createRadialGradient(-poolRx * 0.22, riseY - poolRy * 0.2, 1, 0, riseY + poolRy * 0.2, poolRx * 1.15)
    bodyGrad.addColorStop(0, 'rgba(214, 42, 82, 0.96)')
    bodyGrad.addColorStop(0.55, 'rgba(138, 13, 44, 0.98)')
    bodyGrad.addColorStop(1, 'rgba(74, 5, 22, 0.99)')
    ctx.fillStyle = bodyGrad
    ctx.beginPath()
    ctx.ellipse(0, riseY + poolRy * 0.32, poolRx * 1.04, poolRy * 1.18, 0, 0, Math.PI * 2)
    ctx.fill()

    // Glossy ruby surface highlight.
    ctx.fillStyle = 'rgba(255, 210, 218, 0.56)'
    ctx.beginPath()
    ctx.ellipse(-poolRx * 0.26, riseY - poolRy * 0.04, poolRx * 0.34, Math.max(1.4, poolRy * 0.26), -0.1, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    // Brimming convex overflow dome + tiny glistening silver-saucer wine ring when full.
    if (liquid > 0.94) {
      const overT = smoothstep(0.94, 1, liquid)
      const dome = ctx.createRadialGradient(-rimRx * 0.2, rimY - rimRy * 0.25, 1, 0, rimY, rimRx * 0.96)
      dome.addColorStop(0, `rgba(235, 68, 102, ${0.95 * overT})`)
      dome.addColorStop(0.65, `rgba(148, 14, 46, ${0.96 * overT})`)
      dome.addColorStop(1, `rgba(92, 7, 28, ${0.95 * overT})`)
      ctx.fillStyle = dome
      ctx.beginPath()
      ctx.ellipse(0, rimY - 0.8 * overT, rimRx * 0.92, rimRy * 0.86, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = `rgba(255, 232, 235, ${0.62 * overT})`
      ctx.beginPath()
      ctx.ellipse(-rimRx * 0.26, rimY - rimRy * 0.22, rimRx * 0.32, rimRy * 0.24, -0.1, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  ctx.restore()
}

export function drawWinePuddle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  spread: number,
  time: number,
): void {
  const s = clamp(spread, 0, 1)
  if (s <= 0.005) return
  const rx = 56 * s
  const ry = 14 * s
  ctx.save()
  ctx.translate(x, y)

  const grad = ctx.createRadialGradient(-rx * 0.25, -ry * 0.2, 1, 0, 0, rx)
  grad.addColorStop(0, 'rgba(228, 55, 88, 0.96)')
  grad.addColorStop(0.55, 'rgba(158, 16, 49, 0.94)')
  grad.addColorStop(1, 'rgba(93, 7, 29, 0.88)')

  // Organic pooled-wine outline.
  ctx.beginPath()
  const points = 18
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2
    const wob = 1 + 0.08 * Math.sin(a * 3 + 0.8) + 0.045 * Math.sin(a * 5 + 1.7 + time * 0.6)
    const px = Math.cos(a) * rx * wob
    const py = Math.sin(a) * ry * wob
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.fillStyle = grad
  ctx.fill()
  ctx.strokeStyle = 'rgba(70, 3, 20, 0.42)'
  ctx.lineWidth = 1.8
  ctx.stroke()

  // Glossy highlights.
  ctx.strokeStyle = 'rgba(255, 220, 225, 0.58)'
  ctx.lineWidth = 2.4
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.ellipse(-rx * 0.14, -ry * 0.18, rx * 0.48, ry * 0.42, -0.08, Math.PI * 1.12, Math.PI * 1.78)
  ctx.stroke()
  ctx.fillStyle = 'rgba(255, 238, 238, 0.58)'
  ctx.beginPath()
  ctx.ellipse(-rx * 0.31, -ry * 0.36, rx * 0.1, ry * 0.15, -0.3, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/* -------------------------------------------------------------- pour/match */

function cubicPoint(p0: Pt, c1: Pt, c2: Pt, p1: Pt, t: number): Pt {
  const u = 1 - t
  return {
    x: u * u * u * p0.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * p1.x,
    y: u * u * u * p0.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * p1.y,
  }
}

export function drawPourStream(
  ctx: CanvasRenderingContext2D,
  from: Pt,
  to: Pt,
  time: number,
  alpha = 1,
): void {
  if (alpha <= 0.01) return
  const wob = Math.sin(time * 13) * 2.2
  const c1: Pt = { x: from.x + 22, y: from.y + 13 + wob }
  const c2: Pt = { x: to.x - 10, y: to.y - 18 }

  ctx.save()
  ctx.globalAlpha *= clamp(alpha, 0, 1)
  ctx.lineCap = 'round'

  const grad = ctx.createLinearGradient(from.x, from.y, to.x, to.y)
  grad.addColorStop(0, '#7d0b27')
  grad.addColorStop(0.42, '#d42e57')
  grad.addColorStop(0.78, '#b01d43')
  grad.addColorStop(1, '#8a102f')

  ctx.strokeStyle = grad
  ctx.lineWidth = 8.4
  ctx.beginPath()
  ctx.moveTo(from.x, from.y)
  ctx.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, to.x, to.y)
  ctx.stroke()

  ctx.strokeStyle = 'rgba(255, 214, 220, 0.58)'
  ctx.lineWidth = 2.1
  ctx.beginPath()
  ctx.moveTo(from.x - 1.6, from.y)
  ctx.bezierCurveTo(c1.x - 1.6, c1.y, c2.x - 1.6, c2.y, to.x - 1.6, to.y)
  ctx.stroke()

  // Tiny droplets sliding down the curve.
  ctx.fillStyle = 'rgba(232, 62, 94, 0.9)'
  for (let i = 0; i < 4; i++) {
    const u = ((time * 0.92 + i / 4) % 1 + 1) % 1
    const p = cubicPoint(from, c1, c2, to, u)
    ctx.beginPath()
    ctx.ellipse(p.x - 5, p.y + 2, 2.4, 3.4, -0.35, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

export function drawMatchStick(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  lit: boolean,
): void {
  ctx.save()
  // Stick extends down-right from the lit head at (x, y).
  ctx.lineCap = 'round'
  ctx.strokeStyle = 'rgba(60, 35, 15, 0.35)'
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.moveTo(x + 3, y + 3)
  ctx.lineTo(x + 27, y + 30)
  ctx.stroke()
  ctx.strokeStyle = '#e7cf9c'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(x + 2, y + 2)
  ctx.lineTo(x + 25, y + 28)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255, 249, 226, 0.55)'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(x + 1, y + 2)
  ctx.lineTo(x + 24, y + 27)
  ctx.stroke()

  // Red match head.
  const head = ctx.createRadialGradient(x - 1, y - 1, 0.4, x, y, 5.8)
  head.addColorStop(0, '#ef6a54')
  head.addColorStop(0.65, '#c0352c')
  head.addColorStop(1, '#7c1c1c')
  ctx.fillStyle = head
  ctx.beginPath()
  ctx.ellipse(x, y, 4.3, 5.2, -0.7, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  if (lit) {
    drawCandleFlame(ctx, x, y - 1, time, {
      scale: 0.24,
      seed: 3.4,
      haloRadius: 26,
      intensity: 0.95,
    })
  }
}

/* ----------------------------------------------------------------- candle */

export function drawCandleWithFlames(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | undefined,
  x: number,
  y: number,
  rot: number,
  time: number,
  intensity = 1,
  height = CANDLE_DRAW_H,
): void {
  if (img) {
    drawSprite(ctx, img, x, y, { h: height, rot })
  } else {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(rot)
    const w = height * 0.16
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#c99d4c' : '#4e5f95'
      ctx.beginPath()
      ctx.ellipse(Math.sin(i * 1.8) * w * 0.16, -height * 0.5 + (i / 6) * height, w * 0.5, height / 13, 0.25, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }

  if (intensity <= 0.01) return
  const cos = Math.cos(rot)
  const sin = Math.sin(rot)
  const ly = CANDLE_WICK_FRAC * height
  const offsets = [-0.048, -0.016, 0.017, 0.049]

  let cx = 0
  let cy = 0
  for (const f of offsets) {
    const lx = f * height
    cx += x + lx * cos - ly * sin
    cy += y + lx * sin + ly * cos
  }
  cx /= offsets.length
  cy /= offsets.length

  drawSpriteGlow(ctx, cx, cy - 10, 138 * intensity, 'gold', 0.25 * intensity)
  drawSpriteGlow(ctx, cx, cy - 8, 72 * intensity, 'amber', 0.34 * intensity)

  offsets.forEach((f, i) => {
    const lx = f * height
    const px = x + lx * cos - ly * sin
    const py = y + lx * sin + ly * cos
    drawCandleFlame(ctx, px, py + 2, time, {
      scale: (0.6 + (i % 2) * 0.09) * (0.82 + 0.18 * Math.min(1, intensity)),
      seed: i * 1.63 + 0.4,
      lean: Math.sin(time * 3.2 + i) * 0.3,
      haloRadius: 54 * intensity,
      intensity: 0.82 * Math.min(1.15, intensity),
    })
  })
}

/* --------------------------------------------------------- ambience & cues */

export function drawLanternGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  intensity: number,
): void {
  if (intensity <= 0.01) return
  const flicker = 0.93 + 0.07 * Math.sin(time * 6.2 + x * 0.02)
  const a = clamp(intensity, 0, 1.25)
  drawSpriteGlow(ctx, x, y, 122 * a, 'amber', 0.34 * a * flicker)
  drawSpriteGlow(ctx, x, y, 64 * a, 'gold', 0.46 * a * flicker)
  drawCandleFlame(ctx, x, y + 18, time, {
    scale: 0.4 * Math.min(1.15, a),
    seed: (x % 19) * 0.13,
    haloRadius: 42,
    intensity: 0.74 * Math.min(1.1, a),
  })
}

export function drawFinaleFill(
  ctx: CanvasRenderingContext2D,
  time: number,
  lanternMix: number,
  nightMix: number,
): void {
  const a = smoothstep(0, 0.7, lanternMix)
  if (a > 0.005) {
    for (const l of LANTERNS) drawLanternGlow(ctx, l.x, l.y, time, a * (0.8 + 0.2 * nightMix))
  }
}

export function drawSpiceSlotCue(
  ctx: CanvasRenderingContext2D,
  time: number,
  stronger: boolean,
): void {
  const p = SLOTS.spices
  const pulse = 0.5 + 0.5 * Math.sin(time * 3.6)
  const alpha = stronger ? 0.7 + 0.25 * pulse : 0.32 + 0.15 * pulse

  ctx.save()
  ctx.translate(p.x, p.y + 2)
  drawSpriteGlow(ctx, 0, 0, stronger ? 86 : 64, 'gold', stronger ? 0.24 : 0.12)
  ctx.strokeStyle = `rgba(255, 224, 136, ${alpha})`
  ctx.lineWidth = stronger ? 3 : 2.2
  ctx.setLineDash([7, 7])
  ctx.lineDashOffset = -time * 16
  ctx.beginPath()
  ctx.ellipse(0, 0, 43 + pulse * 2, 27 + pulse * 1.5, 0, 0, Math.PI * 2)
  ctx.stroke()
  ctx.setLineDash([])

  // Sparkle cue inside the empty spice spot.
  ctx.fillStyle = `rgba(255, 243, 190, ${0.45 + pulse * 0.45})`
  drawFourPointStar(ctx, 0, -1, 8 + pulse * 3.5, 2)
  ctx.fill()
  for (let i = 0; i < 3; i++) {
    const ang = time * 0.8 + (i / 3) * Math.PI * 2
    const sx = Math.cos(ang) * (28 + i * 4)
    const sy = Math.sin(ang) * (15 + i * 2)
    ctx.fillStyle = `rgba(255, 249, 214, ${0.28 + 0.35 * (0.5 + 0.5 * Math.sin(time * 4 + i * 2.1))})`
    drawFourPointStar(ctx, sx, sy, 4.2, 1)
    ctx.fill()
  }
  ctx.restore()
}

export function drawSingleWickFlare(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  progress: number,
): void {
  if (progress <= 0 || progress >= 1) return
  const fade = 1 - progress
  ctx.save()
  ctx.translate(x, y)
  drawSpriteGlow(ctx, 0, 0, 34 + progress * 28, 'amber', 0.48 * fade)
  ctx.strokeStyle = `rgba(255, 196, 74, ${0.9 * fade})`
  ctx.lineWidth = 3.4 * fade + 0.8
  ctx.beginPath()
  ctx.arc(0, 0, 15 + progress * 27, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = `rgba(255, 242, 190, ${0.65 * fade})`
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.arc(0, 0, 21 + progress * 18 + Math.sin(time * 10) * 2, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
}

export function drawElectricFlash(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  progress: number,
): void {
  if (progress <= 0 || progress >= 1) return
  const p = clamp(progress, 0, 1)
  const fade = Math.pow(1 - p, 1.6)
  const len = 70 + p * 250
  const half = 0.22 + p * 0.1

  ctx.save()
  ctx.translate(x, y)
  ctx.globalCompositeOperation = 'lighter'
  ctx.rotate(angle)

  const beam = ctx.createLinearGradient(0, 0, len, 0)
  beam.addColorStop(0, `rgba(242, 250, 255, ${0.8 * fade})`)
  beam.addColorStop(0.35, `rgba(180, 224, 255, ${0.5 * fade})`)
  beam.addColorStop(1, 'rgba(90, 160, 255, 0)')
  ctx.fillStyle = beam
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(Math.cos(-half) * len, Math.sin(-half) * len)
  ctx.lineTo(Math.cos(half) * len, Math.sin(half) * len)
  ctx.closePath()
  ctx.fill()

  // Cool electric core + jagged sparks.
  ctx.strokeStyle = `rgba(245, 252, 255, ${0.9 * fade})`
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(len * 0.32, -8 * (1 - p))
  ctx.lineTo(len * 0.58, 7 * (1 - p))
  ctx.lineTo(len * 0.82, -5 * (1 - p))
  ctx.lineTo(len, 0)
  ctx.stroke()
  ctx.restore()
}

export function drawStinkRibbons(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  progress: number,
): void {
  if (progress <= 0 || progress >= 1) return
  const p = clamp(progress, 0, 1)
  const fadeIn = Math.min(1, p * 6)
  const fadeOut = 1 - smoothstep(0.56, 1, p)
  const env = fadeIn * fadeOut
  if (env <= 0.01) return
  const len = 24 + easeOutCubic(p) * 92

  ctx.save()
  ctx.lineCap = 'round'
  for (let i = 0; i < 3; i++) {
    const sx = x + (i - 1) * 22
    const phase = p * 6.2 + i * 1.55
    const tipX = sx + Math.sin(phase) * (20 + i * 4)
    const tipY = y - len - i * 7

    const path = (): void => {
      ctx.beginPath()
      ctx.moveTo(sx, y)
      ctx.bezierCurveTo(
        sx - 20 * Math.sin(phase),
        y - len * 0.33,
        sx + 25 * Math.sin(phase + 1.1),
        y - len * 0.68,
        tipX,
        tipY,
      )
      ctx.bezierCurveTo(
        tipX + 13 * Math.sin(phase + 2),
        tipY - 11,
        tipX - 10,
        tipY - 17,
        tipX + 3,
        tipY - 22,
      )
    }

    // Soft olive-green halo stroke, then the curling ribbon itself.
    ctx.strokeStyle = `rgba(128, 146, 44, ${0.18 * env})`
    ctx.lineWidth = 15 - p * 3
    path()
    ctx.stroke()

    ctx.strokeStyle = i === 1 ? `rgba(158, 172, 58, ${0.82 * env})` : `rgba(126, 145, 40, ${0.78 * env})`
    ctx.lineWidth = 6.4 - p * 2
    path()
    ctx.stroke()

    ctx.strokeStyle = `rgba(221, 231, 140, ${0.42 * env})`
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.moveTo(sx - 1, y - 3)
    ctx.bezierCurveTo(
      sx - 15 * Math.sin(phase),
      y - len * 0.34,
      sx + 20 * Math.sin(phase + 1.1),
      y - len * 0.68,
      tipX,
      tipY,
    )
    ctx.stroke()
  }
  ctx.restore()
}

export function drawSteamRibbons(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  progress: number,
  time: number,
): void {
  if (progress <= 0 || progress >= 1) return
  const p = clamp(progress, 0, 1)
  const env = smoothstep(0, 0.1, p) * (1 - smoothstep(0.5, 1, p))
  if (env <= 0.01) return
  const len = 18 + easeOutCubic(p) * 142

  ctx.save()
  ctx.lineCap = 'round'
  const offsets = [-13, -4, 5, 14]
  const strands = [0, 2, 1, 3]
  for (const i of strands) {
    const sx = x + offsets[i]
    const phase = i * 1.42 + time * 1.7
    const tipX = sx + Math.sin(p * 5 + phase) * (16 + p * 12)
    const tipY = y - len + i * 7

    const path = (): void => {
      ctx.beginPath()
      ctx.moveTo(sx, y)
      ctx.bezierCurveTo(
        sx - 18 * Math.sin(phase),
        y - len * 0.3,
        sx + 24 * Math.sin(phase + 1.2),
        y - len * 0.64,
        tipX,
        tipY,
      )
      ctx.bezierCurveTo(tipX + 12 * Math.sin(phase + 0.4), tipY - 10, tipX - 5, tipY - 16, tipX + 4, tipY - 24)
    }

    ctx.strokeStyle = `rgba(249, 248, 244, ${0.25 * env})`
    ctx.lineWidth = 11 - p * 2
    path()
    ctx.stroke()

    ctx.strokeStyle = `rgba(255, 255, 252, ${0.58 * env})`
    ctx.lineWidth = 4.5 - p * 1.2
    path()
    ctx.stroke()

    ctx.strokeStyle = `rgba(255, 255, 255, ${0.52 * env})`
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(sx - 1.5, y - 2)
    ctx.bezierCurveTo(
      sx - 15 * Math.sin(phase),
      y - len * 0.31,
      sx + 20 * Math.sin(phase + 1.2),
      y - len * 0.64,
      tipX - 1.5,
      tipY,
    )
    ctx.stroke()
  }
  ctx.restore()
}

export function drawBesamimRibbons(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  progress: number,
  time: number,
): void {
  if (progress <= 0 || progress >= 1) return
  const p = clamp(progress, 0, 1)
  const env = smoothstep(0, 0.1, p) * (1 - smoothstep(0.68, 1, p))
  if (env <= 0.01) return

  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (let i = 0; i < 6; i++) {
    const dir = i % 2 === 0 ? 1 : -1
    const emerald = i % 2 === 0
    const color = emerald
      ? i === 0 || i === 4
        ? '#8ef0c0'
        : '#38c98c'
      : i === 1
        ? '#ffe08a'
        : '#f4c457'
    const phase = i * 1.25 + time * 1.75
    const span = 34 + p * 250 * (0.78 + 0.2 * Math.sin(i * 1.7))

    const path = (scale = 1): void => {
      ctx.beginPath()
      const steps = 28
      for (let k = 0; k <= steps; k++) {
        const s = k / steps
        const px =
          x +
          dir * (8 + s * span * scale) +
          Math.sin(s * 5 + phase) * 9 * p
        const py =
          y -
          4 -
          Math.sin(s * Math.PI * 2.15 + phase) * (15 + 45 * p) * scale -
          s * 44 * p -
          Math.sin(s * 9.5 + phase) * 4 * scale
        if (k === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
    }

    ctx.globalAlpha = env * (emerald ? 0.25 : 0.22)
    ctx.strokeStyle = color
    ctx.lineWidth = 14 - i * 0.7
    path()
    ctx.stroke()

    ctx.globalAlpha = env * (emerald ? 0.56 : 0.5)
    ctx.strokeStyle = color
    ctx.lineWidth = 6.4 - i * 0.35
    path()
    ctx.stroke()

    ctx.globalAlpha = env * 0.42
    ctx.strokeStyle = 'rgba(255, 252, 226, 0.9)'
    ctx.lineWidth = 1.7
    path(0.97)
    ctx.stroke()

    // Little glowing curl at the ribbon's leading end.
    const end = { x: x + dir * (8 + span), y: y - 4 - 44 * p }
    ctx.globalAlpha = env * 0.75
    ctx.fillStyle = color
    drawFourPointStar(ctx, end.x, end.y - Math.sin(span * 0.02) * 10, 5.2 + (i % 3) * 1.3, 1.3)
    ctx.fill()
  }
  ctx.restore()
}

/* ------------------------------------------------------------- golden halo */

export interface HaloOptions {
  flare?: number
  alpha?: number
}

export function drawGoldenHalo(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  time: number,
  opts: HaloOptions = {},
): void {
  const flare = clamp(opts.flare ?? 0, 0, 1.5)
  const strength = opts.alpha ?? 1
  if (strength <= 0.01) return
  const pulse = 0.5 + 0.5 * Math.sin(time * 3.2)
  const grow = 1 + 0.035 * Math.sin(time * 3.2) + flare * 0.09

  ctx.save()
  drawSpriteGlow(
    ctx,
    x,
    y,
    Math.max(rx, ry) * 1.28,
    'gold',
    (0.16 + pulse * 0.1 + flare * 0.2) * strength,
  )

  ctx.translate(x, y)
  ctx.globalAlpha *= strength
  ctx.strokeStyle = `rgba(255, 216, 108, ${0.32 + pulse * 0.24 + flare * 0.38})`
  ctx.lineWidth = 3.2 + flare * 1.5
  ctx.beginPath()
  ctx.ellipse(0, 0, rx * grow, ry * grow, 0, 0, Math.PI * 2)
  ctx.stroke()

  ctx.strokeStyle = `rgba(255, 243, 188, ${0.2 + pulse * 0.14 + flare * 0.28})`
  ctx.lineWidth = 1.6
  ctx.setLineDash([7, 10])
  ctx.lineDashOffset = -time * 18
  ctx.beginPath()
  ctx.ellipse(0, 0, (rx + 10) * grow, (ry + 8) * grow, 0, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
}

/* ------------------------------------------------------------- shelf & box */

export function drawShelfLedge(ctx: CanvasRenderingContext2D, alpha = 1): void {
  if (alpha <= 0.01) return
  const { x, y, w, h } = SHELF_LEDGE
  ctx.save()
  ctx.globalAlpha *= alpha

  softShadow(ctx, x + w * 0.5, y + h * 0.86, w * 0.48, 13, 0.34, '14, 8, 4')

  const g = ctx.createLinearGradient(0, y, 0, y + h)
  g.addColorStop(0, '#936032')
  g.addColorStop(0.22, '#6f4622')
  g.addColorStop(1, '#3a2210')
  roundRectPath(ctx, x, y, w, h, 8)
  ctx.fillStyle = g
  ctx.fill()

  ctx.strokeStyle = 'rgba(255, 223, 168, 0.42)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(x + 12, y + 2)
  ctx.lineTo(x + w - 12, y + 2)
  ctx.stroke()

  ctx.strokeStyle = 'rgba(44, 24, 10, 0.26)'
  ctx.lineWidth = 1.1
  for (let i = 0; i < 7; i++) {
    const gy = y + 5 + i * 2.8
    ctx.beginPath()
    for (let k = 0; k <= 12; k++) {
      const gx = x + 18 + (k / 12) * (w - 36)
      const off = Math.sin(k * 1.3 + i * 2.1) * 2.1
      if (k === 0) ctx.moveTo(gx, gy + off)
      else ctx.lineTo(gx, gy + off)
    }
    ctx.stroke()
  }

  // Small brass studs along the front of the ledge.
  for (const sx of [x + 42, x + w * 0.5, x + w - 42]) {
    ctx.fillStyle = 'rgba(246, 214, 148, 0.5)'
    ctx.beginPath()
    ctx.arc(sx, y + h * 0.58, 2.6, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

export function drawMatchbox(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | undefined,
  x: number,
  y: number,
  time: number,
): void {
  const bob = Math.sin(time * 1.8) * 1.2
  if (img) {
    drawSprite(ctx, img, x, y + bob, {
      w: MATCHBOX_DRAW_W,
      rot: -0.025,
      shadowAlpha: 0.26,
    })
    return
  }
  ctx.save()
  ctx.translate(x, y + bob)
  ctx.rotate(-0.025)
  roundRectPath(ctx, -MATCHBOX_DRAW_W / 2, -24, MATCHBOX_DRAW_W, 46, 7)
  ctx.fillStyle = '#b7773d'
  ctx.fill()
  ctx.fillStyle = '#e3b97e'
  ctx.fillRect(-MATCHBOX_DRAW_W / 2 + 7, -19, MATCHBOX_DRAW_W - 14, 22)
  ctx.fillStyle = '#9b5b2b'
  ctx.fillRect(-MATCHBOX_DRAW_W / 2 + 7, 6, MATCHBOX_DRAW_W - 14, 11)
  ctx.restore()
}

/* ------------------------------------------------------ item-specific draws */

export function drawPlacedItemSprite(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | undefined,
  id: HavdalahItemId,
  x: number,
  y: number,
  rot: number,
  scale: number,
  alpha = 1,
): void {
  if (alpha <= 0.01) return
  const def = ITEMS[id]
  const h = def.trayH
  if (img) {
    drawSprite(ctx, img, x, y, {
      h,
      rot,
      alpha,
      scaleX: scale,
      scaleY: scale,
    })
    return
  }
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.scale(scale, scale)
  ctx.fillStyle = id === 'grape-bottle' ? '#5d7d46' : id === 'braided-candle' ? '#d9b56b' : '#d8dbe0'
  roundRectPath(ctx, (-40 * (h / 140)) / 2, -h / 2, 40 * (h / 140), h, 10)
  ctx.fill()
  ctx.restore()
}

/* ------------------------------------------------------------- finale sky */

export function drawShootingStar(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  vx: number,
  vy: number,
  progress: number,
): void {
  if (progress <= 0 || progress >= 1) return
  const fade = Math.sin(Math.PI * progress)
  const lenT = Math.min(1, progress * 1.15)
  const hx = startX + vx * lenT
  const hy = startY + vy * lenT
  const speed = Math.hypot(vx, vy) || 1
  const tail = 130
  const tx = hx - (vx / speed) * tail
  const ty = hy - (vy / speed) * tail

  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  const g = ctx.createLinearGradient(hx, hy, tx, ty)
  g.addColorStop(0, `rgba(255, 252, 230, ${0.9 * fade})`)
  g.addColorStop(0.35, `rgba(255, 232, 160, ${0.5 * fade})`)
  g.addColorStop(1, 'rgba(255, 220, 140, 0)')
  ctx.strokeStyle = g
  ctx.lineWidth = 3.2
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(hx, hy)
  ctx.lineTo(tx, ty)
  ctx.stroke()

  drawSpriteGlow(ctx, hx, hy, 34, 'gold', 0.65 * fade)
  ctx.fillStyle = `rgba(255, 253, 238, ${0.95 * fade})`
  drawFourPointStar(ctx, hx, hy, 6.5, 1.5)
  ctx.fill()
  ctx.restore()
}

export function drawStarryFinaleOverlay(
  ctx: CanvasRenderingContext2D,
  time: number,
  nightMix: number,
): void {
  // A soft scattering of tiny golden stars once night reaches full darkness.
  const a = smoothstep(0.72, 1, nightMix)
  if (a <= 0.01) return
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 24; i++) {
    const x = 160 + ((i * 173 + 41) % 960)
    const y = 38 + ((i * 97 + 23) % 210)
    const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * 1.8 + i * 1.9))
    ctx.globalAlpha = a * tw * 0.55
    ctx.fillStyle = i % 3 === 0 ? '#fff3c2' : '#dfe8ff'
    drawFourPointStar(ctx, x, y, 2.2 + (i % 4) * 0.7, 0.7)
    ctx.fill()
  }
  ctx.restore()
}

/** Convenience wrappers used by the hub preview to mirror gameplay drawing. */
export function drawPreviewCup(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | undefined,
  x: number,
  y: number,
  h: number,
): void {
  drawCupWithLiquid(ctx, img, x, y, h, { liquid: 1 })
}

export function drawPreviewPuddle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  spread: number,
): void {
  drawWinePuddle(ctx, x, y, spread, 1.2)
}

export function drawPreviewCandle(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | undefined,
  x: number,
  y: number,
  h: number,
  time: number,
): void {
  drawCandleWithFlames(ctx, img, x, y, 0, time, 1, h)
}

/** Used by the game to position the single-candle hint ring. */
export function singleWickLocalOffset(drawH: number): number {
  return -drawH * 0.45
}
