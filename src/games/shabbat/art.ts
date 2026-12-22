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
import boySheetUrl from '../../assets/art/shabbat/boy-sheet.webp'
import lampUrl from '../../assets/art/shabbat/lamp.webp'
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
  boy: boySheetUrl,
  lamp: lampUrl,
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

type SkyRGB = [number, number, number]
const skyOut: { top: SkyRGB; mid: SkyRGB; hor: SkyRGB } = {
  top: [0, 0, 0],
  mid: [0, 0, 0],
  hor: [0, 0, 0],
}
function mixRgbInto(out: SkyRGB, a: RGB, b: RGB, t: number): void {
  out[0] = lerp(a[0], b[0], t)
  out[1] = lerp(a[1], b[1], t)
  out[2] = lerp(a[2], b[2], t)
}
function css(c: RGB, a = 1): string {
  return `rgba(${c[0] | 0}, ${c[1] | 0}, ${c[2] | 0}, ${a})`
}
function skyAt(p: number): { top: SkyRGB; mid: SkyRGB; hor: SkyRGB } {
  const t = clamp(p, 0, 1)
  for (let i = 1; i < SKY_KEYS.length; i++) {
    const a = SKY_KEYS[i - 1]
    const b = SKY_KEYS[i]
    if (t <= b.t) {
      const k = (t - a.t) / (b.t - a.t)
      mixRgbInto(skyOut.top, a.top, b.top, k)
      mixRgbInto(skyOut.mid, a.mid, b.mid, k)
      mixRgbInto(skyOut.hor, a.hor, b.hor, k)
      return skyOut
    }
  }
  const last = SKY_KEYS[SKY_KEYS.length - 1]
  mixRgbInto(skyOut.top, last.top, last.top, 0)
  mixRgbInto(skyOut.mid, last.mid, last.mid, 0)
  mixRgbInto(skyOut.hor, last.hor, last.hor, 0)
  return skyOut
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

interface CachedGradients {
  wallShadow: CanvasGradient
  groundFalloff: CanvasGradient
  roadMaxY: number
  roadGrad: CanvasGradient | null
}
const staticGradientCache = new WeakMap<CanvasRenderingContext2D, CachedGradients>()

function getCachedGradients(ctx: CanvasRenderingContext2D): CachedGradients {
  let cached = staticGradientCache.get(ctx)
  if (!cached) {
    const wallShadow = ctx.createLinearGradient(0, SIDEWALK_Y, 0, SIDEWALK_Y + 36)
    wallShadow.addColorStop(0, 'rgba(70, 44, 28, 0.38)')
    wallShadow.addColorStop(1, 'rgba(70, 44, 28, 0)')
    const groundFalloff = ctx.createLinearGradient(0, GROUND_Y + 20, 0, WORLD_H)
    groundFalloff.addColorStop(0, 'rgba(60, 38, 26, 0)')
    groundFalloff.addColorStop(1, 'rgba(60, 38, 26, 0.28)')
    cached = { wallShadow, groundFalloff, roadMaxY: NaN, roadGrad: null }
    staticGradientCache.set(ctx, cached)
  }
  return cached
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

const BOY_CELL_W = 320
const BOY_CELL_H = 340
const BOY_COLS = 4
const BOY_DRAW_H = 180
const BOY_DRAW_W = BOY_DRAW_H * (BOY_CELL_W / BOY_CELL_H)
const BOY_FOOT_RATIO = (BOY_CELL_H - 14) / BOY_CELL_H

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
  }

  reset(): void {
    this.landT = 0
    this.takeoffT = 0
    this.airBlend = 0
    this.runnerSx = RUNNER_X
  }

  /** Step pose cleanly for static preview snapshots. */
  seedStaticPose(runner: RunnerState): void {
    this.runnerSx = this.sx(runner)
    this.airBlend = runner.jumpTime >= 0 ? 1 : 0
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

  update(dt: number, runner: RunnerState): void {
    const step = Math.min(dt, 0.05)
    if (this.landT > 0) this.landT = Math.max(0, this.landT - step)
    if (this.takeoffT > 0) this.takeoffT = Math.max(0, this.takeoffT - step)
    const airborne = runner.jumpTime >= 0 ? 1 : 0
    this.airBlend += (airborne - this.airBlend) * Math.min(1, step * 14)
    this.runnerSx = this.sx(runner)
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
    this.drawLamps(ctx, bounds, cam, progress, frame.images.lamp)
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
    const grads = getCachedGradients(ctx)
    if (b.maxY > paveBottom) {
      // Curb lip + smooth roadway extending down to viewport bottom
      ctx.fillStyle = '#9c8364'
      ctx.fillRect(b.minX - 2, paveBottom - 2, b.width + 4, 14)
      ctx.fillStyle = '#6f5944'
      ctx.fillRect(b.minX - 2, paveBottom + 10, b.width + 4, 6)
      if (grads.roadMaxY !== b.maxY || !grads.roadGrad) {
        const roadGrad = ctx.createLinearGradient(0, paveBottom + 14, 0, b.maxY)
        roadGrad.addColorStop(0, '#5a504b')
        roadGrad.addColorStop(0.35, '#433c39')
        roadGrad.addColorStop(1, '#2a2524')
        grads.roadMaxY = b.maxY
        grads.roadGrad = roadGrad
      }
      ctx.fillStyle = grads.roadGrad
      ctx.fillRect(b.minX - 2, paveBottom + 14, b.width + 4, b.maxY - paveBottom)
    }
    // Wall shadow cast on the pavement + nearer-is-darker falloff.
    ctx.fillStyle = grads.wallShadow
    ctx.fillRect(b.minX, SIDEWALK_Y, b.width, 36)
    ctx.fillStyle = grads.groundFalloff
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

  private drawLamps(
    ctx: CanvasRenderingContext2D,
    b: WorldBounds,
    cam: number,
    p: number,
    lampSprite?: HTMLImageElement,
  ): void {
    if (!this.lamp || !this.cone) return
    const useSprite = lampSprite && lampSprite.complete && lampSprite.naturalWidth > 0
    const drawH = LAMP_H + 14
    const drawW = useSprite ? drawH * (lampSprite.naturalWidth / lampSprite.naturalHeight) : LAMP_W
    const lit = 0.3 + 0.7 * smoothstep(0.2, 0.85, p)
    const scroll = cam * LAMP_FACTOR
    const first = Math.floor((scroll + b.minX - 200) / LAMP_SPACING)
    const last = Math.ceil((scroll + b.maxX + 200) / LAMP_SPACING)
    for (let n = first; n <= last; n++) {
      const x = n * LAMP_SPACING + 300 - scroll
      const top = SIDEWALK_Y + 8 - drawH
      if (useSprite) {
        ctx.drawImage(lampSprite, x - drawW / 2, top, drawW, drawH)
      } else {
        ctx.drawImage(this.lamp, x - LAMP_W / 2, SIDEWALK_Y + 6 - LAMP_H, LAMP_W, LAMP_H)
      }
      const ly = top + (useSprite ? drawH * 0.2 : 48)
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
      const dh = vis / 0.8
      drawSprite(ctx, img, x, baseY + dh * 0.06, { h: dh, anchorY: 1, alpha: bumped ? 0.82 : 1 })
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
    const { runner, images, time } = frame
    const sx = this.runnerSx
    const h = runnerHeight(runner)
    const lift = h * JUMP_PX
    const footY = GROUND_Y - lift
    const finishedRun = runner.finished && runner.finishTime < DOOR_APPROACH
    const celebrating = runner.finished && !finishedRun
    const hop = celebrating ? Math.abs(Math.sin(runner.finishTime * 5.5)) * 22 : 0
    const air = Math.max(this.airBlend, celebrating ? 0.68 : 0)

    softShadow(
      ctx,
      sx - 2,
      GROUND_Y + 5,
      38 * (1 - 0.34 * h),
      8,
      0.32 * (1 - 0.56 * Math.min(1, (lift + hop) / JUMP_PX)),
    )

    const phase = finishedRun ? time * 11 : runner.x * 0.56
    const stumbleK = runner.stumbleTimer > 0 ? runner.stumbleTimer / STUMBLE_DURATION : 0

    let scaleX = 1
    let scaleY = 1
    if (this.takeoffT > 0) {
      const k = this.takeoffT / 0.18
      scaleY = 1 + 0.08 * k
      scaleX = 1 - 0.05 * k
    }
    if (this.landT > 0) {
      const k = this.landT / 0.2
      scaleY = 1 - 0.1 * k
      scaleX = 1 + 0.09 * k
    }

    // Select painted pose frame from 4x2 watercolor sprite sheet:
    // Row 0: [0..3] 4-frame joyful run cycle
    // Row 1: 4 = crouch takeoff, 5 = mid-air joyful leap, 6 = comic stumble, 7 = arms-wide celebration
    let cell = 0
    if (celebrating) {
      cell = 7
    } else if (stumbleK > 0) {
      cell = 6
    } else if (this.takeoffT > 0.11 && lift < 34) {
      cell = 4
    } else if (air > 0.25) {
      cell = 5
    } else {
      cell = ((Math.floor(phase / (Math.PI * 0.5)) % 4) + 4) % 4
    }

    const bounce = air > 0.25 || celebrating || stumbleK > 0 ? 0 : Math.abs(Math.sin(phase)) * 3.5
    const tilt = stumbleK > 0 ? -stumbleK * 0.12 * Math.sin(stumbleK * Math.PI) : 0

    ctx.save()
    ctx.translate(sx, footY - hop - bounce)
    if (tilt !== 0) ctx.rotate(tilt)
    ctx.scale(scaleX, scaleY)

    if (celebrating) {
      drawSpriteGlow(ctx, 0, -82, 130, 'gold', 0.26)
    }

    const sheet = images.boy
    if (sheet && sheet.complete && sheet.naturalWidth > 0) {
      const col = cell % BOY_COLS
      const row = Math.floor(cell / BOY_COLS)
      ctx.drawImage(
        sheet,
        col * BOY_CELL_W,
        row * BOY_CELL_H,
        BOY_CELL_W,
        BOY_CELL_H,
        -BOY_DRAW_W * 0.5,
        -BOY_DRAW_H * BOY_FOOT_RATIO + 4,
        BOY_DRAW_W,
        BOY_DRAW_H,
      )
    }

    // Comic golden stars wobbling gently after a stumble.
    if (stumbleK > 0) {
      const hy = -164
      for (let i = 0; i < 3; i++) {
        const a = time * 7 + (i * Math.PI * 2) / 3
        sparkle(ctx, 8 + Math.cos(a) * 28, hy + Math.sin(a) * 7, 6.5, '#ffe27a', stumbleK)
      }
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
