import {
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
const WALL_TOP = 492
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
  { t: 0, top: [132, 194, 232], mid: [236, 224, 180], hor: [255, 240, 200] },
  { t: 0.42, top: [154, 174, 208], mid: [248, 200, 134], hor: [255, 222, 152] },
  { t: 0.76, top: [116, 118, 174], mid: [240, 148, 118], hor: [255, 184, 114] },
  { t: 1, top: [72, 86, 148], mid: [222, 120, 126], hor: [255, 168, 98] },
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
  const rng = mulberry32(4141)
  const inkWall = 'rgba(84, 58, 38, 0.55)'
  c.lineJoin = 'round'
  c.lineCap = 'round'

  // Base sandstone wall body
  const baseGrad = c.createLinearGradient(0, 10, 0, h)
  baseGrad.addColorStop(0, '#ebd8b0')
  baseGrad.addColorStop(1, '#cfb082')
  c.fillStyle = baseGrad
  c.fillRect(0, 10, w, h - 10)

  // Ashlar Jerusalem limestone courses
  const courseH = Math.max(14, (h - 16) / 3)
  const tones = ['#f0dfc0', '#e6cfab', '#edd3ad', '#e0c498', '#ecd7b4']
  for (let r = 0; r < 3; r++) {
    const cy = 12 + r * courseH
    const offset = r % 2 ? 28 : 0
    for (let cx = -offset; cx < w; cx += 60) {
      const bw = 58
      c.fillStyle = tones[(r * 3 + Math.floor((cx + 60) / 60)) % tones.length]
      roundRectPath(c, cx + 1.2, cy + 1.2, bw - 2.4, courseH - 2.4, 3)
      c.fill()
      c.strokeStyle = inkWall
      c.lineWidth = 1.1
      c.stroke()
      // Soft top sunlit lip
      c.fillStyle = 'rgba(255, 250, 232, 0.35)'
      c.fillRect(cx + 3, cy + 2.5, bw - 6, 2)
    }
  }

  // Delicate rosemary & olive leaf sprigs peeking cleanly from behind wall coping
  const tufts = [48, 128, 192]
  for (const tx of tufts) {
    c.fillStyle = rng() > 0.5 ? '#6d8d4a' : '#7b9954'
    c.strokeStyle = 'rgba(54, 72, 34, 0.55)'
    c.lineWidth = 0.9
    for (let k = -2; k <= 2; k++) {
      c.beginPath()
      c.ellipse(tx + k * 5, 6 + Math.abs(k) * 1.4, 5.2, 2.3, k * 0.38, 0, Math.PI * 2)
      c.fill()
      c.stroke()
    }
  }

  // Weathered rounded top coping slab + lower base plinth
  const cope = c.createLinearGradient(0, 4, 0, 14)
  cope.addColorStop(0, '#f7ebd0')
  cope.addColorStop(1, '#dfc394')
  c.fillStyle = cope
  roundRectPath(c, -2, 4, w + 4, 10, 3)
  c.fill()
  c.strokeStyle = inkWall
  c.lineWidth = 1.3
  c.stroke()

  c.fillStyle = '#c4a474'
  roundRectPath(c, -2, h - 8, w + 4, 9, 2)
  c.fill()
  c.stroke()

  // Subtle stone piers wrapping across seams
  for (const px of [0, w]) {
    const g = c.createLinearGradient(px - 14, 0, px + 14, 0)
    g.addColorStop(0, '#cfaf7e')
    g.addColorStop(0.5, '#f2e3c2')
    g.addColorStop(1, '#c8a675')
    c.fillStyle = g
    roundRectPath(c, px - 14, 2, 28, h - 1, 3)
    c.fill()
    c.strokeStyle = inkWall
    c.lineWidth = 1.3
    c.stroke()
    roundRectPath(c, px - 17, 0, 34, 8, 2.5)
    c.fillStyle = '#f8ecd4'
    c.fill()
    c.stroke()
  }
}

const COBBLE_W = 240
const COBBLE_H = 234

function paintCobbles(c: CanvasRenderingContext2D, w: number, h: number): void {
  const rng = mulberry32(5150)
  // Warm mortar bed
  c.fillStyle = '#aa8e68'
  c.fillRect(0, 0, w, h)
  const rowH = 26
  const rows = Math.ceil(h / rowH)
  for (let r = 0; r < rows; r++) {
    const widths: number[] = []
    let total = 0
    while (total < w - 34) {
      const sw = 38 + rng() * 34
      widths.push(sw)
      total += sw
    }
    widths.push(w - total)
    const scale = w / widths.reduce((a, b) => a + b, 0)
    let x = 0
    for (const sw0 of widths) {
      const sw = sw0 * scale
      const warm = rng()
      const blush = rng() * 10
      const baseR = 216 + warm * 24
      const baseG = 194 + warm * 20 - blush * 0.3
      const baseB = 152 + warm * 16 - blush * 0.4
      c.fillStyle = `rgb(${baseR | 0}, ${baseG | 0}, ${baseB | 0})`
      roundRectPath(c, x + 1.5, r * rowH + 1.5, sw - 3, rowH - 3, 7)
      c.fill()
      c.strokeStyle = 'rgba(94, 68, 44, 0.25)'
      c.lineWidth = 1
      c.stroke()
      // Sunlit top edge highlight
      c.fillStyle = 'rgba(255, 246, 222, 0.42)'
      roundRectPath(c, x + 4, r * rowH + 3, sw - 8, 4.5, 2.5)
      c.fill()
      // Gentle lower contact lip
      c.fillStyle = 'rgba(96, 66, 40, 0.12)'
      c.fillRect(x + 5, r * rowH + rowH - 6, sw - 10, 2.5)
      if (rng() > 0.45) {
        c.fillStyle = 'rgba(116, 86, 54, 0.16)'
        c.beginPath()
        c.arc(x + sw * (0.25 + 0.5 * rng()), r * rowH + rowH * 0.55, 1.2 + rng() * 1.8, 0, Math.PI * 2)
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
  c.strokeStyle = '#29222c'
  c.fillStyle = '#3b323d'
  c.lineWidth = 1.6
  // Slim wrought-iron shaft + fluted base
  roundRectPath(c, cx - 3.6, 68, 7.2, h - 68, 3)
  c.fill()
  c.stroke()
  roundRectPath(c, cx - 9.5, h - 18, 19, 18, 4)
  c.fill()
  c.stroke()
  roundRectPath(c, cx - 6, h - 42, 12, 6, 2)
  c.fill()
  c.stroke()
  // Decorative scroll bracket
  c.lineWidth = 2.2
  c.beginPath()
  c.moveTo(cx, 96)
  c.bezierCurveTo(cx + 15, 96, cx + 17, 79, cx + 7, 73)
  c.stroke()
  // Warm glowing lantern housing + brass dome finial
  c.lineWidth = 1.6
  c.fillStyle = '#c89b44'
  c.beginPath()
  c.arc(cx, 13, 3.2, 0, Math.PI * 2)
  c.fill()
  c.stroke()
  c.fillStyle = '#3b323d'
  c.beginPath()
  c.moveTo(cx - 15, 32)
  c.lineTo(cx, 15)
  c.lineTo(cx + 15, 32)
  c.closePath()
  c.fill()
  c.stroke()
  const g = c.createLinearGradient(0, 32, 0, 68)
  g.addColorStop(0, '#fff7cf')
  g.addColorStop(1, '#ffca6b')
  c.fillStyle = g
  c.beginPath()
  c.moveTo(cx - 12, 32)
  c.lineTo(cx + 12, 32)
  c.lineTo(cx + 9.5, 66)
  c.lineTo(cx - 9.5, 66)
  c.closePath()
  c.fill()
  c.stroke()
  c.strokeStyle = 'rgba(59, 50, 61, 0.55)'
  c.lineWidth = 1.1
  c.beginPath()
  c.moveTo(cx, 32)
  c.lineTo(cx, 66)
  c.stroke()
  c.strokeStyle = '#29222c'
  c.lineWidth = 1.6
  c.fillStyle = '#3b323d'
  roundRectPath(c, cx - 11, 64, 22, 6, 2.5)
  c.fill()
  c.stroke()
}

const LAMP_W = 56
const LAMP_H = 170
const LAMP_SPACING = 720
const LAMP_FACTOR = 0.9

function paintCone(c: CanvasRenderingContext2D, w: number, h: number): void {
  const g = c.createRadialGradient(w * 0.5, 16, 4, w * 0.5, h * 0.45, h * 0.72)
  g.addColorStop(0, 'rgba(255, 224, 138, 0.42)')
  g.addColorStop(0.45, 'rgba(255, 200, 102, 0.16)')
  g.addColorStop(1, 'rgba(255, 190, 90, 0)')
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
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

  /** Step pose & tzitzit cleanly for static preview snapshots. */
  seedStaticPose(runner: RunnerState): void {
    this.runnerSx = this.sx(runner)
    this.resetTzitzit(this.runnerSx, GROUND_Y - runnerHeight(runner) * JUMP_PX - 58)
    for (let i = 0; i < 24; i++) {
      this.update(1 / 60, runner)
    }
    this.landT = 0
    this.takeoffT = 0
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
      const warm = Math.sin(clamp(progress * 1.15, 0, 1) * Math.PI) * 0.68
      const dusk = smoothstep(0.62, 1.0, progress) * 0.72
      tileStrip(ctx, this.hills.base, y, cam * 0.06, bounds, 1)
      tileStrip(ctx, this.hills.warm, y, cam * 0.06, bounds, warm)
      tileStrip(ctx, this.hills.dusk, y, cam * 0.06, bounds, dusk)
    }
    // Warm aerial haze at the horizon.
    const sky = skyAt(progress)
    const haze = ctx.createLinearGradient(0, 350, 0, 470)
    haze.addColorStop(0, css(sky.hor, 0))
    haze.addColorStop(1, css(sky.hor, 0.5))
    ctx.fillStyle = haze
    ctx.fillRect(bounds.minX, 350, bounds.width, 120)

    if (this.homes) {
      const y = 565 - this.homes.base.h
      const warm = Math.sin(clamp(progress * 1.15, 0, 1) * Math.PI) * 0.65
      const dusk = smoothstep(0.62, 1.0, progress) * 0.58
      tileStrip(ctx, this.homes.base, y, cam * 0.3, bounds, 1)
      tileStrip(ctx, this.homes.warm, y, cam * 0.3, bounds, warm)
      tileStrip(ctx, this.homes.dusk, y, cam * 0.3, bounds, dusk)
      // Warm Shabbat window glow coming on softly toward sundown.
      drawSpriteGlow(ctx, WORLD_W * 0.5, 430, 620, 'amber', 0.14 * smoothstep(0.45, 1.0, progress))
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
      this.hills = bakeParallax(images.hills, 130, 'rgba(255, 152, 88, 0.34)', 'rgba(130, 68, 108, 0.38)')
    }
    if (images.homes && this.homes?.src !== images.homes) {
      this.homes = bakeParallax(images.homes, 300, 'rgba(255, 140, 82, 0.28)', 'rgba(116, 62, 100, 0.32)')
    }
  }

  private drawSky(ctx: CanvasRenderingContext2D, b: WorldBounds, p: number, time: number): void {
    const sky = skyAt(p)
    const g = ctx.createLinearGradient(0, b.minY, 0, HORIZON_Y)
    const midStop = clamp((280 - b.minY) / (HORIZON_Y - b.minY), 0.2, 0.9)
    g.addColorStop(0, css(sky.top))
    g.addColorStop(midStop, css(sky.mid))
    g.addColorStop(1, css(sky.hor))
    ctx.fillStyle = g
    ctx.fillRect(b.minX - 2, b.minY - 2, b.width + 4, HORIZON_Y - b.minY + 4)
    ctx.fillStyle = css(sky.hor)
    ctx.fillRect(b.minX - 2, HORIZON_Y - 1, b.width + 4, WALL_TOP - HORIZON_Y + 80)

    // Sunset sun dipping gently toward the western hills at sundown (shkiah).
    const sunA = 1 - 0.16 * smoothstep(0.84, 1, p)
    const sunX = 880 + p * 140
    const sunY = 175 + p * 215
    drawSpriteGlow(ctx, sunX, sunY, 340, 'amber', 0.68 * sunA)
    drawSpriteGlow(ctx, sunX, sunY, 96, 'white', 0.92 * sunA)
    drawSunbeams(ctx, sunX - 24, sunY - 18, time, 0.1 * sunA)

    // Delicate early-twilight zenith glints near sundown (never dark night).
    const starA = smoothstep(0.84, 1, p) * 0.42
    if (starA > 0.01) {
      ctx.fillStyle = '#fff8df'
      const drift = time * 2
      for (const s of this.stars) {
        if (s.y > 0.34) continue
        const x = b.minX + ((((s.x * b.width + drift) % b.width) + b.width) % b.width)
        const y = b.minY + s.y * (HORIZON_Y - 140 - b.minY)
        const tw = 0.55 + 0.45 * Math.sin(time * 2.2 + s.ph)
        ctx.globalAlpha = starA * tw
        ctx.fillRect(x, y, s.s, s.s)
      }
      ctx.globalAlpha = 1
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
    // Warm sundown glow over the foreground (stays warm golden-rose, never night black).
    const dusk = smoothstep(0.6, 1, p) * 0.14
    if (dusk > 0.005) {
      ctx.fillStyle = `rgba(92, 48, 86, ${dusk})`
      ctx.fillRect(b.minX, WALL_TOP - 20, b.width, b.maxY - WALL_TOP + 20)
    }
    const warm = Math.sin(clamp(p * 1.15, 0, 1) * Math.PI) * 0.14
    if (warm > 0.005) {
      ctx.fillStyle = `rgba(255, 134, 72, ${warm})`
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
    const hop = celebrating ? Math.abs(Math.sin(runner.finishTime * 5.5)) * 24 : 0
    const air = Math.max(this.airBlend, celebrating ? 0.68 : 0)

    softShadow(
      ctx,
      sx - 2,
      GROUND_Y + 5,
      36 * (1 - 0.34 * h),
      8,
      0.32 * (1 - 0.56 * Math.min(1, (lift + hop) / JUMP_PX)),
    )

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

    const lean =
      (celebrating ? -0.05 : 0.14) +
      (air > 0.5 ? 0.05 : 0) -
      stumbleK * 0.45 * Math.sin(stumbleK * Math.PI * 0.9 + 0.4)
    const bounce = air > 0.5 || celebrating ? 0 : Math.abs(Math.sin(phase)) * 3.5

    const ink = '#462d1e'
    const taperPoly = (
      x1: number,
      y1: number,
      r1: number,
      x2: number,
      y2: number,
      r2: number,
      fill: string | CanvasGradient,
      strokeW = 1.6,
    ): void => {
      const dx = x2 - x1
      const dy = y2 - y1
      const len = Math.hypot(dx, dy) || 1
      const nx = -dy / len
      const ny = dx / len
      ctx.beginPath()
      ctx.moveTo(x1 + nx * r1, y1 + ny * r1)
      ctx.lineTo(x2 + nx * r2, y2 + ny * r2)
      ctx.arc(x2, y2, r2, Math.atan2(ny, nx), Math.atan2(-ny, -nx), true)
      ctx.lineTo(x1 - nx * r1, y1 - ny * r1)
      ctx.arc(x1, y1, r1, Math.atan2(-ny, -nx), Math.atan2(ny, nx), true)
      ctx.closePath()
      ctx.fillStyle = fill
      ctx.fill()
      ctx.strokeStyle = ink
      ctx.lineWidth = strokeW
      ctx.stroke()
    }

    ctx.save()
    ctx.translate(sx, footY - hop)
    ctx.scale(scaleX, scaleY)

    const hipY = -61 - bounce
    const legLen1 = 29
    const legLen2 = 29

    const legPose = (psi: number, airFront: boolean): { t: number; s: number } => {
      const runT = 0.88 * Math.sin(psi)
      const runS = runT - (0.24 + 0.92 * Math.max(0, Math.cos(psi)))
      const idleT = 0.05 * Math.sin(psi)
      const baseT = celebrating ? idleT : runT
      const baseS = celebrating ? idleT : runS
      const airT = airFront ? 1.05 : -0.58
      const airS = airFront ? -0.22 : -1.85
      return { t: lerp(baseT, airT, air), s: lerp(baseS, airS, air) }
    }

    const drawLeg = (pose: { t: number; s: number }, isFront: boolean): void => {
      const hx = isFront ? 2 : -3
      const kx = hx + Math.sin(pose.t) * legLen1
      const ky = hipY + Math.cos(pose.t) * legLen1
      const fx = kx + Math.sin(pose.s) * legLen2
      const fy = ky + Math.cos(pose.s) * legLen2
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'

      const pantsGrad = ctx.createLinearGradient(hx - 10, hipY, fx + 10, fy)
      pantsGrad.addColorStop(0, isFront ? '#2e417b' : '#1b264d')
      pantsGrad.addColorStop(1, isFront ? '#1f2e59' : '#151e3d')

      // Seamless continuous sculpted trousers (no overlapping knee/hip capsule seams)
      const cx2 = fx
      const cy2 = fy - 4
      const tdx = kx - hx
      const tdy = ky - hipY
      const tlen = Math.hypot(tdx, tdy) || 1
      const tnx = -tdy / tlen
      const tny = tdx / tlen
      const sdx = cx2 - kx
      const sdy = cy2 - ky
      const slen = Math.hypot(sdx, sdy) || 1
      const snx = -sdy / slen
      const sny = sdx / slen
      const mx = (tnx + snx) * 0.5
      const my = (tny + sny) * 0.5
      const mlen = Math.hypot(mx, my) || 1
      const knx = mx / mlen
      const kny = my / mlen

      const rHip = 9.4
      const rKnee = 7.6
      const rAnkle = 6.3

      ctx.beginPath()
      ctx.moveTo(hx - tnx * rHip, hipY - tny * rHip)
      ctx.quadraticCurveTo(hx, hipY - 7, hx + tnx * rHip, hipY + tny * rHip)
      ctx.quadraticCurveTo(
        (hx + kx) * 0.5 + tnx * 8.5,
        (hipY + ky) * 0.5 + tny * 8.5,
        kx + knx * rKnee,
        ky + kny * rKnee,
      )
      ctx.quadraticCurveTo(
        (kx + cx2) * 0.5 + snx * 7,
        (ky + cy2) * 0.5 + sny * 7,
        cx2 + snx * rAnkle,
        cy2 + sny * rAnkle,
      )
      ctx.lineTo(cx2 - snx * rAnkle, cy2 - sny * rAnkle)
      ctx.quadraticCurveTo(
        (kx + cx2) * 0.5 - snx * 6.8,
        (ky + cy2) * 0.5 - sny * 6.8,
        kx - knx * (rKnee * 0.92),
        ky - kny * (rKnee * 0.92),
      )
      ctx.quadraticCurveTo(
        (hx + kx) * 0.5 - tnx * 8.2,
        (hipY + ky) * 0.5 - tny * 8.2,
        hx - tnx * rHip,
        hipY - tny * rHip,
      )
      ctx.closePath()
      ctx.fillStyle = pantsGrad
      ctx.fill()
      ctx.strokeStyle = ink
      ctx.lineWidth = 1.55
      ctx.stroke()

      // Subtle sunset thigh highlight & knee fold crease
      if (isFront) {
        ctx.strokeStyle = 'rgba(255, 224, 178, 0.34)'
        ctx.lineWidth = 1.2
        ctx.beginPath()
        ctx.moveTo(hx + tnx * 6 + tdx * 0.18, hipY + tny * 6 + tdy * 0.18)
        ctx.lineTo(kx + knx * 5, ky + kny * 5)
        ctx.stroke()
      }
      ctx.strokeStyle = 'rgba(18, 24, 52, 0.42)'
      ctx.lineWidth = 1.15
      ctx.beginPath()
      ctx.moveTo(kx - knx * (rKnee * 0.72), ky - kny * (rKnee * 0.72))
      ctx.lineTo(kx - knx * 1.5, ky - kny * 1.5)
      ctx.stroke()

      // Ivory sock cuff at ankle
      ctx.fillStyle = '#f8f2e4'
      ctx.strokeStyle = ink
      ctx.lineWidth = 1.2
      roundRectPath(ctx, fx - 4.2, fy - 6.5, 8.6, 7.5, 3)
      ctx.fill()
      ctx.stroke()

      // Sculpted chestnut leather Shabbat shoe
      ctx.save()
      ctx.translate(fx + 3.5, fy + 0.8)
      ctx.rotate(pose.s * -0.32)
      // Sole
      ctx.fillStyle = '#2d1c13'
      roundRectPath(ctx, -9, 2.5, 22, 4.2, 2)
      ctx.fill()
      // Vamp body
      const shoeG = ctx.createLinearGradient(0, -6, 0, 4)
      shoeG.addColorStop(0, isFront ? '#7e4d31' : '#5e3823')
      shoeG.addColorStop(1, isFront ? '#54301d' : '#3e2315')
      ctx.fillStyle = shoeG
      ctx.strokeStyle = ink
      ctx.lineWidth = 1.45
      ctx.beginPath()
      ctx.moveTo(-8.5, 3)
      ctx.lineTo(-8.5, -3)
      ctx.quadraticCurveTo(-2, -6.5, 5, -4.5)
      ctx.quadraticCurveTo(13, -3.5, 13.5, 1.5)
      ctx.quadraticCurveTo(13.5, 3.5, 10, 3.5)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      // Subtle toe shine
      ctx.fillStyle = 'rgba(255, 232, 200, 0.28)'
      ctx.beginPath()
      ctx.ellipse(7.5, -1, 3.2, 1.3, 0.2, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }

    const backLeg = legPose(phase + Math.PI, false)
    const frontLeg = legPose(phase, true)
    drawLeg(backLeg, false)

    const armPose = (psi: number, front: boolean): { a: number; f: number } => {
      const swing = -0.82 * Math.sin(psi)
      const runA = swing
      const runF = swing + 1.05
      let a = celebrating ? 2.65 + 0.14 * Math.sin(time * 9 + (front ? 0 : 1.4)) : runA
      let f = celebrating ? a + 0.15 : runF
      const jumpA = front ? 1.42 : -0.78
      const jumpF = front ? 2.24 : 0.36
      a = lerp(a, jumpA, celebrating ? 0 : air)
      f = lerp(f, jumpF, celebrating ? 0 : air)
      if (stumbleK > 0) {
        const fl = Math.sin(time * 20 + (front ? 0 : 2))
        a = lerp(a, 1.3 + fl * 0.55, stumbleK)
        f = lerp(f, 1.8 + fl * 0.55, stumbleK)
      }
      return { a, f }
    }

    // Torso (rotates softly from hips).
    ctx.save()
    ctx.translate(0, hipY)
    ctx.rotate(lean)

    const drawArm = (pose: { a: number; f: number }, tone: 'back' | 'front'): void => {
      const sxo = tone === 'front' ? 2 : 5
      const syo = -41
      const ex = sxo + Math.sin(pose.a) * 20
      const ey = syo + Math.cos(pose.a) * 20
      const hx = ex + Math.sin(pose.f) * 18
      const hy = ey + Math.cos(pose.f) * 18
      const skin = tone === 'back' ? '#dfa87c' : '#f5c69d'

      // Rolled white cotton sleeve + shaded forearm
      taperPoly(sxo, syo, 6.4, ex, ey, 5.2, tone === 'back' ? '#e5decb' : '#fffdf6', 1.45)
      taperPoly(ex, ey, 4.4, hx, hy, 3.5, skin, 1.4)

      // Crisp folded shirt sleeve band perpendicular to upper arm
      ctx.save()
      ctx.translate(ex, ey)
      ctx.rotate(-pose.a)
      ctx.fillStyle = tone === 'back' ? '#dcd3bd' : '#f5edda'
      ctx.strokeStyle = ink
      ctx.lineWidth = 1.15
      roundRectPath(ctx, -6, -2.6, 12, 4.6, 2)
      ctx.fill()
      ctx.stroke()
      ctx.restore()

      // Soft rounded hand with thumb hint
      ctx.fillStyle = skin
      ctx.strokeStyle = ink
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.ellipse(hx, hy, 5.1, 4.1, -pose.f * 0.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }

    drawArm(armPose(phase, false), 'back')

    // Soft shirt shadow + sculpted Shabbat button shirt
    const shirtG = ctx.createLinearGradient(-14, -48, 16, 4)
    shirtG.addColorStop(0, '#ebe0ca')
    shirtG.addColorStop(0.55, '#fffcf2')
    shirtG.addColorStop(1, '#fff6df')
    ctx.fillStyle = shirtG
    ctx.strokeStyle = ink
    ctx.lineWidth = 1.65
    ctx.beginPath()
    ctx.moveTo(-13, 5)
    ctx.quadraticCurveTo(-15.5, -18, -11, -43)
    ctx.quadraticCurveTo(-2, -51, 13, -43)
    ctx.quadraticCurveTo(16.5, -20, 14, 5)
    ctx.quadraticCurveTo(0, 7, -13, 5)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    // Shirt collar & subtle button placket
    ctx.strokeStyle = 'rgba(130, 102, 74, 0.55)'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(4, -44)
    ctx.lineTo(4, -4)
    ctx.stroke()
    ctx.fillStyle = '#e8dcc0'
    for (const by of [-34, -22, -11]) {
      ctx.beginPath()
      ctx.arc(4, by, 1.35, 0, Math.PI * 2)
      ctx.fill()
    }
    // Folded collar wing
    ctx.fillStyle = '#fffdf7'
    ctx.strokeStyle = ink
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.moveTo(-3, -47)
    ctx.lineTo(8, -46)
    ctx.lineTo(1, -39)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    // Waistband + subtle buckle
    ctx.fillStyle = '#243463'
    ctx.strokeStyle = ink
    ctx.lineWidth = 1.5
    roundRectPath(ctx, -13.5, 0, 28, 10.5, 4)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#e5b84b'
    roundRectPath(ctx, 5, 2.2, 5.5, 5.8, 1.5)
    ctx.fill()

    // Neck connecting smoothly to jaw
    ctx.fillStyle = '#ebb68c'
    ctx.strokeStyle = ink
    ctx.lineWidth = 1.4
    roundRectPath(ctx, -2, -56, 10, 12, 4)
    ctx.fill()
    ctx.stroke()

    // Head (sculpted storybook child side-profile, facing right).
    const kipLift = this.landT > 0 ? (this.landT / 0.2) * 4 : 0
    const apex = Math.sin(jp * Math.PI)
    const kipBob = -kipLift - apex * 2.2 + Math.sin(phase * 2) * (air > 0.5 ? 0 : 1)
    const hdx = 3.5
    const hdy = -68

    // Chestnut nape & back curls behind head
    ctx.fillStyle = '#5d3621'
    ctx.strokeStyle = ink
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(hdx - 15, hdy + 8)
    ctx.quadraticCurveTo(hdx - 23, hdy + 1, hdx - 18, hdy - 10)
    ctx.quadraticCurveTo(hdx - 13, hdy - 21, hdx + 2, hdy - 20)
    ctx.lineTo(hdx + 2, hdy + 12)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    // Profile contour: forehead -> button nose -> smiling lips -> chin -> jaw
    const faceG = ctx.createRadialGradient(hdx + 8, hdy - 3, 3, hdx + 2, hdy, 23)
    faceG.addColorStop(0, '#fde0c2')
    faceG.addColorStop(0.75, '#f4c69c')
    faceG.addColorStop(1, '#e6ae7e')
    ctx.fillStyle = faceG
    ctx.strokeStyle = ink
    ctx.lineWidth = 1.65
    ctx.beginPath()
    ctx.moveTo(hdx - 11, hdy - 13)
    ctx.bezierCurveTo(hdx - 2, hdy - 22, hdx + 15, hdy - 18, hdx + 16.5, hdy - 5)
    // Cute child button nose
    ctx.quadraticCurveTo(hdx + 21.5, hdy - 1.5, hdx + 17.2, hdy + 2.5)
    // Gentle cheek & chin
    ctx.bezierCurveTo(hdx + 17.8, hdy + 9, hdx + 13.5, hdy + 16.5, hdx + 3, hdy + 17.5)
    ctx.quadraticCurveTo(hdx - 12, hdy + 17, hdx - 14.5, hdy + 3)
    ctx.quadraticCurveTo(hdx - 15, hdy - 7, hdx - 11, hdy - 13)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    // Rosy cheek glow
    ctx.fillStyle = 'rgba(244, 118, 108, 0.36)'
    ctx.beginPath()
    ctx.ellipse(hdx + 8.5, hdy + 5, 4.4, 3, 0.1, 0, Math.PI * 2)
    ctx.fill()

    // Detailed ear
    ctx.fillStyle = '#f0ba8d'
    ctx.strokeStyle = ink
    ctx.lineWidth = 1.35
    ctx.beginPath()
    ctx.ellipse(hdx - 4.5, hdy + 2.5, 3.6, 5, -0.15, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(hdx - 4.5, hdy + 2.5, 1.7, 0.4, Math.PI * 1.4)
    ctx.stroke()

    // Expressive eyebrow & almond eye with crisp white catchlight
    ctx.strokeStyle = '#4e2b18'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(hdx + 6.5, hdy - 8.5)
    ctx.quadraticCurveTo(hdx + 10.5, hdy - 10.8, hdx + 14.2, hdy - 8.2)
    ctx.stroke()

    if (stumbleK > 0) {
      // Surprised wince + mouth
      ctx.strokeStyle = ink
      ctx.lineWidth = 1.7
      ctx.beginPath()
      ctx.moveTo(hdx + 8, hdy - 4.5)
      ctx.lineTo(hdx + 12.5, hdy - 2.2)
      ctx.lineTo(hdx + 8, hdy + 0.2)
      ctx.stroke()
      ctx.fillStyle = '#b95a4a'
      ctx.beginPath()
      ctx.ellipse(hdx + 12.5, hdy + 9.5, 2.3, 2.5, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    } else {
      ctx.fillStyle = '#2d190f'
      ctx.beginPath()
      ctx.ellipse(hdx + 10.2, hdy - 2.2, 2.3, 3.1, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(hdx + 11, hdy - 3.3, 0.95, 0, Math.PI * 2)
      ctx.fill()
      // Cheerful smile
      ctx.strokeStyle = '#7e3c28'
      ctx.lineWidth = 1.65
      ctx.beginPath()
      ctx.moveTo(hdx + 10.5, hdy + 8)
      ctx.quadraticCurveTo(hdx + 14, hdy + 10.5, hdx + 15.8, hdy + 6.8)
      ctx.stroke()
    }

    // Layered chestnut hair crown + nape + swooping bangs (no gap behind ear)
    const hairG = ctx.createLinearGradient(hdx - 16, hdy - 22, hdx + 16, hdy - 4)
    hairG.addColorStop(0, '#5a3420')
    hairG.addColorStop(0.6, '#75462b')
    hairG.addColorStop(1, '#4b2a19')
    ctx.fillStyle = hairG
    ctx.strokeStyle = ink
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(hdx - 11.5, hdy + 13)
    ctx.quadraticCurveTo(hdx - 18.5, hdy + 6, hdx - 17, hdy - 6)
    ctx.quadraticCurveTo(hdx - 16.5, hdy - 19, hdx - 1, hdy - 21)
    ctx.quadraticCurveTo(hdx + 13, hdy - 21, hdx + 17.5, hdy - 10)
    ctx.quadraticCurveTo(hdx + 13, hdy - 8, hdx + 8, hdy - 11.5)
    ctx.quadraticCurveTo(hdx + 4, hdy - 7.5, hdx - 0.5, hdy - 11.5)
    ctx.quadraticCurveTo(hdx - 4, hdy - 6, hdx - 6.5, hdy - 2)
    ctx.quadraticCurveTo(hdx - 9, hdy + 4, hdx - 11.5, hdy + 13)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    // Warm sunset highlight lock on bangs
    ctx.strokeStyle = 'rgba(232, 168, 100, 0.48)'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(hdx + 1, hdy - 16)
    ctx.quadraticCurveTo(hdx + 8, hdy - 16.5, hdx + 13, hdy - 12.5)
    ctx.stroke()

    // Charming curling sidelock (payah) tucked gently in front of the ear
    const payahSway = Math.sin(time * 10 + phase * 0.5) * 1.0
    ctx.strokeStyle = '#5d3621'
    ctx.lineWidth = 2.4
    ctx.beginPath()
    ctx.moveTo(hdx - 0.5, hdy - 5)
    ctx.bezierCurveTo(
      hdx + 1,
      hdy + 3,
      hdx + 2.5 + payahSway,
      hdy + 9.5,
      hdx - 1 + payahSway,
      hdy + 12,
    )
    ctx.stroke()

    // Royal-blue velvet kippah with stitched gold rim hugging crown
    ctx.save()
    ctx.translate(hdx - 1.5, hdy - 17.5 + kipBob)
    ctx.rotate(-0.2)
    const kipG = ctx.createLinearGradient(0, -8, 0, 2)
    kipG.addColorStop(0, '#505bc9')
    kipG.addColorStop(1, '#29328a')
    ctx.fillStyle = kipG
    ctx.strokeStyle = ink
    ctx.lineWidth = 1.55
    ctx.beginPath()
    ctx.ellipse(0, 0, 12.5, 7.6, 0, Math.PI, 0)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.strokeStyle = '#ebbf4d'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(-11.8, -0.4)
    ctx.lineTo(11.8, -0.4)
    ctx.stroke()
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)'
    ctx.beginPath()
    ctx.ellipse(-3, -4.4, 4, 1.5, -0.25, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    drawArm(armPose(phase + Math.PI, true), 'front')
    ctx.restore()

    drawLeg(frontLeg, true)

    // Stars wobbling gently after a stumble.
    if (stumbleK > 0) {
      const hy = hipY - 68 - 25
      for (let i = 0; i < 3; i++) {
        const a = time * 7 + (i * Math.PI * 2) / 3
        sparkle(ctx, 8 + Math.cos(a) * 26, hy + Math.sin(a) * 7, 6, '#ffe27a', stumbleK)
      }
    }
    ctx.restore()

    // Silk tzitzit trailing from shirt hem with tiny knot accents.
    ctx.save()
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    for (let s = 0; s < 2; s++) {
      const chain = this.tz[s]
      ctx.beginPath()
      ctx.moveTo(chain[0].x, chain[0].y)
      for (let i = 1; i < chain.length; i++) ctx.lineTo(chain[i].x, chain[i].y)
      ctx.strokeStyle = 'rgba(70, 45, 30, 0.55)'
      ctx.lineWidth = 3.2
      ctx.stroke()
      ctx.strokeStyle = s === 0 ? '#fffdf6' : '#f1ecdc'
      ctx.lineWidth = 1.8
      ctx.stroke()
      const tip = chain[chain.length - 1]
      const mid = chain[Math.floor(chain.length * 0.55)]
      ctx.fillStyle = '#fff9ea'
      ctx.beginPath()
      ctx.arc(mid.x, mid.y, 1.6, 0, Math.PI * 2)
      ctx.arc(tip.x, tip.y, 1.7, 0, Math.PI * 2)
      ctx.fill()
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
