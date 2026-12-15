import {
  INK_DARK,
  INK_SOFT,
  createOffscreenCache,
  mulberry32,
  roundRectPath,
  softShadow,
} from '../../engine/painter'
import { drawSprite } from '../../engine/assets'
import { drawSpriteGlow, drawSunbeams } from '../../engine/lighting'
import { clamp, easeOutBack, easeOutCubic, lerp, smoothstep } from '../../engine/physics'
import { WORLD_H, WORLD_W, type WorldBounds } from '../../engine/viewport'
import hillsUrl from '../../assets/art/shabbat-hills.webp'
import homesUrl from '../../assets/art/shabbat-homes.webp'
import shulUrl from '../../assets/art/shabbat-shul.webp'
import challahUrl from '../../assets/art/shabbat/challah.webp'
import candlesUrl from '../../assets/art/shabbat/candles.webp'
import kiddushUrl from '../../assets/art/shabbat/kiddush.webp'
import siddurUrl from '../../assets/art/shabbat/siddur.webp'
import walletUrl from '../../assets/art/shabbat/wallet.webp'
import phoneUrl from '../../assets/art/shabbat/phone.webp'
import laptopUrl from '../../assets/art/shabbat/laptop.webp'
import carUrl from '../../assets/art/shabbat/car.webp'
import {
  JUMP_DURATION,
  STUMBLE_DURATION,
  TRACK_LENGTH,
  runnerHeight,
  runnerJumpProgress,
  type CourseFeature,
  type ObstacleId,
  type RewardId,
  type RunnerState,
  type StepEvent,
} from './model'

export { WORLD_W, WORLD_H }

export const ART_SOURCES = {
  hills: hillsUrl,
  homes: homesUrl,
  shul: shulUrl,
  challah: challahUrl,
  candles: candlesUrl,
  kiddush: kiddushUrl,
  siddur: siddurUrl,
  wallet: walletUrl,
  phone: phoneUrl,
  laptop: laptopUrl,
  car: carUrl,
} as const
export type ArtKey = keyof typeof ART_SOURCES
export type ArtImages = Partial<Record<ArtKey, HTMLImageElement>>

export const GROUND_Y = 580
export const PX_PER_UNIT = 11
export const RUNNER_X = 330
/** World pixels of lift at a normalised jump height of 1. */
export const JUMP_PX = 200
const WALL_TOP = 448
const SIDEWALK_Y = 562
const HORIZON_Y = 480
const SHUL_DOOR_OFFSET = 38
const SHUL_H = 470
const DOOR_APPROACH = 1.3

type RGB = readonly [number, number, number]
interface SkyKey {
  t: number
  top: RGB
  mid: RGB
  hor: RGB
}
const SKY_KEYS: readonly SkyKey[] = [
  { t: 0, top: [236, 200, 128], mid: [248, 200, 130], hor: [255, 232, 176] },
  { t: 0.4, top: [214, 140, 112], mid: [246, 158, 108], hor: [255, 204, 140] },
  { t: 0.72, top: [92, 74, 140], mid: [186, 104, 126], hor: [252, 160, 120] },
  { t: 1, top: [22, 34, 92], mid: [60, 56, 128], hor: [146, 92, 140] },
]

function mixRgb(a: RGB, b: RGB, t: number): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
}
function css(c: RGB, a = 1): string {
  return `rgba(${c[0] | 0}, ${c[1] | 0}, ${c[2] | 0}, ${a})`
}
function skyAt(p: number): { top: RGB; mid: RGB; hor: RGB } {
  const t = clamp(p, 0, 1)
  for (let i = 1; i < SKY_KEYS.length; i++) {
    const a = SKY_KEYS[i - 1]
    const b = SKY_KEYS[i]
    if (t <= b.t) {
      const k = (t - a.t) / (b.t - a.t)
      return { top: mixRgb(a.top, b.top, k), mid: mixRgb(a.mid, b.mid, k), hor: mixRgb(a.hor, b.hor, k) }
    }
  }
  const last = SKY_KEYS[SKY_KEYS.length - 1]
  return { top: last.top, mid: last.mid, hor: last.hor }
}

function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color: string, alpha: number): void {
  if (alpha <= 0.01) return
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(x, y - s)
  ctx.quadraticCurveTo(x + s * 0.18, y - s * 0.18, x + s, y)
  ctx.quadraticCurveTo(x + s * 0.18, y + s * 0.18, x, y + s)
  ctx.quadraticCurveTo(x - s * 0.18, y + s * 0.18, x - s, y)
  ctx.quadraticCurveTo(x - s * 0.18, y - s * 0.18, x, y - s)
  ctx.fill()
  ctx.restore()
}

type Strip = { canvas: HTMLCanvasElement; w: number; h: number }

function bakeStrip(img: HTMLImageElement, dh: number, tint: string | null): Strip {
  const w = Math.max(1, Math.round(((img.naturalWidth || img.width) / (img.naturalHeight || img.height)) * dh))
  const cache = createOffscreenCache(w, dh, (c) => {
    c.drawImage(img, 0, 0, w, dh)
    if (tint) {
      c.globalCompositeOperation = 'source-atop'
      c.fillStyle = tint
      c.fillRect(0, 0, w, dh)
    }
  })
  return { canvas: cache.canvas, w, h: dh }
}

interface BakedParallax {
  src: HTMLImageElement
  base: Strip
  warm: Strip
  dusk: Strip
}

function bakeParallax(img: HTMLImageElement, dh: number, warm: string, dusk: string): BakedParallax {
  return { src: img, base: bakeStrip(img, dh, null), warm: bakeStrip(img, dh, warm), dusk: bakeStrip(img, dh, dusk) }
}

function tileStrip(
  ctx: CanvasRenderingContext2D,
  strip: Strip,
  y: number,
  scroll: number,
  bounds: WorldBounds,
  alpha: number,
): void {
  if (alpha <= 0.005) return
  const off = ((scroll % strip.w) + strip.w) % strip.w
  const start = Math.floor((bounds.minX + off) / strip.w) * strip.w - off
  ctx.save()
  ctx.globalAlpha *= alpha
  for (let x = start; x < bounds.maxX; x += strip.w) {
    ctx.drawImage(strip.canvas, Math.round(x), y, strip.w + 1, strip.h)
  }
  ctx.restore()
}

// ---------------------------------------------------------------- tiles

const BALUSTRADE_W = 240
const BALUSTRADE_H = SIDEWALK_Y - WALL_TOP

function paintBalustrade(c: CanvasRenderingContext2D, w: number, h: number): void {
  const stone = '#e9d5aa'
  const shade = '#c9ab78'
  c.lineJoin = 'round'
  c.lineWidth = 2
  c.strokeStyle = INK_SOFT
  const capH = 16
  const baseH = 20
  // Balusters.
  for (let i = 0; i < 6; i++) {
    const cx = 20 + i * 40
    const top = capH + 2
    const bot = h - baseH - 1
    const g = c.createLinearGradient(cx - 10, 0, cx + 10, 0)
    g.addColorStop(0, shade)
    g.addColorStop(0.4, '#f6e7c4')
    g.addColorStop(1, shade)
    c.fillStyle = g
    c.beginPath()
    c.moveTo(cx - 6, top)
    c.lineTo(cx + 6, top)
    c.lineTo(cx + 5, top + 8)
    c.quadraticCurveTo(cx + 12, top + 24, cx + 6, top + 40)
    c.lineTo(cx + 5, top + 50)
    c.quadraticCurveTo(cx + 11, top + 62, cx + 7, bot)
    c.lineTo(cx - 7, bot)
    c.quadraticCurveTo(cx - 11, top + 62, cx - 5, top + 50)
    c.lineTo(cx - 6, top + 40)
    c.quadraticCurveTo(cx - 12, top + 24, cx - 5, top + 8)
    c.closePath()
    c.fill()
    c.stroke()
  }
  // Top & bottom rails.
  c.fillStyle = stone
  roundRectPath(c, -2, 0, w + 4, capH, 4)
  c.fill()
  c.stroke()
  roundRectPath(c, -2, h - baseH, w + 4, baseH, 4)
  c.fill()
  c.stroke()
  c.fillStyle = 'rgba(255,255,255,0.35)'
  c.fillRect(0, 2, w, 3)
  // Pier (half at each edge so the tile wraps).
  for (const px of [0, w]) {
    const g = c.createLinearGradient(px - 18, 0, px + 18, 0)
    g.addColorStop(0, shade)
    g.addColorStop(0.5, '#f1e1b9')
    g.addColorStop(1, shade)
    c.fillStyle = g
    roundRectPath(c, px - 17, -2, 34, h + 2, 3)
    c.fill()
    c.stroke()
    c.fillStyle = stone
    roundRectPath(c, px - 21, 0, 42, 11, 3)
    c.fill()
    c.stroke()
    c.strokeStyle = 'rgba(92,64,48,0.35)'
    for (let y = 28; y < h - 4; y += 22) {
      c.beginPath()
      c.moveTo(px - 17, y)
      c.lineTo(px + 17, y)
      c.stroke()
    }
    c.strokeStyle = INK_SOFT
  }
}

const COBBLE_W = 240
const COBBLE_H = 234

function paintCobbles(c: CanvasRenderingContext2D, w: number, h: number): void {
  const rng = mulberry32(5150)
  c.fillStyle = '#b79b6d'
  c.fillRect(0, 0, w, h)
  const rowH = 26
  const rows = Math.ceil(h / rowH)
  for (let r = 0; r < rows; r++) {
    const widths: number[] = []
    let total = 0
    while (total < w - 30) {
      const sw = 40 + rng() * 26
      widths.push(sw)
      total += sw
    }
    widths.push(w - total)
    const scale = w / widths.reduce((a, b) => a + b, 0)
    let x = 0
    for (const sw0 of widths) {
      const sw = sw0 * scale
      const tone = rng()
      const light = 205 + tone * 26
      c.fillStyle = `rgb(${light | 0}, ${(light - 22) | 0}, ${(light - 62) | 0})`
      roundRectPath(c, x + 1.6, r * rowH + 1.6, sw - 3.2, rowH - 3.2, 6)
      c.fill()
      c.fillStyle = 'rgba(255, 244, 214, 0.38)'
      roundRectPath(c, x + 4, r * rowH + 3, sw - 8, 5, 3)
      c.fill()
      c.fillStyle = 'rgba(96, 66, 40, 0.16)'
      c.fillRect(x + 5, r * rowH + rowH - 7, sw - 10, 3)
      if (rng() > 0.55) {
        c.fillStyle = 'rgba(80, 56, 36, 0.18)'
        c.beginPath()
        c.arc(x + sw * rng(), r * rowH + rowH * 0.5, 1.5 + rng() * 2, 0, Math.PI * 2)
        c.fill()
      }
      x += sw
    }
  }
}

function paintLamp(c: CanvasRenderingContext2D, w: number, h: number): void {
  const cx = w / 2
  c.lineCap = 'round'
  c.lineJoin = 'round'
  c.strokeStyle = '#1f1a24'
  c.fillStyle = '#2d2733'
  c.lineWidth = 2
  // Post.
  roundRectPath(c, cx - 5, 66, 10, h - 66, 3)
  c.fill()
  c.stroke()
  roundRectPath(c, cx - 11, h - 18, 22, 18, 4)
  c.fill()
  c.stroke()
  // Scroll arm.
  c.lineWidth = 3
  c.beginPath()
  c.moveTo(cx, 98)
  c.bezierCurveTo(cx + 18, 98, cx + 20, 80, cx + 8, 74)
  c.stroke()
  // Lantern.
  c.lineWidth = 2
  c.fillStyle = '#2d2733'
  c.beginPath()
  c.moveTo(cx - 17, 30)
  c.lineTo(cx, 12)
  c.lineTo(cx + 17, 30)
  c.closePath()
  c.fill()
  c.stroke()
  const g = c.createLinearGradient(0, 30, 0, 68)
  g.addColorStop(0, '#fff2bd')
  g.addColorStop(1, '#ffc15a')
  c.fillStyle = g
  c.beginPath()
  c.moveTo(cx - 14, 30)
  c.lineTo(cx + 14, 30)
  c.lineTo(cx + 11, 66)
  c.lineTo(cx - 11, 66)
  c.closePath()
  c.fill()
  c.stroke()
  c.fillStyle = '#2d2733'
  roundRectPath(c, cx - 13, 64, 26, 7, 3)
  c.fill()
  c.stroke()
}

const LAMP_W = 56
const LAMP_H = 170
const LAMP_SPACING = 720
const LAMP_FACTOR = 0.9

function paintCone(c: CanvasRenderingContext2D, w: number, h: number): void {
  const g = c.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, 'rgba(255, 214, 120, 0.55)')
  g.addColorStop(1, 'rgba(255, 190, 90, 0)')
  c.fillStyle = g
  c.beginPath()
  c.moveTo(w * 0.46, 0)
  c.lineTo(w * 0.54, 0)
  c.lineTo(w, h)
  c.lineTo(0, h)
  c.closePath()
  c.fill()
}

function paintPedestal(c: CanvasRenderingContext2D, w: number, h: number): void {
  c.lineJoin = 'round'
  c.lineWidth = 2
  c.strokeStyle = INK_SOFT
  const g = c.createLinearGradient(0, 0, w, 0)
  g.addColorStop(0, '#d3b987')
  g.addColorStop(0.45, '#ecdab2')
  g.addColorStop(1, '#c4a673')
  c.fillStyle = g
  roundRectPath(c, 3, 8, w - 6, h - 9, 3)
  c.fill()
  c.stroke()
  c.strokeStyle = 'rgba(92,64,48,0.4)'
  c.lineWidth = 1.5
  const rowH = 17
  for (let y = 8 + rowH, r = 0; y < h - 2; y += rowH, r++) {
    c.beginPath()
    c.moveTo(4, y)
    c.lineTo(w - 4, y)
    c.stroke()
    for (let x = r % 2 ? 18 : 34; x < w - 6; x += 32) {
      c.beginPath()
      c.moveTo(x, y - rowH)
      c.lineTo(x, y)
      c.stroke()
    }
  }
  c.strokeStyle = INK_SOFT
  c.lineWidth = 2
  c.fillStyle = '#f2e3bd'
  roundRectPath(c, 0, 0, w, 11, 3)
  c.fill()
  c.stroke()
}

// -------------------------------------------------------------- renderer

interface TzNode {
  x: number
  y: number
  px: number
  py: number
}

const TZ_SEGMENTS = 5
const TZ_SEG_LEN = 8

export interface SceneFrame {
  images: ArtImages
  course: readonly CourseFeature[]
  runner: RunnerState
  /** Monotonic wall time in seconds (for ambient motion). */
  time: number
}

const OBSTACLE_VIS: Record<ObstacleId, { vis: number; low: number }> = {
  wallet: { vis: 46, low: 36 },
  phone: { vis: 62, low: 60 },
  laptop: { vis: 56, low: 60 },
  car: { vis: 104, low: 104 },
}

export function obstacleVisible(feature: CourseFeature): number {
  if (feature.kind !== 'obstacle') return 0
  const spec = OBSTACLE_VIS[feature.id]
  if (feature.id === 'car') return spec.vis
  return feature.band === 'high' ? spec.vis : Math.max(spec.low, 0)
}

export function featureScreenX(f: CourseFeature, runnerX: number): number {
  return RUNNER_X + (f.x - runnerX) * PX_PER_UNIT
}

/** Screen-space centre of a reward (for pickup bursts). */
export function rewardCenter(f: CourseFeature): { y: number } {
  return { y: GROUND_Y - (f.band === 'high' ? 150 : 56) }
}

export class ShabbatRenderer {
  private balustrade: HTMLCanvasElement | null = null
  private cobbles: HTMLCanvasElement | null = null
  private lamp: HTMLCanvasElement | null = null
  private cone: HTMLCanvasElement | null = null
  private pedestals = new Map<string, HTMLCanvasElement>()
  private cobblePattern: CanvasPattern | null = null
  private cobbleCtx: CanvasRenderingContext2D | null = null
  private hills: BakedParallax | null = null
  private homes: BakedParallax | null = null
  private readonly stars: { x: number; y: number; s: number; ph: number }[]
  private readonly tz: TzNode[][] = [[], []]
  private landT = 0
  private takeoffT = 0
  private airBlend = 0
  private runnerSx = RUNNER_X

  constructor() {
    const rng = mulberry32(9071)
    this.stars = Array.from({ length: 80 }, () => ({
      x: rng(),
      y: rng() * 0.62,
      s: 0.8 + rng() * 1.6,
      ph: rng() * 6.28,
    }))
    this.resetTzitzit(RUNNER_X, GROUND_Y - 60)
  }

  reset(): void {
    this.landT = 0
    this.takeoffT = 0
    this.airBlend = 0
    this.runnerSx = RUNNER_X
    this.resetTzitzit(RUNNER_X, GROUND_Y - 60)
  }

  notify(ev: StepEvent): void {
    if (ev.type === 'land') this.landT = 0.2
    else if (ev.type === 'jump') this.takeoffT = 0.18
  }

  /** Feet position of the boy on screen (for dust / confetti). */
  feetPosition(runner: RunnerState): { x: number; y: number } {
    return { x: this.sx(runner), y: GROUND_Y - runnerHeight(runner) * JUMP_PX }
  }

  private sx(runner: RunnerState): number {
    if (!runner.finished) return RUNNER_X
    const k = easeOutCubic(clamp(runner.finishTime / DOOR_APPROACH, 0, 1))
    const doorX = RUNNER_X + SHUL_DOOR_OFFSET * PX_PER_UNIT
    return RUNNER_X + (doorX - 96 - RUNNER_X) * k
  }

  private resetTzitzit(ax: number, ay: number): void {
    for (let s = 0; s < 2; s++) {
      this.tz[s] = Array.from({ length: TZ_SEGMENTS + 1 }, (_, i) => ({
        x: ax - i * TZ_SEG_LEN,
        y: ay + i * 2,
        px: ax - i * TZ_SEG_LEN,
        py: ay + i * 2,
      }))
    }
  }

  update(dt: number, runner: RunnerState): void {
    const step = Math.min(dt, 0.05)
    if (this.landT > 0) this.landT = Math.max(0, this.landT - step)
    if (this.takeoffT > 0) this.takeoffT = Math.max(0, this.takeoffT - step)
    const airborne = runner.jumpTime >= 0 ? 1 : 0
    this.airBlend += (airborne - this.airBlend) * Math.min(1, step * 14)

    const sx = this.sx(runner)
    this.runnerSx = sx
    const hipY = GROUND_Y - runnerHeight(runner) * JUMP_PX - 58
    const wind = -(runner.speed || 12) * 9
    for (let s = 0; s < 2; s++) {
      const chain = this.tz[s]
      const ax = sx - 7 + s * 6
      const ay = hipY + 6 + s * 1.5
      chain[0].x = ax
      chain[0].y = ay
      chain[0].px = ax
      chain[0].py = ay
      for (let i = 1; i < chain.length; i++) {
        const n = chain[i]
        const vx = (n.x - n.px) * 0.93
        const vy = (n.y - n.py) * 0.93
        n.px = n.x
        n.py = n.y
        n.x += vx + wind * step * step * (1 + s * 0.2)
        n.y += vy + 520 * step * step
      }
      for (let it = 0; it < 3; it++) {
        for (let i = 1; i < chain.length; i++) {
          const a = chain[i - 1]
          const b = chain[i]
          const dx = b.x - a.x
          const dy = b.y - a.y
          const d = Math.hypot(dx, dy) || 1
          const diff = (d - TZ_SEG_LEN) / d
          if (i === 1) {
            b.x -= dx * diff
            b.y -= dy * diff
          } else {
            a.x += dx * diff * 0.5
            a.y += dy * diff * 0.5
            b.x -= dx * diff * 0.5
            b.y -= dy * diff * 0.5
          }
        }
      }
    }
  }

  // ------------------------------------------------------------ drawing

  draw(ctx: CanvasRenderingContext2D, bounds: WorldBounds, frame: SceneFrame): void {
    this.ensureCaches(frame.images)
    const { runner, time } = frame
    const progress = clamp(runner.x / TRACK_LENGTH, 0, 1)
    const cam = runner.x * PX_PER_UNIT

    this.drawSky(ctx, bounds, progress, time)

    if (this.hills) {
      const y = 418 - this.hills.base.h
      const warm = Math.sin(clamp(progress * 1.6, 0, 1) * Math.PI) * 0.9
      const dusk = smoothstep(0.4, 0.95, progress)
      tileStrip(ctx, this.hills.base, y, cam * 0.06, bounds, 1)
      tileStrip(ctx, this.hills.warm, y, cam * 0.06, bounds, warm)
      tileStrip(ctx, this.hills.dusk, y, cam * 0.06, bounds, dusk)
    }
    // Warm aerial haze at the horizon.
    const sky = skyAt(progress)
    const haze = ctx.createLinearGradient(0, 350, 0, 470)
    haze.addColorStop(0, css(sky.hor, 0))
    haze.addColorStop(1, css(sky.hor, 0.55))
    ctx.fillStyle = haze
    ctx.fillRect(bounds.minX, 350, bounds.width, 120)

    if (this.homes) {
      const y = 565 - this.homes.base.h
      const warm = Math.sin(clamp(progress * 1.6, 0, 1) * Math.PI) * 0.8
      const dusk = smoothstep(0.4, 0.95, progress)
      tileStrip(ctx, this.homes.base, y, cam * 0.3, bounds, 1)
      tileStrip(ctx, this.homes.warm, y, cam * 0.3, bounds, warm)
      tileStrip(ctx, this.homes.dusk, y, cam * 0.3, bounds, dusk)
      // Window glow wash: Shabbat lights come on as dusk falls.
      drawSpriteGlow(ctx, WORLD_W * 0.5, 430, 620, 'amber', 0.12 * smoothstep(0.35, 0.9, progress))
    }

    this.drawWallAndPavement(ctx, bounds, cam, progress)
    this.drawLamps(ctx, bounds, cam, progress)
    this.drawShul(ctx, frame)
    this.drawFeatures(ctx, frame)
    this.drawBoy(ctx, frame)
  }

  private ensureCaches(images: ArtImages): void {
    if (!this.balustrade) {
      this.balustrade = createOffscreenCache(BALUSTRADE_W, BALUSTRADE_H, paintBalustrade, 1.5).canvas
      this.cobbles = createOffscreenCache(COBBLE_W, COBBLE_H, paintCobbles, 1.5).canvas
      this.lamp = createOffscreenCache(LAMP_W, LAMP_H, paintLamp, 2).canvas
      this.cone = createOffscreenCache(230, 210, paintCone).canvas
    }
    if (images.hills && this.hills?.src !== images.hills) {
      this.hills = bakeParallax(images.hills, 130, 'rgba(255, 150, 96, 0.34)', 'rgba(60, 50, 122, 0.6)')
    }
    if (images.homes && this.homes?.src !== images.homes) {
      this.homes = bakeParallax(images.homes, 300, 'rgba(255, 138, 84, 0.26)', 'rgba(32, 38, 104, 0.48)')
    }
  }

  private drawSky(ctx: CanvasRenderingContext2D, b: WorldBounds, p: number, time: number): void {
    const sky = skyAt(p)
    const g = ctx.createLinearGradient(0, b.minY, 0, HORIZON_Y)
    const midStop = clamp((300 - b.minY) / (HORIZON_Y - b.minY), 0.2, 0.9)
    g.addColorStop(0, css(sky.top))
    g.addColorStop(midStop, css(sky.mid))
    g.addColorStop(1, css(sky.hor))
    ctx.fillStyle = g
    ctx.fillRect(b.minX - 2, b.minY - 2, b.width + 4, HORIZON_Y - b.minY + 4)
    ctx.fillStyle = css(sky.hor)
    ctx.fillRect(b.minX - 2, HORIZON_Y - 1, b.width + 4, WALL_TOP - HORIZON_Y + 80)

    // Sun.
    const sunA = 1 - smoothstep(0.42, 0.78, p)
    if (sunA > 0.01) {
      const sunX = 930 + p * 160
      const sunY = 250 + p * 290
      drawSpriteGlow(ctx, sunX, sunY, 300, 'amber', 0.7 * sunA)
      drawSpriteGlow(ctx, sunX, sunY, 90, 'white', 0.9 * sunA)
      drawSunbeams(ctx, sunX - 24, sunY - 18, time, 0.11 * sunA)
    }

    // Stars.
    const starA = smoothstep(0.55, 0.95, p)
    if (starA > 0.01) {
      ctx.fillStyle = '#fff6d8'
      const drift = time * 2.5
      for (const s of this.stars) {
        const x = b.minX + ((((s.x * b.width + drift) % b.width) + b.width) % b.width)
        const y = b.minY + s.y * (HORIZON_Y - 120 - b.minY)
        const tw = 0.55 + 0.45 * Math.sin(time * 2.2 + s.ph)
        ctx.globalAlpha = starA * tw
        ctx.fillRect(x, y, s.s, s.s)
      }
      ctx.globalAlpha = 1
    }

    // Crescent moon.
    const moonA = smoothstep(0.55, 0.92, p)
    if (moonA > 0.01) {
      const mx = 1010
      const my = 138 + (1 - moonA) * 40
      drawSpriteGlow(ctx, mx, my, 120, 'white', 0.5 * moonA)
      const r = 30
      const r2 = 25
      const d = 15
      const xi = (d * d + r * r - r2 * r2) / (2 * d)
      const yi = Math.sqrt(Math.max(0, r * r - xi * xi))
      ctx.save()
      ctx.globalAlpha = moonA
      ctx.fillStyle = '#fff4cc'
      ctx.beginPath()
      ctx.arc(mx, my, r, Math.atan2(-yi, xi), Math.atan2(yi, xi), true)
      ctx.arc(mx + d, my, r2, Math.atan2(yi, xi - d), Math.atan2(-yi, xi - d), false)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    }
  }

  private drawWallAndPavement(ctx: CanvasRenderingContext2D, b: WorldBounds, cam: number, p: number): void {
    // Balustrade (slightly slower than the pavement for depth).
    if (this.balustrade) {
      const off = (((cam * 0.9) % BALUSTRADE_W) + BALUSTRADE_W) % BALUSTRADE_W
      const start = Math.floor((b.minX + off) / BALUSTRADE_W) * BALUSTRADE_W - off
      for (let x = start; x < b.maxX + BALUSTRADE_W; x += BALUSTRADE_W) {
        ctx.drawImage(this.balustrade, Math.round(x - 1), WALL_TOP, BALUSTRADE_W + 2, BALUSTRADE_H)
      }
    }
    // Pavement (capped street band + stone curb + roadway below for portrait phones).
    const paveBottom = Math.min(b.maxY, SIDEWALK_Y + 190)
    const paveH = Math.max(0, paveBottom - SIDEWALK_Y)
    if (this.cobbles) {
      if (this.cobbleCtx !== ctx || !this.cobblePattern) {
        this.cobblePattern = ctx.createPattern(this.cobbles, 'repeat')
        this.cobbleCtx = ctx
      }
      if (this.cobblePattern) {
        const off = ((cam % COBBLE_W) + COBBLE_W) % COBBLE_W
        ctx.save()
        ctx.translate(-off, SIDEWALK_Y)
        ctx.scale(1 / 1.5, 1 / 1.5)
        ctx.fillStyle = this.cobblePattern
        ctx.fillRect((b.minX + off) * 1.5, 0, b.width * 1.5 + 4, paveH * 1.5 + 4)
        ctx.restore()
      } else {
        ctx.fillStyle = '#d3b98c'
        ctx.fillRect(b.minX, SIDEWALK_Y, b.width, paveH)
      }
    }
    if (b.maxY > paveBottom) {
      // Curb lip + smooth roadway extending down to viewport bottom
      ctx.fillStyle = '#9c8364'
      ctx.fillRect(b.minX - 2, paveBottom - 2, b.width + 4, 14)
      ctx.fillStyle = '#6f5944'
      ctx.fillRect(b.minX - 2, paveBottom + 10, b.width + 4, 6)
      const roadGrad = ctx.createLinearGradient(0, paveBottom + 14, 0, b.maxY)
      roadGrad.addColorStop(0, '#5a504b')
      roadGrad.addColorStop(0.35, '#433c39')
      roadGrad.addColorStop(1, '#2a2524')
      ctx.fillStyle = roadGrad
      ctx.fillRect(b.minX - 2, paveBottom + 14, b.width + 4, b.maxY - paveBottom)
    }
    // Wall shadow cast on the pavement + nearer-is-darker falloff.
    const sh = ctx.createLinearGradient(0, SIDEWALK_Y, 0, SIDEWALK_Y + 36)
    sh.addColorStop(0, 'rgba(70, 44, 28, 0.38)')
    sh.addColorStop(1, 'rgba(70, 44, 28, 0)')
    ctx.fillStyle = sh
    ctx.fillRect(b.minX, SIDEWALK_Y, b.width, 36)
    const fall = ctx.createLinearGradient(0, GROUND_Y + 20, 0, WORLD_H)
    fall.addColorStop(0, 'rgba(60, 38, 26, 0)')
    fall.addColorStop(1, 'rgba(60, 38, 26, 0.28)')
    ctx.fillStyle = fall
    ctx.fillRect(b.minX, GROUND_Y + 20, b.width, Math.max(0, b.maxY - GROUND_Y - 20))
    // Dusk grade over the foreground.
    const dusk = smoothstep(0.35, 1, p) * 0.34
    if (dusk > 0.005) {
      ctx.fillStyle = `rgba(30, 34, 96, ${dusk})`
      ctx.fillRect(b.minX, WALL_TOP - 20, b.width, b.maxY - WALL_TOP + 20)
    }
    const warm = Math.sin(clamp(p * 1.7, 0, 1) * Math.PI) * 0.12
    if (warm > 0.005) {
      ctx.fillStyle = `rgba(255, 120, 70, ${warm})`
      ctx.fillRect(b.minX, WALL_TOP - 20, b.width, b.maxY - WALL_TOP + 20)
    }
  }

  private drawLamps(ctx: CanvasRenderingContext2D, b: WorldBounds, cam: number, p: number): void {
    if (!this.lamp || !this.cone) return
    const lit = 0.3 + 0.7 * smoothstep(0.2, 0.85, p)
    const scroll = cam * LAMP_FACTOR
    const first = Math.floor((scroll + b.minX - 200) / LAMP_SPACING)
    const last = Math.ceil((scroll + b.maxX + 200) / LAMP_SPACING)
    for (let n = first; n <= last; n++) {
      const x = n * LAMP_SPACING + 300 - scroll
      const top = SIDEWALK_Y + 6 - LAMP_H
      ctx.drawImage(this.lamp, x - LAMP_W / 2, top, LAMP_W, LAMP_H)
      const ly = top + 48
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = lit * 0.8
      ctx.drawImage(this.cone, x - 115, ly, 230, SIDEWALK_Y + 28 - ly)
      ctx.restore()
      drawSpriteGlow(ctx, x, ly, 70 + 30 * lit, 'amber', 0.5 * lit)
      // Light pool on the stones.
      ctx.save()
      ctx.translate(x, SIDEWALK_Y + 24)
      ctx.scale(1, 0.22)
      drawSpriteGlow(ctx, 0, 0, 150, 'amber', 0.38 * lit)
      ctx.restore()
    }
  }

  private pedestal(w: number, h: number): HTMLCanvasElement {
    const key = `${w}x${h}`
    let c = this.pedestals.get(key)
    if (!c) {
      c = createOffscreenCache(w, h, paintPedestal, 1.5).canvas
      this.pedestals.set(key, c)
    }
    return c
  }

  private drawFeatures(ctx: CanvasRenderingContext2D, frame: SceneFrame): void {
    const { course, runner, images, time } = frame
    for (let i = 0; i < course.length; i++) {
      const f = course[i]
      const x = featureScreenX(f, runner.x)
      if (x < -200 || x > WORLD_W + 400) continue
      if (f.kind === 'reward') {
        if (runner.consumed.includes(i)) continue
        this.drawReward(ctx, images[f.id], f, x, time)
      } else {
        this.drawObstacle(ctx, images[f.id], f, x, time, runner.consumed.includes(i))
      }
    }
  }

  private drawReward(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement | undefined,
    f: CourseFeature,
    x: number,
    time: number,
  ): void {
    const bob = Math.sin(time * 3 + f.x * 0.37) * 6
    const cy = GROUND_Y - (f.band === 'high' ? 150 : 56) + bob
    softShadow(ctx, x, GROUND_Y + 6, 30 - bob * 0.4, 7, f.band === 'high' ? 0.14 : 0.22)
    const pulse = 0.8 + 0.2 * Math.sin(time * 4 + f.x)
    drawSpriteGlow(ctx, x, cy, 92, 'gold', 0.8 * pulse)
    drawSpriteGlow(ctx, x, cy, 46, 'white', 0.45)
    if (img) drawSprite(ctx, img, x, cy, { h: 94, rot: Math.sin(time * 2 + f.x) * 0.06 })
    for (let m = 0; m < 4; m++) {
      const a = time * 1.8 + m * 1.57 + f.x
      const mx = x + Math.cos(a) * 50
      const my = cy + Math.sin(a * 1.3) * 34
      sparkle(ctx, mx, my, 5 + 2 * Math.sin(time * 6 + m), '#ffe7a0', 0.55 + 0.4 * Math.sin(time * 5 + m * 2))
    }
  }

  private drawObstacle(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement | undefined,
    f: CourseFeature,
    x: number,
    time: number,
    bumped: boolean,
  ): void {
    if (f.kind !== 'obstacle') return
    const vis = obstacleVisible(f)
    const top = f.clearance * JUMP_PX
    const pedH = f.id !== 'car' && f.band === 'high' ? Math.max(0, Math.round(top - vis)) : 0
    const pedW = f.id === 'laptop' ? 112 : f.id === 'phone' ? 76 : 88
    softShadow(ctx, x, GROUND_Y + 5, (pedH > 0 ? pedW : f.id === 'car' ? 96 : 56) * 0.6, 8, 0.3)
    if (pedH > 0) {
      ctx.drawImage(this.pedestal(pedW, pedH), x - pedW / 2, GROUND_Y - pedH, pedW, pedH)
    }
    const baseY = GROUND_Y - pedH
    drawSpriteGlow(ctx, x, baseY - vis * 0.5, 70 + vis * 0.5, 'blue', bumped ? 0.12 : 0.2 + 0.05 * Math.sin(time * 3 + f.x))
    if (img) {
      const dh = vis / 0.76
      drawSprite(ctx, img, x, baseY + dh * 0.1, { h: dh, anchorY: 1, alpha: bumped ? 0.82 : 1 })
    }
  }

  private drawShul(ctx: CanvasRenderingContext2D, frame: SceneFrame): void {
    const { runner, images, time } = frame
    const doorX = featureScreenX({ x: TRACK_LENGTH + SHUL_DOOR_OFFSET } as CourseFeature, runner.x)
    const tableX = doorX + 38 * PX_PER_UNIT
    if (doorX > WORLD_W + 500 || doorX < -500) return
    const open = runner.finished ? easeOutCubic(clamp((runner.finishTime - 1) / 1.3, 0, 1)) : 0

    // Table (drawn first, sits right of the shul).
    this.drawTable(ctx, images, runner, tableX, open, time)

    const img = images.shul
    if (!img) return
    const s = SHUL_H / 628
    const baseY = GROUND_Y + 22
    const left = doorX - 246 * s
    const topY = baseY - 605 * s
    softShadow(ctx, doorX + 20, baseY - 6, 250, 16, 0.3)
    ctx.drawImage(img, left, topY, (692 / 628) * SHUL_H, SHUL_H)

    // Dusk tint on the building itself.
    const lamp = clamp(runner.x / TRACK_LENGTH, 0, 1)
    drawSpriteGlow(ctx, left + 120 * s, topY + 372 * s, 60, 'amber', 0.45 + 0.4 * lamp)
    drawSpriteGlow(ctx, left + 334 * s, topY + 362 * s, 60, 'amber', 0.45 + 0.4 * lamp)
    drawSpriteGlow(ctx, left + 246 * s, topY + 190 * s, 120, 'amber', 0.18 * lamp * (0.7 + 0.3 * open))

    if (open <= 0) return
    const x0 = left + 198 * s
    const x1 = left + 296 * s
    const doorBottom = topY + 552 * s
    const archTop = topY + 330 * s
    const half = (x1 - x0) / 2
    const archPath = () => {
      ctx.beginPath()
      ctx.moveTo(x0, doorBottom)
      ctx.lineTo(x0, archTop + half)
      ctx.arc((x0 + x1) / 2, archTop + half, half, Math.PI, 0, false)
      ctx.lineTo(x1, doorBottom)
      ctx.closePath()
    }
    ctx.save()
    archPath()
    ctx.clip()
    const g = ctx.createRadialGradient((x0 + x1) / 2, doorBottom - 20, 4, (x0 + x1) / 2, doorBottom - 40, (x1 - x0) * 1.1)
    g.addColorStop(0, '#fffbe0')
    g.addColorStop(0.5, '#ffd77a')
    g.addColorStop(1, '#f09a3a')
    ctx.fillStyle = g
    ctx.fillRect(x0, archTop, x1 - x0, doorBottom - archTop)
    // Parting leaves (hinged at the outer jambs).
    const leafW = half * (1 - open * 0.94)
    const wood = ctx.createLinearGradient(0, archTop, 0, doorBottom)
    wood.addColorStop(0, '#8a5632')
    wood.addColorStop(1, '#5e3820')
    ctx.fillStyle = wood
    ctx.strokeStyle = '#3a2214'
    ctx.lineWidth = 1.6
    for (const side of [0, 1]) {
      const lx = side === 0 ? x0 : x1 - leafW
      ctx.fillRect(lx, archTop, leafW, doorBottom - archTop)
      ctx.strokeRect(lx, archTop, leafW, doorBottom - archTop)
      ctx.fillStyle = 'rgba(30,18,10,0.7)'
      ctx.fillRect(lx, archTop + (doorBottom - archTop) * 0.3, leafW, 4)
      ctx.fillRect(lx, archTop + (doorBottom - archTop) * 0.74, leafW, 4)
      ctx.fillStyle = wood
      if (leafW > 8) {
        ctx.fillStyle = '#d9a640'
        ctx.beginPath()
        ctx.arc(side === 0 ? lx + leafW - 4 : lx + 4, doorBottom - (doorBottom - archTop) * 0.45, 2.2, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = wood
      }
    }
    ctx.restore()

    // Light pouring over the steps.
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    const beam = ctx.createLinearGradient(0, doorBottom - 20, 0, GROUND_Y + 80)
    beam.addColorStop(0, `rgba(255, 214, 120, ${0.5 * open})`)
    beam.addColorStop(1, 'rgba(255, 190, 90, 0)')
    ctx.fillStyle = beam
    ctx.beginPath()
    ctx.moveTo(x0, doorBottom - 20)
    ctx.lineTo(x1, doorBottom - 20)
    ctx.lineTo(x1 + 110, GROUND_Y + 80)
    ctx.lineTo(x0 - 110, GROUND_Y + 80)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
    drawSpriteGlow(ctx, (x0 + x1) / 2, doorBottom - 50, 150, 'amber', 0.6 * open)
    for (let i = 0; i < 16; i++) {
      const ph = (time * 0.35 + i * 0.173) % 1
      const sx = (x0 + x1) / 2 + Math.sin(i * 2.3 + time) * (30 + ph * 90)
      const sy = doorBottom - 20 - ph * 190
      sparkle(ctx, sx, sy, 3 + (i % 3) * 1.5, '#fff0b0', open * Math.sin(ph * Math.PI))
    }
  }

  private drawTable(
    ctx: CanvasRenderingContext2D,
    images: ArtImages,
    runner: RunnerState,
    x: number,
    open: number,
    time: number,
  ): void {
    const top = GROUND_Y - 74
    softShadow(ctx, x, GROUND_Y + 8, 112, 11, 0.28)
    ctx.lineJoin = 'round'
    ctx.lineWidth = 2
    ctx.strokeStyle = '#3a2214'
    ctx.fillStyle = '#6c4226'
    for (const lx of [x - 86, x + 70]) {
      roundRectPath(ctx, lx, top + 8, 16, 74, 3)
      ctx.fill()
      ctx.stroke()
    }
    const wood = ctx.createLinearGradient(0, top, 0, top + 16)
    wood.addColorStop(0, '#b27a44')
    wood.addColorStop(1, '#8a5630')
    ctx.fillStyle = wood
    roundRectPath(ctx, x - 112, top, 224, 16, 4)
    ctx.fill()
    ctx.stroke()
    // White Shabbat cloth.
    ctx.fillStyle = '#fffaf0'
    ctx.beginPath()
    ctx.moveTo(x - 104, top - 1)
    ctx.lineTo(x + 104, top - 1)
    ctx.lineTo(x + 98, top + 26)
    ctx.quadraticCurveTo(x + 60, top + 34, x + 30, top + 24)
    ctx.quadraticCurveTo(x - 20, top + 36, x - 60, top + 25)
    ctx.quadraticCurveTo(x - 90, top + 32, x - 98, top + 26)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = 'rgba(92,64,48,0.7)'
    ctx.stroke()
    ctx.fillStyle = '#e7b94c'
    ctx.fillRect(x - 100, top + 10, 200, 3)

    const items = runner.uniqueRewards
    for (let i = 0; i < items.length; i++) {
      const k = easeOutBack(clamp(open * 1.6 - i * 0.22, 0, 1))
      if (k <= 0.01) continue
      const ix = x - 78 + i * 52
      const img = images[items[i] as RewardId]
      drawSpriteGlow(ctx, ix, top - 30, 54 * k, 'gold', 0.7)
      if (img) {
        drawSprite(ctx, img, ix, top + 2, { h: 70 * k, anchorY: 1, scaleX: 1 })
      }
      sparkle(ctx, ix + 16, top - 52 + Math.sin(time * 3 + i) * 4, 4, '#fff0b0', k * 0.8)
    }
  }

  private drawBoy(ctx: CanvasRenderingContext2D, frame: SceneFrame): void {
    const { runner, time } = frame
    const sx = this.runnerSx
    const h = runnerHeight(runner)
    const lift = h * JUMP_PX
    const footY = GROUND_Y - lift
    const finishedRun = runner.finished && runner.finishTime < DOOR_APPROACH
    const celebrating = runner.finished && !finishedRun
    const hop = celebrating ? Math.abs(Math.sin(runner.finishTime * 5.5)) * 26 : 0
    const air = Math.max(this.airBlend, celebrating ? 0.7 : 0)

    softShadow(ctx, sx - 2, GROUND_Y + 5, 34 * (1 - 0.35 * h), 8, 0.3 * (1 - 0.55 * Math.min(1, (lift + hop) / JUMP_PX)))

    const phase = finishedRun ? time * 10 : runner.x * 0.52
    const stumbleK = runner.stumbleTimer > 0 ? runner.stumbleTimer / STUMBLE_DURATION : 0
    const jp = runnerJumpProgress(runner)

    let scaleX = 1
    let scaleY = 1
    if (this.takeoffT > 0) {
      const k = this.takeoffT / 0.18
      scaleY = 1 + 0.09 * k
      scaleX = 1 - 0.06 * k
    }
    if (this.landT > 0) {
      const k = this.landT / 0.2
      scaleY = 1 - 0.12 * k
      scaleX = 1 + 0.1 * k
    }

    const lean = (celebrating ? -0.05 : 0.14) + (air > 0.5 ? 0.05 : 0) - stumbleK * 0.5 * Math.sin(stumbleK * Math.PI * 0.9 + 0.4)
    const bounce = air > 0.5 || celebrating ? 0 : Math.abs(Math.sin(phase)) * 3.5

    ctx.save()
    ctx.translate(sx, footY - hop)
    ctx.scale(scaleX, scaleY)

    const hipY = -62 - bounce
    const legLen1 = 31
    const legLen2 = 31

    const legPose = (psi: number, airFront: boolean): { t: number; s: number } => {
      const runT = 0.9 * Math.sin(psi)
      const runS = runT - (0.25 + 0.95 * Math.max(0, Math.cos(psi)))
      const idleT = 0.05 * Math.sin(psi)
      const idleS = idleT
      const baseT = celebrating ? idleT : runT
      const baseS = celebrating ? idleS : runS
      const airT = airFront ? 1.05 : -0.55
      const airS = airFront ? -0.25 : -1.85
      return { t: lerp(baseT, airT, air), s: lerp(baseS, airS, air) }
    }
    const drawLeg = (pose: { t: number; s: number }, color: string): void => {
      const kx = Math.sin(pose.t) * legLen1
      const ky = hipY + Math.cos(pose.t) * legLen1
      const fx = kx + Math.sin(pose.s) * legLen2
      const fy = ky + Math.cos(pose.s) * legLen2
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.strokeStyle = INK_DARK
      ctx.lineWidth = 15
      ctx.beginPath()
      ctx.moveTo(0, hipY)
      ctx.lineTo(kx, ky)
      ctx.lineTo(fx, fy)
      ctx.stroke()
      ctx.strokeStyle = color
      ctx.lineWidth = 11
      ctx.stroke()
      // Shoe.
      ctx.fillStyle = '#2a1c18'
      ctx.strokeStyle = INK_DARK
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.ellipse(fx + 6, fy + 1, 11, 6, pose.s * -0.4, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
    const backLeg = legPose(phase + Math.PI, false)
    const frontLeg = legPose(phase, true)
    drawLeg(backLeg, '#16203d')

    const armPose = (psi: number, front: boolean): { a: number; f: number } => {
      const swing = -0.95 * Math.sin(psi)
      const runA = swing
      const runF = swing + 1.15
      let a = celebrating ? 2.9 + 0.14 * Math.sin(time * 9 + (front ? 0 : 1.4)) : runA
      let f = celebrating ? a + 0.1 : runF
      const jumpA = front ? 2.5 : 2.2
      a = lerp(a, jumpA, celebrating ? 0 : air)
      f = lerp(f, jumpA + 0.25, celebrating ? 0 : air)
      if (stumbleK > 0) {
        const fl = Math.sin(time * 20 + (front ? 0 : 2))
        a = lerp(a, 1.7 + fl * 0.6, stumbleK)
        f = lerp(f, 1.9 + fl * 0.6, stumbleK)
      }
      return { a, f }
    }

    // Torso (rotates around hips).
    ctx.save()
    ctx.translate(0, hipY)
    ctx.rotate(lean)
    const drawArm = (pose: { a: number; f: number }, tone: 'back' | 'front'): void => {
      const sxo = 2
      const syo = -42
      const ex = sxo + Math.sin(pose.a) * 22
      const ey = syo + Math.cos(pose.a) * 22
      const hx = ex + Math.sin(pose.f) * 20
      const hy = ey + Math.cos(pose.f) * 20
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.strokeStyle = INK_DARK
      ctx.lineWidth = 12
      ctx.beginPath()
      ctx.moveTo(sxo, syo)
      ctx.lineTo(ex, ey)
      ctx.stroke()
      ctx.lineWidth = 10
      ctx.beginPath()
      ctx.moveTo(ex, ey)
      ctx.lineTo(hx, hy)
      ctx.stroke()
      ctx.strokeStyle = tone === 'back' ? '#e4e0d4' : '#fffaf0'
      ctx.lineWidth = 8.5
      ctx.beginPath()
      ctx.moveTo(sxo, syo)
      ctx.lineTo(ex, ey)
      ctx.stroke()
      ctx.strokeStyle = tone === 'back' ? '#d9a67c' : '#efbd92'
      ctx.lineWidth = 6.5
      ctx.beginPath()
      ctx.moveTo(ex, ey)
      ctx.lineTo(hx, hy)
      ctx.stroke()
      ctx.fillStyle = tone === 'back' ? '#d9a67c' : '#efbd92'
      ctx.strokeStyle = INK_DARK
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.arc(hx, hy, 5.2, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
    drawArm(armPose(phase, false), 'back')

    // Shirt.
    ctx.fillStyle = '#fffaf0'
    ctx.strokeStyle = INK_DARK
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(-13, 6)
    ctx.quadraticCurveTo(-16, -22, -12, -44)
    ctx.quadraticCurveTo(0, -52, 14, -44)
    ctx.quadraticCurveTo(17, -20, 14, 6)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = 'rgba(160, 170, 210, 0.28)'
    ctx.beginPath()
    ctx.moveTo(-13, 6)
    ctx.quadraticCurveTo(-16, -22, -12, -44)
    ctx.lineTo(-4, -44)
    ctx.quadraticCurveTo(-8, -20, -6, 6)
    ctx.closePath()
    ctx.fill()
    // Collar & waistband of the navy trousers.
    ctx.fillStyle = '#23305a'
    roundRectPath(ctx, -14, 0, 29, 12, 4)
    ctx.fill()
    ctx.stroke()
    ctx.strokeStyle = INK_DARK
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(2, -46)
    ctx.lineTo(8, -40)
    ctx.stroke()

    // Head.
    const kipLift = this.landT > 0 ? (this.landT / 0.2) * 5 : 0
    const apex = Math.sin(jp * Math.PI)
    const kipBob = -kipLift - apex * 2.5 + Math.sin(phase * 2) * (air > 0.5 ? 0 : 1.2)
    const hdx = 5
    const hdy = -68
    ctx.fillStyle = '#f2c59c'
    ctx.strokeStyle = INK_DARK
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(hdx, hdy, 19, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    // Hair at the back.
    ctx.fillStyle = '#4a2c1c'
    ctx.beginPath()
    ctx.arc(hdx, hdy, 19.5, Math.PI * 0.72, Math.PI * 1.55)
    ctx.quadraticCurveTo(hdx - 6, hdy - 6, hdx - 16, hdy + 6)
    ctx.closePath()
    ctx.fill()
    // Ear, eye, smile, cheek.
    ctx.fillStyle = '#e8b088'
    ctx.beginPath()
    ctx.ellipse(hdx - 4, hdy + 2, 3.4, 4.6, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = INK_DARK
    ctx.beginPath()
    ctx.ellipse(hdx + 9, hdy - 1, 2.2, stumbleK > 0 ? 1 : 3.1, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(244, 128, 120, 0.55)'
    ctx.beginPath()
    ctx.arc(hdx + 11, hdy + 6, 3.6, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = INK_DARK
    ctx.lineWidth = 1.8
    ctx.beginPath()
    if (stumbleK > 0) {
      ctx.ellipse(hdx + 11, hdy + 11, 2.6, 2.2, 0, 0, Math.PI * 2)
    } else {
      ctx.arc(hdx + 9, hdy + 8, 5, 0.15 * Math.PI, 0.75 * Math.PI)
    }
    ctx.stroke()
    // Velvet kippah with a gold rim.
    ctx.save()
    ctx.translate(hdx + 1, hdy - 15 + kipBob)
    ctx.rotate(-0.12)
    ctx.fillStyle = '#3b3f9e'
    ctx.strokeStyle = INK_DARK
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.ellipse(0, 0, 13, 8, 0, Math.PI, 0)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.strokeStyle = '#e8bb48'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(-12.5, -0.5)
    ctx.lineTo(12.5, -0.5)
    ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.3)'
    ctx.beginPath()
    ctx.ellipse(-3, -4.5, 4, 1.8, -0.3, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    drawArm(armPose(phase + Math.PI, true), 'front')
    ctx.restore()

    drawLeg(frontLeg, '#23305a')

    // Stars wobbling round the head after a bump.
    if (stumbleK > 0) {
      const hy = hipY - 68 - 24
      for (let i = 0; i < 3; i++) {
        const a = time * 7 + (i * Math.PI * 2) / 3
        sparkle(ctx, 8 + Math.cos(a) * 26, hy + Math.sin(a) * 7, 6, '#ffe27a', stumbleK)
      }
    }
    ctx.restore()

    // Tzitzit, trailing in screen space.
    ctx.save()
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    for (let s = 0; s < 2; s++) {
      const chain = this.tz[s]
      ctx.beginPath()
      ctx.moveTo(chain[0].x, chain[0].y)
      for (let i = 1; i < chain.length; i++) ctx.lineTo(chain[i].x, chain[i].y)
      ctx.strokeStyle = 'rgba(56, 36, 25, 0.55)'
      ctx.lineWidth = 3.4
      ctx.stroke()
      ctx.strokeStyle = s === 0 ? '#fffdf4' : '#e8ecff'
      ctx.lineWidth = 1.8
      ctx.stroke()
    }
    ctx.restore()
  }
}

export function stumbleDurationSeconds(): number {
  return STUMBLE_DURATION
}

export function jumpDurationSeconds(): number {
  return JUMP_DURATION
}
