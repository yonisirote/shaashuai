import {
  clamp,
  createOffscreenCache,
  drawBackdrop,
  drawCandleFlame,
  drawSpriteGlow,
  easeInOutCubic,
  easeOutBack,
  easeOutCubic,
  lerp,
  ParticlePool,
  roundRectPath,
  type OffscreenCache,
  type WorldBounds,
} from '../../engine'
import {
  CANDLE_COLORS,
  CANDLE_H,
  closeupKind,
  closeupLayout,
  CUP_DY,
  CUP_X,
  GLASS_DOOR,
  MATCHBOX,
  MENORAH_CENTER_X,
  MENORAH_DRAW_H,
  MENORAH_DRAW_W,
  MENORAH_ROOM_SCALE,
  MENORAH_START,
  MEZUZAH_CLOSEUP,
  MEZUZAH_ROOM,
  SHAMASH_DY,
  SHAMASH_X,
  SPOT_BY_ID,
  SPOTS,
  STOOL_ROOM,
  TRAY,
  trayWellCenter,
  WICK_DY,
  WINDOW_PANES,
  type Pt,
  type Rect,
  type SpotId,
} from './layout'

export type GamePhase = 'candles' | 'light' | 'burning' | 'finale'

export interface ArtImages {
  room?: HTMLImageElement
  roomNight?: HTMLImageElement
  closeupWindow?: HTMLImageElement
  closeupDoor?: HTMLImageElement
  menorah?: HTMLImageElement
  matchbox?: HTMLImageElement
  tray?: HTMLImageElement
  mezuzah?: HTMLImageElement
  stool?: HTMLImageElement
  neighborDad?: HTMLImageElement
  neighborMom?: HTMLImageElement
  neighborBoy?: HTMLImageElement
  neighborGirl?: HTMLImageElement
}

const TAU = Math.PI * 2

/* ------------------------------------------------------------------ utils */

function parseHex(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
}

const shadeCache = new Map<string, string>()

/** Mix a #rrggbb colour toward white (amt > 0) or black (amt < 0). */
export function shade(hex: string, amt: number): string {
  const key = `${hex}|${amt}`
  const cached = shadeCache.get(key)
  if (cached !== undefined) return cached
  const [r, g, b] = parseHex(hex)
  const target = amt >= 0 ? 255 : 0
  const k = Math.abs(clamp(amt, -1, 1))
  const m = (c: number) => Math.round(c + (target - c) * k)
  const out = `rgb(${m(r)}, ${m(g)}, ${m(b)})`
  shadeCache.set(key, out)
  return out
}

function rand(a: number, b: number): number {
  return a + Math.random() * (b - a)
}

function archPath(ctx: CanvasRenderingContext2D, r: Rect): void {
  const rad = r.w / 2
  ctx.moveTo(r.x, r.y + r.h)
  ctx.lineTo(r.x, r.y + rad)
  ctx.arc(r.x + rad, r.y + rad, rad, Math.PI, 0)
  ctx.lineTo(r.x + r.w, r.y + r.h)
  ctx.closePath()
}

/* --------------------------------------------------------------- particles */

export class HanukkahFx {
  readonly snowRoom = new ParticlePool(170)
  readonly snowClose = new ParticlePool(240)
  readonly smoke = new ParticlePool(90)
  readonly sparks = new ParticlePool(140)
  private roomAcc = 0
  private closeAcc = 0

  clear(): void {
    this.snowRoom.clear()
    this.snowClose.clear()
    this.smoke.clear()
    this.sparks.clear()
  }

  stepRoom(dt: number, lowPower: boolean): void {
    this.roomAcc += dt * (lowPower ? 9 : 16)
    while (this.roomAcc >= 1) {
      this.roomAcc -= 1
      const pick = Math.floor(Math.random() * 3)
      const spot = SPOTS[pick]
      const o = spot.opening
      const vy = rand(30, 54)
      this.snowRoom.spawn({
        kind: 'snow',
        x: o.x + rand(0, o.w),
        y: o.y + rand(0, 14),
        vx: rand(-6, 8),
        vy,
        size: rand(1.1, 2.4),
        life: (o.h * 0.9) / vy,
        color: 'rgba(255, 255, 255, 0.9)',
        alpha: 0.75,
      })
    }
    this.snowRoom.update(dt)
    this.smoke.update(dt)
    this.sparks.update(dt)
  }

  stepCloseup(dt: number, kind: 'window' | 'door', lowPower: boolean): void {
    this.closeAcc += dt * (lowPower ? 14 : 24)
    while (this.closeAcc >= 1) {
      this.closeAcc -= 1
      let x: number
      let y: number
      let h: number
      if (kind === 'window') {
        const pane = WINDOW_PANES[Math.random() < 0.62 ? 1 : Math.random() < 0.5 ? 0 : 2]
        x = pane.x + rand(0, pane.w)
        y = pane.y + rand(0, 20)
        h = pane.h
      } else {
        x = GLASS_DOOR.x + rand(0, GLASS_DOOR.w)
        y = GLASS_DOOR.y + rand(0, 20)
        h = GLASS_DOOR.h
      }
      const vy = rand(34, 78)
      this.snowClose.spawn({
        kind: 'snow',
        x,
        y,
        vx: rand(-10, 12),
        vy,
        size: rand(1.6, 4.2),
        life: h / vy + 0.4,
        color: 'rgba(255, 255, 255, 0.95)',
        alpha: 0.85,
      })
    }
    this.snowClose.update(dt)
    this.smoke.update(dt)
    this.sparks.update(dt)
  }

  puff(x: number, y: number): void {
    for (let i = 0; i < 6; i++) {
      this.smoke.spawn({
        kind: 'smoke',
        x: x + rand(-4, 4),
        y: y + rand(-3, 3),
        vx: rand(-14, 14),
        vy: rand(-62, -34),
        ay: -10,
        size: rand(6, 10),
        life: rand(0.9, 1.5),
        color: 'rgba(168, 168, 176, 0.55)',
        alpha: 0.55,
      })
    }
  }

  spark(x: number, y: number, count: number, color = '#ffb347'): void {
    for (let i = 0; i < count; i++) {
      const a = rand(-Math.PI, 0)
      const s = rand(30, 110)
      this.sparks.spawn({
        kind: i % 3 === 0 ? 'sparkle' : 'ember',
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        ay: 140,
        size: rand(2, 4.4),
        life: rand(0.5, 1.0),
        color,
      })
    }
  }
}

/* -------------------------------------------------------------- brass bits */

function brassGradient(ctx: CanvasRenderingContext2D, x0: number, x1: number): CanvasGradient {
  const g = ctx.createLinearGradient(x0, 0, x1, 0)
  g.addColorStop(0, '#683d0b')
  g.addColorStop(0.16, '#c58f2c')
  g.addColorStop(0.3, '#ffeaa4')
  g.addColorStop(0.44, '#d8a23d')
  g.addColorStop(0.62, '#96601a')
  g.addColorStop(0.78, '#eac05e')
  g.addColorStop(0.9, '#b17820')
  g.addColorStop(1, '#5b330a')
  return g
}

function drawKnop(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  grad: CanvasGradient,
): void {
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU)
  ctx.fill()
  ctx.strokeStyle = 'rgba(70, 40, 8, 0.7)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.fillStyle = 'rgba(255, 244, 200, 0.55)'
  ctx.beginPath()
  ctx.ellipse(x - rx * 0.25, y - ry * 0.35, rx * 0.4, ry * 0.22, -0.3, 0, TAU)
  ctx.fill()
}

function drawPlinthStep(
  ctx: CanvasRenderingContext2D,
  w: number,
  yBottom: number,
  h: number,
  grad: CanvasGradient,
): void {
  const top = yBottom - h
  // Octagonal front: flat centre facet plus two chamfered facets.
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.moveTo(-w / 2 + 6, yBottom)
  ctx.lineTo(w / 2 - 6, yBottom)
  ctx.lineTo(w / 2, yBottom - h * 0.5)
  ctx.lineTo(w / 2 - 3, top)
  ctx.lineTo(-w / 2 + 3, top)
  ctx.lineTo(-w / 2, yBottom - h * 0.5)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = 'rgba(64, 36, 6, 0.75)'
  ctx.lineWidth = 1.4
  ctx.stroke()
  ctx.strokeStyle = 'rgba(64, 36, 6, 0.4)'
  ctx.beginPath()
  ctx.moveTo(-w * 0.26, top + 1)
  ctx.lineTo(-w * 0.26, yBottom - 1)
  ctx.moveTo(w * 0.26, top + 1)
  ctx.lineTo(w * 0.26, yBottom - 1)
  ctx.stroke()
  // Lit top face.
  ctx.fillStyle = 'rgba(255, 238, 170, 0.5)'
  ctx.beginPath()
  ctx.ellipse(0, top, w / 2 - 3, 4.5, 0, 0, TAU)
  ctx.fill()
}

export interface StructureOpts {
  time: number
  /** Per slot (0..7 outer cups, 8 = shamash): warm flame reflection 0..1. */
  warm: ArrayLike<number>
  /** Painted heirloom brass Hanukkiah sprite (when loaded). */
  sprite?: HTMLImageElement
  /** Called between the back and front of every cup so the candle sits inside. */
  candle?: (slot: number, x: number, rimY: number) => void
}

/**
 * Heirloom brass Hanukkiah in local coordinates: origin = bottom centre of the plinth,
 * y up is negative. Eight strictly level outer cups and a taller centred shamash cup.
 */
export function drawMenorahStructure(ctx: CanvasRenderingContext2D, o: StructureOpts): void {
  if (o.sprite && o.sprite.complete && o.sprite.naturalWidth > 0) {
    ctx.drawImage(
      o.sprite,
      -MENORAH_DRAW_W * 0.5,
      -MENORAH_DRAW_H,
      MENORAH_DRAW_W,
      MENORAH_DRAW_H,
    )
    // Seat candles cleanly inside each painted brass cup with a curved golden front rim overlay.
    const drawSeated = (slot: number, x: number, y: number): void => {
      if (!o.candle) return
      o.candle(slot, x, y)
      ctx.strokeStyle = 'rgba(246, 212, 122, 0.85)'
      ctx.lineWidth = 2.6
      ctx.beginPath()
      ctx.ellipse(x, y + 1, 12, 3.2, 0, 0.15, Math.PI - 0.15)
      ctx.stroke()
      ctx.strokeStyle = 'rgba(92, 56, 14, 0.55)'
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.ellipse(x, y + 3, 12.5, 3.4, 0, 0.2, Math.PI - 0.2)
      ctx.stroke()
    }
    for (let i = 0; i < 8; i++) drawSeated(i, CUP_X[i] - MENORAH_CENTER_X, CUP_DY)
    drawSeated(8, SHAMASH_X - MENORAH_CENTER_X, SHAMASH_DY)

    // Dynamic warm brass reflections from lit flames.
    for (let i = 0; i < 9; i++) {
      const x = i < 8 ? CUP_X[i] - MENORAH_CENTER_X : 0
      const y = i < 8 ? CUP_DY : SHAMASH_DY
      const tw = 0.5 + 0.5 * Math.sin(o.time * 1.4 + i * 1.9)
      drawSpriteGlow(ctx, x - 3, y + 5, 14 + o.warm[i] * 14, 'white', 0.1 + tw * 0.08 + o.warm[i] * 0.28)
    }
    return
  }

  const grad = brassGradient(ctx, -340, 340)
  const stemGrad = brassGradient(ctx, -9, 9)
  const plinthGrad = brassGradient(ctx, -120, 120)

  // Stepped octagonal plinth.
  drawPlinthStep(ctx, 230, 0, 14, plinthGrad)
  drawPlinthStep(ctx, 178, -14, 14, plinthGrad)
  drawPlinthStep(ctx, 124, -28, 14, plinthGrad)

  // Fluted central stem.
  ctx.fillStyle = stemGrad
  ctx.fillRect(-8, SHAMASH_DY + 22, 16, -(SHAMASH_DY + 22) - 42)
  ctx.strokeStyle = 'rgba(70, 40, 8, 0.45)'
  ctx.lineWidth = 1
  for (const fx of [-3, 0, 3]) {
    ctx.beginPath()
    ctx.moveTo(fx, SHAMASH_DY + 24)
    ctx.lineTo(fx, -44)
    ctx.stroke()
  }

  // Sculpted S-curve arms (nested, outermost attaches lowest).
  const attach = [-140, -120, -100, -80]
  ctx.lineCap = 'round'
  for (let k = 0; k < 4; k++) {
    const dx = 45 + 90 * k
    const sy = attach[k]
    const endY = CUP_DY + 22
    const rise = sy - endY
    for (const sgn of [-1, 1]) {
      const path = () => {
        ctx.beginPath()
        ctx.moveTo(0, sy)
        ctx.bezierCurveTo(
          sgn * dx * 0.55,
          sy + 24,
          sgn * dx,
          sy + 16,
          sgn * dx,
          sy - rise * 0.55,
        )
        ctx.lineTo(sgn * dx, endY)
      }
      ctx.strokeStyle = '#4e2c07'
      ctx.lineWidth = 14
      path()
      ctx.stroke()
      ctx.strokeStyle = grad
      ctx.lineWidth = 10.5
      path()
      ctx.stroke()
      ctx.strokeStyle = 'rgba(255, 244, 196, 0.5)'
      ctx.lineWidth = 2.4
      ctx.save()
      ctx.translate(-sgn * 1.8, -1.2)
      path()
      ctx.stroke()
      ctx.restore()
      drawKnop(ctx, sgn * dx, endY - 8 - Math.min(18, rise * 0.2), 7.5, 5.5, grad)
    }
  }

  // Stem knops and vase.
  drawKnop(ctx, 0, -66, 17, 13, stemGrad)
  for (const sy of attach) drawKnop(ctx, 0, sy, 12, 7.5, stemGrad)
  drawKnop(ctx, 0, SHAMASH_DY + 38, 11, 8, stemGrad)

  // Cups (outer first, then the raised shamash).
  for (let i = 0; i < 8; i++) drawCup(ctx, CUP_X[i] - MENORAH_CENTER_X, CUP_DY, i, o)
  drawCup(ctx, SHAMASH_X - MENORAH_CENTER_X, SHAMASH_DY, 8, o)

  // Dynamic specular: soft twinkles that swell with nearby flames.
  for (let i = 0; i < 9; i++) {
    const x = i < 8 ? CUP_X[i] - MENORAH_CENTER_X : 0
    const y = i < 8 ? CUP_DY : SHAMASH_DY
    const tw = 0.5 + 0.5 * Math.sin(o.time * 1.4 + i * 1.9)
    drawSpriteGlow(ctx, x - 5, y + 4, 15 + o.warm[i] * 14, 'white', 0.12 + tw * 0.1 + o.warm[i] * 0.3)
  }
  drawSpriteGlow(ctx, Math.sin(o.time * 0.55) * 90, -35, 30, 'white', 0.14)
}

function drawCup(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  slot: number,
  o: StructureOpts,
): void {
  const g = brassGradient(ctx, x - 20, x + 20)
  // Inner shadowed bowl.
  ctx.fillStyle = '#2a1a08'
  ctx.beginPath()
  ctx.ellipse(x, y, 19, 5.5, 0, 0, TAU)
  ctx.fill()
  o.candle?.(slot, x, y)
  // Front of the goblet covers the candle's foot.
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.moveTo(x - 19, y)
  ctx.bezierCurveTo(x - 19, y + 14, x - 9, y + 16, x - 7, y + 25)
  ctx.lineTo(x + 7, y + 25)
  ctx.bezierCurveTo(x + 9, y + 16, x + 19, y + 14, x + 19, y)
  ctx.ellipse(x, y, 19, 5.5, 0, 0, Math.PI)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = 'rgba(66, 38, 6, 0.8)'
  ctx.lineWidth = 1.3
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255, 240, 180, 0.7)'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.ellipse(x, y, 19, 5.5, 0, 0.2, Math.PI - 0.2)
  ctx.stroke()
  drawKnop(ctx, x, y + 26, 10, 3.6, g)
}

/* ----------------------------------------------------------------- candles */

const CANDLE_SPRITE_W = 24
const CANDLE_SPRITE_H = 108
const CANDLE_SPRITE_LEFT = -12
const CANDLE_SPRITE_TOP = -12
const candleSpriteCache = new Map<string, OffscreenCache>()

function paintCandle(
  ctx: CanvasRenderingContext2D,
  x: number,
  top: number,
  hex: string,
  wickLit: boolean,
): void {
  const halfW = 7.5
  const g = ctx.createLinearGradient(x - halfW, 0, x + halfW, 0)
  g.addColorStop(0, shade(hex, -0.32))
  g.addColorStop(0.3, hex)
  g.addColorStop(0.45, shade(hex, 0.3))
  g.addColorStop(0.75, hex)
  g.addColorStop(1, shade(hex, -0.38))
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.rect(x - halfW, top, halfW * 2, CANDLE_H + 3)
  ctx.fill()
  // Soft storybook ink contour matching painted watercolor props
  ctx.strokeStyle = 'rgba(66, 40, 22, 0.42)'
  ctx.lineWidth = 1.1
  ctx.strokeRect(x - halfW, top, halfW * 2, CANDLE_H + 3)
  // Wax cap.
  ctx.fillStyle = shade(hex, 0.38)
  ctx.beginPath()
  ctx.ellipse(x, top, halfW, 2.6, 0, 0, TAU)
  ctx.fill()
  ctx.fillStyle = shade(hex, wickLit ? 0.58 : 0.12)
  ctx.beginPath()
  ctx.ellipse(x, top, halfW * 0.65, 1.6, 0, 0, TAU)
  ctx.fill()
  // Glossy, dripless highlight.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.38)'
  roundRectPath(ctx, x - 4.6, top + 6, 2.3, CANDLE_H - 22, 1.2)
  ctx.fill()
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)'
  roundRectPath(ctx, x + 2.4, top + 10, 1.3, CANDLE_H - 32, 0.7)
  ctx.fill()
  // Braided cotton wick.
  const wl = -WICK_DY - CANDLE_H
  ctx.fillStyle = wickLit ? '#2b1d14' : '#ece0c2'
  ctx.fillRect(x - 1.2, top - wl, 2.4, wl)
  ctx.strokeStyle = wickLit ? 'rgba(255, 150, 60, 0.6)' : 'rgba(120, 96, 60, 0.75)'
  ctx.lineWidth = 0.85
  ctx.beginPath()
  for (let i = 0; i < 3; i++) {
    const yy = top - wl + 1.2 + i * 2.5
    ctx.moveTo(x - 1.2, yy)
    ctx.lineTo(x + 1.2, yy + 1.6)
  }
  ctx.stroke()
}

function getCandleSprite(hex: string, wickLit: boolean): OffscreenCache {
  const key = `${hex}|${wickLit ? 1 : 0}`
  const cached = candleSpriteCache.get(key)
  if (cached) return cached
  const sprite = createOffscreenCache(
    CANDLE_SPRITE_W,
    CANDLE_SPRITE_H,
    (c) => {
      c.translate(-CANDLE_SPRITE_LEFT, -CANDLE_SPRITE_TOP)
      paintCandle(c, 0, 0, hex, wickLit)
    },
    2,
  )
  candleSpriteCache.set(key, sprite)
  return sprite
}

export function drawCandle(
  ctx: CanvasRenderingContext2D,
  x: number,
  rimY: number,
  colorIdx: number,
  wickLit: boolean,
): void {
  const hex = CANDLE_COLORS[colorIdx % CANDLE_COLORS.length]
  const top = rimY - CANDLE_H
  const sprite = getCandleSprite(hex, wickLit)
  ctx.drawImage(
    sprite.canvas,
    x + CANDLE_SPRITE_LEFT,
    top + CANDLE_SPRITE_TOP,
    CANDLE_SPRITE_W,
    CANDLE_SPRITE_H,
  )
}

function drawEmberRing(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  strength: number,
): void {
  if (strength <= 0.02) return
  const pulse = 0.5 + 0.5 * Math.sin(time * 5)
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = strength
  const r = 25 + pulse * 5
  ctx.strokeStyle = 'rgba(255, 120, 40, 0.28)'
  ctx.lineWidth = 9
  ctx.beginPath()
  ctx.arc(x, y - 4, r, 0, TAU)
  ctx.stroke()
  ctx.strokeStyle = `rgba(255, 190, 90, ${0.55 + pulse * 0.3})`
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(x, y - 4, r, 0, TAU)
  ctx.stroke()
  for (let i = 0; i < 6; i++) {
    const a = time * 1.6 + (i * TAU) / 6
    ctx.fillStyle = 'rgba(255, 214, 120, 0.9)'
    ctx.beginPath()
    ctx.arc(x + Math.cos(a) * r, y - 4 + Math.sin(a) * r, 2.2, 0, TAU)
    ctx.fill()
  }
  ctx.restore()
}

/* ------------------------------------------------------------------- room */

export interface RoomRender {
  /** 0 = daylight room, 1 = warm night room. */
  nightMix: number
  /** Eased camera zoom progress, 0..1 (1.0x -> 2.35x). */
  zoom: number
  focus: Pt
  menorah: { x: number; y: number; scale: number; held: boolean }
  placed: SpotId | null
}

const ZERO_WARM: readonly number[] = [0, 0, 0, 0, 0, 0, 0, 0, 0]
const warmBuf = new Float32Array(9)

export function drawMezuzah(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  sprite?: HTMLImageElement,
): void {
  if (sprite && sprite.complete && sprite.naturalWidth > 0) {
    const dh = 46 * scale
    const dw = dh * (sprite.naturalWidth / sprite.naturalHeight)
    ctx.save()
    ctx.translate(x, y)
    ctx.drawImage(sprite, -dw * 0.5, -dh * 0.5, dw, dh)
    ctx.restore()
    return
  }
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(0.22) // top leans in toward the doorway
  ctx.scale(scale, scale)
  // Contact shadow.
  ctx.fillStyle = 'rgba(40, 24, 10, 0.3)'
  roundRectPath(ctx, -3.5, -15, 9, 32, 3)
  ctx.fill()
  const g = ctx.createLinearGradient(-5, 0, 5, 0)
  g.addColorStop(0, '#8d5f1c')
  g.addColorStop(0.4, '#f0cf78')
  g.addColorStop(1, '#8a5a18')
  ctx.fillStyle = g
  roundRectPath(ctx, -5, -17, 9, 33, 3)
  ctx.fill()
  ctx.strokeStyle = 'rgba(70, 40, 8, 0.75)'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.fillStyle = 'rgba(90, 52, 12, 0.7)'
  ctx.fillRect(-2.6, -9, 4.4, 1.1)
  ctx.fillRect(-2.6, -4, 4.4, 1.1)
  ctx.fillRect(-2.6, 1, 4.4, 1.1)
  ctx.fillStyle = 'rgba(255, 244, 200, 0.7)'
  ctx.fillRect(-3.6, -14, 1.2, 26)
  ctx.restore()
}

export function drawStool(
  ctx: CanvasRenderingContext2D,
  x: number,
  topY: number,
  scale: number,
  wood = '#a8723a',
  sprite?: HTMLImageElement,
): void {
  if (sprite && sprite.complete && sprite.naturalWidth > 0) {
    const dh = 52 * scale
    const dw = dh * (sprite.naturalWidth / sprite.naturalHeight)
    ctx.save()
    ctx.translate(x, topY)
    ctx.fillStyle = 'rgba(30, 20, 14, 0.28)'
    ctx.beginPath()
    ctx.ellipse(0, dh - 2, dw * 0.48, 5 * scale, 0, 0, TAU)
    ctx.fill()
    ctx.drawImage(sprite, -dw * 0.5, -2, dw, dh)
    ctx.restore()
    return
  }
  ctx.save()
  ctx.translate(x, topY)
  ctx.scale(scale, scale)
  ctx.fillStyle = 'rgba(30, 20, 14, 0.28)'
  ctx.beginPath()
  ctx.ellipse(0, 40, 36, 5, 0, 0, TAU)
  ctx.fill()
  ctx.strokeStyle = shade(wood, -0.35)
  ctx.lineWidth = 5
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-26, 8)
  ctx.lineTo(-31, 40)
  ctx.moveTo(26, 8)
  ctx.lineTo(31, 40)
  ctx.moveTo(-14, 8)
  ctx.lineTo(-16, 36)
  ctx.moveTo(14, 8)
  ctx.lineTo(16, 36)
  ctx.stroke()
  const g = ctx.createLinearGradient(0, 0, 0, 10)
  g.addColorStop(0, shade(wood, 0.3))
  g.addColorStop(1, shade(wood, -0.15))
  ctx.fillStyle = g
  roundRectPath(ctx, -36, 0, 72, 10, 3)
  ctx.fill()
  ctx.strokeStyle = shade(wood, -0.45)
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255, 236, 190, 0.45)'
  ctx.beginPath()
  ctx.moveTo(-32, 1.6)
  ctx.lineTo(32, 1.6)
  ctx.stroke()
  ctx.restore()
}

function drawRoomMenorah(
  ctx: CanvasRenderingContext2D,
  m: RoomRender['menorah'],
  time: number,
  nightMix: number,
  idle: boolean,
  sprite?: HTMLImageElement,
): void {
  const breathe = 0.5 + 0.5 * Math.sin(time * 1.8)
  if (m.held) {
    drawSpriteGlow(ctx, m.x, m.y - 40 * m.scale * 3, 120 * m.scale * 3, 'gold', 0.55)
  } else if (idle) {
    drawSpriteGlow(ctx, m.x, m.y - 50, 92, 'gold', 0.12 + breathe * 0.12)
  }
  // Contact shadow hugging the octagonal brass plinth.
  ctx.fillStyle = 'rgba(30, 18, 10, 0.34)'
  ctx.beginPath()
  ctx.ellipse(m.x, m.y + 1, 64 * m.scale, 10 * m.scale, 0, 0, TAU)
  ctx.fill()
  ctx.save()
  ctx.translate(m.x, m.y)
  ctx.scale(m.scale, m.scale)
  drawMenorahStructure(ctx, { time: time + breathe, warm: ZERO_WARM, sprite })
  ctx.restore()
  if (nightMix > 0.05) drawSpriteGlow(ctx, m.x, m.y - 40, 70, 'amber', 0.2 * nightMix)
}

export function drawRoomScene(
  ctx: CanvasRenderingContext2D,
  bounds: WorldBounds,
  images: ArtImages,
  r: RoomRender,
  fx: HanukkahFx,
  time: number,
): void {
  ctx.save()
  const z = lerp(1, 2.35, r.zoom)
  const fxp = lerp(640, r.focus.x, r.zoom)
  const fyp = lerp(360, r.focus.y, r.zoom)
  ctx.translate(640, 360)
  ctx.scale(z, z)
  ctx.translate(-fxp, -fyp)

  if (images.room) drawBackdrop(ctx, images.room, bounds)
  if (images.roomNight && r.nightMix > 0.003) {
    drawBackdrop(ctx, images.roomNight, bounds, { alpha: r.nightMix })
  }

  // Warm hearth light pooling on the floor, rising as the evening deepens.
  const flick = 0.92 + 0.08 * Math.sin(time * 3.1) + 0.04 * Math.sin(time * 7.3)
  drawSpriteGlow(ctx, 1040, 560, 360, 'amber', (0.1 + 0.16 * r.nightMix) * flick)
  drawSpriteGlow(ctx, 360, 600, 300, 'amber', (0.05 + 0.1 * r.nightMix) * flick)

  // Frost-kissed snow, strictly inside the two arched windows and the doorway.
  ctx.save()
  ctx.beginPath()
  archPath(ctx, SPOT_BY_ID.windowA.opening)
  archPath(ctx, SPOT_BY_ID.windowB.opening)
  ctx.rect(566, 218, 112, 332)
  ctx.clip()
  fx.snowRoom.draw(ctx, time)
  ctx.restore()

  // Mezuzah on the doorway jamb that is the entrant's right (viewer's left).
  drawMezuzah(ctx, MEZUZAH_ROOM.x, MEZUZAH_ROOM.y, 0.84, images.mezuzah)
  // Porch stool just outside the threshold.
  drawStool(ctx, STOOL_ROOM.x, STOOL_ROOM.y, 0.85, '#a8723a', images.stool)

  const idle = r.placed === null && !r.menorah.held
  drawRoomMenorah(ctx, r.menorah, time, r.nightMix, idle, images.menorah)

  ctx.restore()
}

export function roomMenorahStart(): { x: number; y: number; scale: number } {
  return { x: MENORAH_START.x, y: MENORAH_START.y, scale: MENORAH_ROOM_SCALE }
}

/* ---------------------------------------------------------------- closeup */

export type HeldItem =
  | { kind: 'candle'; color: number; x: number; y: number }
  | { kind: 'match'; x: number; y: number; lit: boolean; flame: number }
  | { kind: 'shamash'; x: number; y: number }

export interface CloseupRender {
  spot: SpotId
  night: number
  phase: GamePhase
  /** 0..7 outer cups, 8 = shamash; value = colour index or null. */
  slots: readonly (number | null)[]
  /** 0..1 seat animation per slot. */
  seat: readonly number[]
  /** 0..1 flame growth per slot. */
  flame: readonly number[]
  litMix: number
  celebrate: number
  held: HeldItem | null
  matchSlide: number
  emberTarget: Pt | null
  emberStrength: number
  shakeX: number
  neighbors: number
  alpha: number
}

export function drawCloseupScene(
  ctx: CanvasRenderingContext2D,
  bounds: WorldBounds,
  images: ArtImages,
  r: CloseupRender,
  fx: HanukkahFx,
  time: number,
): void {
  const kind = closeupKind(r.spot)
  const img = kind === 'window' ? images.closeupWindow : images.closeupDoor
  const layout = closeupLayout(r.spot)
  const shamashHeld = r.held?.kind === 'shamash'

  ctx.save()
  ctx.globalAlpha = clamp(r.alpha, 0, 1)
  if (img) drawBackdrop(ctx, img, bounds)

  // Outside the glass / doorway: snow, warm reflection, neighbours.
  ctx.save()
  ctx.beginPath()
  if (kind === 'window') {
    for (const p of WINDOW_PANES) ctx.rect(p.x, p.y, p.w, p.h)
  } else {
    ctx.rect(GLASS_DOOR.x, GLASS_DOOR.y, GLASS_DOOR.w, GLASS_DOOR.h)
  }
  ctx.clip()
  if (r.neighbors > 0.001) drawNeighbors(ctx, kind, r.neighbors, time, layout.shamashWick, images)
  fx.snowClose.draw(ctx, time)
  if (r.litMix > 0.01) {
    const cx = layout.base.x
    drawSpriteGlow(ctx, cx, layout.base.y - 250, 520, 'amber', 0.2 * r.litMix, true)
    ctx.fillStyle = `rgba(255, 190, 110, ${0.07 * r.litMix})`
    ctx.fillRect(0, 0, 1280, 720)
  }
  ctx.restore()

  if (kind === 'door') drawMezuzah(ctx, MEZUZAH_CLOSEUP.x, MEZUZAH_CLOSEUP.y, 1.75, images.mezuzah)

  // Evening hush grows as the flames take over.
  ctx.fillStyle = `rgba(16, 10, 34, ${0.1 + 0.3 * r.litMix})`
  ctx.fillRect(bounds.minX, bounds.minY, bounds.width, bounds.height)

  // Sill / stool warmth + contact shadow hugging the octagonal brass plinth.
  const bx = layout.base.x + r.shakeX
  const by = layout.base.y
  drawSpriteGlow(ctx, bx, by - 6, 250, 'amber', 0.26 * r.litMix)
  ctx.fillStyle = 'rgba(28, 16, 8, 0.36)'
  ctx.beginPath()
  ctx.ellipse(bx, by + 2, 64, 11, 0, 0, TAU)
  ctx.fill()
  ctx.fillStyle = 'rgba(28, 16, 8, 0.2)'
  ctx.beginPath()
  ctx.ellipse(bx + 3, by + 4, 82, 15, 0, 0, TAU)
  ctx.fill()

  // The Hanukkiah, with seated candles.
  const warmK = 0.6 + 0.4 * r.celebrate
  for (let i = 0; i < 9; i++) warmBuf[i] = r.flame[i] * warmK
  ctx.save()
  ctx.translate(bx, by)
  drawMenorahStructure(ctx, {
    time,
    warm: warmBuf,
    sprite: images.menorah,
    candle: (slot, x, rimY) => {
      const color = r.slots[slot]
      if (color === null || color === undefined) return
      if (slot === 8 && shamashHeld) return
      const s = easeOutBack(clamp(r.seat[slot] ?? 1, 0, 1))
      const dy = (1 - s) * -16
      drawCandle(ctx, x, rimY + dy, color, r.flame[slot] > 0.05)
    },
  })
  ctx.restore()

  // Flames, golden halos and warm shimmer.
  const shimmer = 1 + r.celebrate * 0.45 * (0.7 + 0.3 * Math.sin(time * 6))
  for (let slot = 0; slot < 9; slot++) {
    const g = r.flame[slot]
    if (g < 0.02) continue
    if (slot === 8 && shamashHeld) continue
    const w = slot < 8 ? layout.wicks[slot] : layout.shamashWick
    const s = easeOutBack(clamp(g, 0, 1))
    drawCandleFlame(ctx, w.x + r.shakeX, w.y + 2, time, {
      scale: (0.25 + 0.95 * s) * (slot === 8 ? 1.08 : 1) * (1 + r.celebrate * 0.12),
      lean: Math.sin(time * 1.1 + slot * 1.3) * 0.12,
      intensity: g * shimmer,
      seed: slot * 1.7,
      haloRadius: 64 * (0.3 + 0.7 * s) * shimmer,
    })
    drawSpriteGlow(ctx, w.x + r.shakeX, w.y - 14, 120 * g * shimmer, 'gold', 0.3 * g)
  }

  fx.smoke.draw(ctx, time)
  fx.sparks.draw(ctx, time)

  // Matchbox and tray.
  drawMatchbox(
    ctx,
    r.matchSlide,
    r.phase === 'light' ? 1 : 0.72,
    time,
    r.phase === 'light' && r.held === null && r.flame[8] < 0.5,
    images.matchbox,
  )
  drawTray(
    ctx,
    r.phase === 'candles' ? 1 : 0.78,
    time,
    r.phase === 'candles' && r.held === null,
    images.tray,
  )

  // Gentle invite glow on the lit shamash when waiting to be lifted.
  if (r.phase === 'light' && r.held === null && r.flame[8] >= 0.5) {
    drawSpriteGlow(
      ctx,
      layout.shamashCup.x + r.shakeX,
      layout.shamashCup.y - 48,
      86,
      'gold',
      0.14 + 0.1 * Math.sin(time * 3.5),
    )
  }

  // Ember ring cues.
  if (r.emberTarget) drawEmberRing(ctx, r.emberTarget.x, r.emberTarget.y, time, r.emberStrength)

  // Held item rides above everything.
  if (r.held) drawHeld(ctx, r, time, r.flame[8])
  ctx.restore()
}

function drawHeld(
  ctx: CanvasRenderingContext2D,
  r: CloseupRender,
  time: number,
  shamashFlame: number,
): void {
  const h = r.held
  if (!h) return
  if (h.kind === 'candle') {
    drawSpriteGlow(ctx, h.x, h.y - 40, 70, 'white', 0.18)
    ctx.fillStyle = 'rgba(20, 12, 8, 0.25)'
    ctx.beginPath()
    ctx.ellipse(h.x + 8, h.y + 22, 16, 4, 0, 0, TAU)
    ctx.fill()
    drawCandle(ctx, h.x, h.y + 10, h.color, false)
  } else if (h.kind === 'shamash') {
    const color = r.slots[8] ?? 0
    ctx.fillStyle = 'rgba(20, 12, 8, 0.25)'
    ctx.beginPath()
    ctx.ellipse(h.x + 8, h.y + 22, 16, 4, 0, 0, TAU)
    ctx.fill()
    drawCandle(ctx, h.x, h.y + 10, color, true)
    const wy = h.y + 10 + WICK_DY
    const g = clamp(shamashFlame, 0.4, 1)
    drawCandleFlame(ctx, h.x, wy + 2, time, {
      scale: 1.1,
      lean: Math.sin(time * 2) * 0.1,
      intensity: g,
      seed: 14,
      haloRadius: 70,
    })
    drawSpriteGlow(ctx, h.x, wy - 14, 110, 'gold', 0.3)
  } else {
    // Match: stick rests diagonally with the head under the fingertip.
    ctx.save()
    ctx.translate(h.x, h.y)
    ctx.rotate(-0.28)
    ctx.fillStyle = 'rgba(20, 12, 8, 0.22)'
    ctx.fillRect(3, 4, 4, 58)
    const g = ctx.createLinearGradient(-2, 0, 2, 0)
    g.addColorStop(0, '#c99a58')
    g.addColorStop(0.5, '#efcf92')
    g.addColorStop(1, '#a8743a')
    ctx.fillStyle = g
    roundRectPath(ctx, -2, 0, 4, 58, 1.5)
    ctx.fill()
    ctx.fillStyle = h.lit ? '#2a1a14' : '#c8332a'
    ctx.beginPath()
    ctx.ellipse(0, 0, 3.8, 5, 0, 0, TAU)
    ctx.fill()
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)'
    ctx.beginPath()
    ctx.ellipse(-1.2, -1.2, 1.1, 1.8, 0, 0, TAU)
    ctx.fill()
    ctx.restore()
    if (h.lit) {
      drawCandleFlame(ctx, h.x + 0.6, h.y - 4, time, {
        scale: 0.55 * clamp(h.flame, 0.3, 1),
        lean: 0.12,
        intensity: 0.9,
        seed: 3,
        haloRadius: 40,
      })
    }
  }
}

/* ---------------------------------------------------------- matchbox / tray */

function drawMatchbox(
  ctx: CanvasRenderingContext2D,
  slide: number,
  alpha: number,
  time: number,
  idle: boolean,
  sprite?: HTMLImageElement,
): void {
  const { x, y, w, h } = MATCHBOX
  ctx.save()
  ctx.globalAlpha *= alpha
  if (idle) {
    drawSpriteGlow(ctx, x + w * 0.5, y + h * 0.5, 118, 'gold', 0.2 + 0.12 * Math.sin(time * 4))
  }
  if (sprite && sprite.complete && sprite.naturalWidth > 0) {
    ctx.fillStyle = 'rgba(26, 16, 8, 0.34)'
    ctx.beginPath()
    ctx.ellipse(x + w * 0.5, y + h * 0.86, w * 0.46, 14, 0, 0, TAU)
    ctx.fill()
    const lift = slide * 6
    ctx.drawImage(sprite, x, y - lift, w, h)
    ctx.restore()
    return
  }
  ctx.fillStyle = 'rgba(26, 16, 8, 0.38)'
  roundRectPath(ctx, x + 4, y + 7, w, h, 8)
  ctx.fill()

  // Sliding inner tray with a row of matches.
  const out = slide * 44
  const tx = x + 8 - out
  ctx.fillStyle = '#d9b27a'
  roundRectPath(ctx, tx, y + 6, w * 0.72, h - 12, 5)
  ctx.fill()
  ctx.strokeStyle = '#7a5226'
  ctx.lineWidth = 1.4
  ctx.stroke()
  for (let i = 0; i < 5; i++) {
    const my = y + 14 + i * 7.6
    ctx.fillStyle = '#e9c98a'
    ctx.fillRect(tx + 14, my, w * 0.5, 3.1)
    ctx.fillStyle = '#c63a2c'
    ctx.beginPath()
    ctx.ellipse(tx + 14, my + 1.5, 4, 2.7, 0, 0, TAU)
    ctx.fill()
  }

  // Cedar sleeve.
  const g = ctx.createLinearGradient(0, y, 0, y + h)
  g.addColorStop(0, '#c98d54')
  g.addColorStop(0.5, '#a96d38')
  g.addColorStop(1, '#7c4a24')
  ctx.fillStyle = g
  roundRectPath(ctx, x + 36 - out * 0, y, w - 36, h, 8)
  ctx.fill()
  ctx.strokeStyle = '#4e2c12'
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.strokeStyle = 'rgba(70, 38, 14, 0.38)'
  ctx.lineWidth = 1
  for (let i = 1; i < 6; i++) {
    ctx.beginPath()
    ctx.moveTo(x + 44, y + i * 9.4)
    ctx.bezierCurveTo(x + 80, y + i * 9.4 - 3, x + 120, y + i * 9.4 + 3, x + w - 8, y + i * 9.4)
    ctx.stroke()
  }
  // Striker strip.
  const sx = x + w - 62
  ctx.fillStyle = '#4a2a1c'
  roundRectPath(ctx, sx, y + 9, 50, h - 18, 4)
  ctx.fill()
  ctx.fillStyle = 'rgba(214, 160, 110, 0.55)'
  for (let i = 0; i < 26; i++) {
    ctx.fillRect(sx + 3 + ((i * 17) % 44), y + 12 + ((i * 11) % (h - 26)), 1.6, 1.4)
  }
  // Illustrated flame emblem on the lid.
  const ex = x + 82
  const ey = y + h * 0.52
  ctx.fillStyle = '#f2a33a'
  ctx.beginPath()
  ctx.moveTo(ex, ey + 14)
  ctx.bezierCurveTo(ex - 14, ey + 6, ex - 9, ey - 8, ex, ey - 18)
  ctx.bezierCurveTo(ex + 9, ey - 8, ex + 14, ey + 6, ex, ey + 14)
  ctx.fill()
  ctx.fillStyle = '#fff0b0'
  ctx.beginPath()
  ctx.ellipse(ex, ey + 6, 4, 7, 0, 0, TAU)
  ctx.fill()
  ctx.restore()
}

function drawTray(
  ctx: CanvasRenderingContext2D,
  alpha: number,
  time: number,
  idle: boolean,
  sprite?: HTMLImageElement,
): void {
  const { x, y, w, h } = TRAY
  ctx.save()
  ctx.globalAlpha *= alpha
  if (sprite && sprite.complete && sprite.naturalWidth > 0) {
    const drawW = 320
    const drawH = Math.round(drawW / (sprite.naturalWidth / sprite.naturalHeight))
    const dx = x + (w - drawW) * 0.5
    const dy = y + h - drawH + 4
    ctx.fillStyle = 'rgba(26, 16, 8, 0.34)'
    ctx.beginPath()
    ctx.ellipse(x + w * 0.5, y + h + 1, drawW * 0.46, 12, 0, 0, TAU)
    ctx.fill()
    if (idle) {
      drawSpriteGlow(ctx, x + w * 0.5, y + h * 0.35, 150, 'gold', 0.12 + 0.08 * Math.sin(time * 3))
    }
    ctx.drawImage(sprite, dx, dy, drawW, drawH)
    ctx.restore()
    return
  }
  ctx.fillStyle = 'rgba(26, 16, 8, 0.38)'
  roundRectPath(ctx, x + 4, y + 8, w, h, 12)
  ctx.fill()
  const g = ctx.createLinearGradient(0, y, 0, y + h)
  g.addColorStop(0, '#b97f46')
  g.addColorStop(0.45, '#9a6234')
  g.addColorStop(1, '#6c3f1d')
  ctx.fillStyle = g
  roundRectPath(ctx, x, y, w, h, 12)
  ctx.fill()
  ctx.strokeStyle = '#432412'
  ctx.lineWidth = 2.4
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255, 224, 170, 0.45)'
  ctx.lineWidth = 1.6
  roundRectPath(ctx, x + 3, y + 3, w - 6, h - 6, 10)
  ctx.stroke()

  const wellW = w / TRAY.wells
  for (let i = 0; i < TRAY.wells; i++) {
    const c = trayWellCenter(i)
    const hex = CANDLE_COLORS[i]
    if (idle) {
      drawSpriteGlow(ctx, c.x, c.y - 24, 34, 'white', 0.08 + 0.06 * Math.sin(time * 3 + i * 0.7))
    }
    // Carved well.
    ctx.fillStyle = '#3b210f'
    ctx.beginPath()
    ctx.ellipse(c.x, c.y + 8, wellW * 0.44, 10, 0, 0, TAU)
    ctx.fill()
    // Candle standing in the well.
    const cg = ctx.createLinearGradient(c.x - 8, 0, c.x + 8, 0)
    cg.addColorStop(0, shade(hex, -0.32))
    cg.addColorStop(0.35, hex)
    cg.addColorStop(0.5, shade(hex, 0.3))
    cg.addColorStop(1, shade(hex, -0.38))
    ctx.fillStyle = cg
    ctx.fillRect(c.x - 8, c.y - 50, 16, 62)
    ctx.fillStyle = shade(hex, 0.4)
    ctx.beginPath()
    ctx.ellipse(c.x, c.y - 50, 8, 2.6, 0, 0, TAU)
    ctx.fill()
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)'
    ctx.fillRect(c.x - 5, c.y - 44, 2.2, 40)
    ctx.fillStyle = '#ece0c2'
    ctx.fillRect(c.x - 0.9, c.y - 57, 1.8, 7)
    // Well front lip.
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.ellipse(c.x, c.y + 8, wellW * 0.44, 10, 0, 0, Math.PI)
    ctx.fill()
    ctx.strokeStyle = '#432412'
    ctx.lineWidth = 1.4
    ctx.stroke()
  }
  ctx.restore()
}

/* -------------------------------------------------------------- neighbours */

const COATS = ['#8a3d3d', '#2f6a86', '#6a54a0', '#3f7352', '#b0662c', '#9a3f6c', '#4c5f9a', '#7a6a2c']
const SKINS = ['#f2cba2', '#e4b286', '#c98d62', '#f5d6b4']

interface Neighbor {
  x: number
  h: number
  delay: number
  from: number
  child: boolean
}

const NEIGHBORS_WINDOW: readonly Neighbor[] = [
  { x: 262, h: 112, delay: 0.0, from: -50, child: false },
  { x: 320, h: 70, delay: 0.1, from: -50, child: true },
  { x: 470, h: 120, delay: 0.2, from: -60, child: false },
  { x: 548, h: 74, delay: 0.3, from: -50, child: true },
  { x: 740, h: 124, delay: 0.15, from: 60, child: false },
  { x: 810, h: 78, delay: 0.35, from: 50, child: true },
  { x: 998, h: 112, delay: 0.05, from: 50, child: false },
  { x: 1038, h: 68, delay: 0.25, from: 50, child: true },
]

const NEIGHBORS_DOOR: readonly Neighbor[] = [
  { x: 175, h: 146, delay: 0.0, from: -60, child: false },
  { x: 252, h: 90, delay: 0.1, from: -60, child: true },
  { x: 356, h: 152, delay: 0.2, from: -60, child: false },
  { x: 448, h: 94, delay: 0.3, from: -50, child: true },
  { x: 548, h: 148, delay: 0.15, from: 60, child: false },
  { x: 632, h: 92, delay: 0.35, from: 60, child: true },
]

function drawNeighbors(
  ctx: CanvasRenderingContext2D,
  kind: 'window' | 'door',
  progress: number,
  time: number,
  target: Pt,
  images: ArtImages,
): void {
  const list = kind === 'window' ? NEIGHBORS_WINDOW : NEIGHBORS_DOOR
  const footY = kind === 'window' ? 508 : 505
  for (let i = 0; i < list.length; i++) {
    const n = list[i]
    const t = clamp((progress - n.delay) / 0.45, 0, 1)
    if (t <= 0) continue
    const e = easeOutCubic(t)
    const bob = t < 1 ? Math.abs(Math.sin(time * 9 + i)) * 3 : Math.sin(time * 2.6 + i * 1.7) * 1.2
    const sprite = n.child
      ? i % 2 === 0
        ? images.neighborBoy
        : images.neighborGirl
      : i % 2 === 0
        ? images.neighborDad
        : images.neighborMom
    drawNeighbor(ctx, n.x + n.from * (1 - e), footY - bob, n.h, i, n.child, e, time, target, sprite)
  }
}

function drawNeighbor(
  ctx: CanvasRenderingContext2D,
  x: number,
  footY: number,
  h: number,
  idx: number,
  child: boolean,
  alpha: number,
  time: number,
  target: Pt,
  sprite?: HTMLImageElement,
): void {
  const dir = target.x >= x ? 1 : -1
  if (sprite && sprite.complete && sprite.naturalWidth > 0) {
    const dh = h * 1.15
    const dw = dh * (sprite.naturalWidth / sprite.naturalHeight)
    ctx.save()
    ctx.globalAlpha *= alpha
    drawSpriteGlow(ctx, x, footY - dh * 0.55, dh * 0.88, 'amber', 0.16)
    ctx.translate(x, footY)
    // Painted neighbor sprites face slightly right except girl (slightly left); face toward menorah.
    const naturalDir = child && idx % 2 === 1 ? -1 : 1
    if (dir !== naturalDir) ctx.scale(-1, 1)
    ctx.drawImage(sprite, -dw * 0.5, -dh, dw, dh)
    ctx.restore()
    return
  }
  const coat = COATS[idx % COATS.length]
  const skin = SKINS[(idx * 3 + 1) % SKINS.length]
  ctx.save()
  ctx.globalAlpha *= alpha

  // Soft golden light on the family from the flames.
  drawSpriteGlow(ctx, x, footY - h * 0.55, h * 0.9, 'amber', 0.14)

  // Boots / legs.
  ctx.fillStyle = '#2c2220'
  roundRectPath(ctx, x - h * 0.14, footY - h * 0.14, h * 0.12, h * 0.14, 2)
  ctx.fill()
  roundRectPath(ctx, x + h * 0.02, footY - h * 0.14, h * 0.12, h * 0.14, 2)
  ctx.fill()

  // Coat.
  const topY = footY - h * 0.76
  const cg = ctx.createLinearGradient(x - h * 0.22, 0, x + h * 0.22, 0)
  cg.addColorStop(0, shade(coat, 0.18 * (dir === 1 ? -1 : 1) + 0.1))
  cg.addColorStop(1, shade(coat, -0.22))
  ctx.fillStyle = cg
  ctx.beginPath()
  ctx.moveTo(x - h * 0.15, topY)
  ctx.quadraticCurveTo(x, topY - h * 0.06, x + h * 0.15, topY)
  ctx.lineTo(x + h * 0.24, footY - h * 0.1)
  ctx.lineTo(x - h * 0.24, footY - h * 0.1)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = 'rgba(30, 16, 12, 0.5)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  // Coat buttons.
  ctx.fillStyle = 'rgba(255, 230, 160, 0.8)'
  for (let b = 0; b < 3; b++) {
    ctx.beginPath()
    ctx.arc(x, topY + h * (0.12 + b * 0.14), h * 0.013, 0, TAU)
    ctx.fill()
  }

  // Arm pointing toward the nine gleaming flames.
  const sx = x + dir * h * 0.13
  const sy = topY + h * 0.05
  const ang = Math.atan2(target.y - sy, target.x - sx)
  const alen = h * 0.34
  const wave = Math.sin(time * 4 + idx) * 0.05
  const hx = sx + Math.cos(ang + wave) * alen
  const hy = sy + Math.sin(ang + wave) * alen
  ctx.strokeStyle = coat
  ctx.lineWidth = h * 0.085
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(sx, sy)
  ctx.lineTo(hx, hy)
  ctx.stroke()
  ctx.fillStyle = '#efe2c8'
  ctx.beginPath()
  ctx.arc(hx, hy, h * 0.05, 0, TAU)
  ctx.fill()
  // Resting arm.
  ctx.strokeStyle = shade(coat, -0.2)
  ctx.beginPath()
  ctx.moveTo(x - dir * h * 0.14, sy + h * 0.03)
  ctx.lineTo(x - dir * h * 0.2, topY + h * 0.4)
  ctx.stroke()

  // Scarf.
  const headR = h * (child ? 0.15 : 0.115)
  const headY = topY - headR * 0.85
  ctx.fillStyle = '#e7b94c'
  roundRectPath(ctx, x - h * 0.12, topY - h * 0.035, h * 0.24, h * 0.07, h * 0.03)
  ctx.fill()

  // Head with golden-lit smiling face.
  ctx.fillStyle = skin
  ctx.beginPath()
  ctx.arc(x, headY, headR, 0, TAU)
  ctx.fill()
  drawSpriteGlow(ctx, x + dir * headR * 0.2, headY, headR * 2.6, 'gold', 0.34)
  ctx.fillStyle = '#3a2418'
  ctx.beginPath()
  ctx.arc(x + dir * headR * 0.34 - headR * 0.3, headY - headR * 0.12, headR * 0.09, 0, TAU)
  ctx.arc(x + dir * headR * 0.34 + headR * 0.22, headY - headR * 0.12, headR * 0.09, 0, TAU)
  ctx.fill()
  ctx.strokeStyle = '#8f3d2c'
  ctx.lineWidth = Math.max(1, headR * 0.1)
  ctx.beginPath()
  ctx.arc(x + dir * headR * 0.3, headY + headR * 0.12, headR * 0.34, 0.15 * Math.PI, 0.85 * Math.PI)
  ctx.stroke()
  ctx.fillStyle = 'rgba(240, 120, 100, 0.35)'
  ctx.beginPath()
  ctx.arc(x + dir * headR * 0.34 - headR * 0.5, headY + headR * 0.28, headR * 0.16, 0, TAU)
  ctx.arc(x + dir * headR * 0.34 + headR * 0.46, headY + headR * 0.28, headR * 0.16, 0, TAU)
  ctx.fill()

  // Hat: beanie with a pompom for children, brimmed cap for elders.
  ctx.fillStyle = shade(coat, -0.1)
  ctx.beginPath()
  ctx.arc(x, headY - headR * 0.1, headR * 1.05, Math.PI, 0)
  ctx.closePath()
  ctx.fill()
  if (child) {
    ctx.fillStyle = '#f3ead6'
    ctx.beginPath()
    ctx.arc(x, headY - headR * 1.2, headR * 0.28, 0, TAU)
    ctx.fill()
  } else {
    ctx.fillStyle = shade(coat, -0.3)
    roundRectPath(ctx, x - headR * 1.2, headY - headR * 0.18, headR * 2.4, headR * 0.22, headR * 0.1)
    ctx.fill()
  }
  ctx.restore()
}

/* ------------------------------------------------------------- misc export */

export function lerpPt(a: Pt, b: Pt, t: number): Pt {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) }
}

export { easeInOutCubic }
