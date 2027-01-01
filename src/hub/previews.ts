import {
  ParticlePool,
  SpotlightMask,
  WORLD_H,
  WORLD_W,
  drawCandleFlame,
  drawSprite,
  drawSpriteGlow,
  drawSunbeams,
  loadImage,
  mulberry32,
  type ViewportState,
} from '../engine'

import sukkahDay from '../assets/art/sukkah-day.webp'
import sukkahPalm from '../assets/art/sukkah/palm.webp'
import sukkahWallWood from '../assets/art/sukkah/wall-wood-panels.webp'
import hanukkahNight from '../assets/art/hanukkah-room-night.webp'
import hanukkahMenorah from '../assets/art/hanukkah/menorah.webp'
import havdalahNight from '../assets/art/havdalah-night.webp'
import havdalahTray from '../assets/art/havdalah/silver-tray.webp'
import havdalahCup from '../assets/art/havdalah/kiddush-cup.webp'
import havdalahSpice from '../assets/art/havdalah/spice-tower.webp'
import havdalahCandle from '../assets/art/havdalah/braided-candle.webp'
import pesachLiving from '../assets/art/pesach/room-01-living.webp'
import pesachBread from '../assets/art/pesach/food-bread.webp'
import pesachMatzah from '../assets/art/pesach/food-matzah.webp'
import brachotBg from '../assets/art/brachot-bg.webp'
import brachotPlate from '../assets/art/pesach/cover-plate.webp'
import brachotChallah from '../assets/art/pesach/food-challah.webp'
import brachotApple from '../assets/art/pesach/food-apple.webp'
import brachotCarrot from '../assets/art/pesach/food-carrot.webp'
import brachotWater from '../assets/art/brachot/food-water.webp'
import brachotGrapeJuice from '../assets/art/brachot/food-grapejuice.webp'
import {
  drawCandleWithFlames,
  drawCupWithLiquid,
  drawFourPointStar,
  drawGoldenHalo,
  drawLanternGlow,
  drawTray,
  drawWinePuddle,
} from '../games/havdalah/art'
import {
  CANDLE_SLOT_POS,
  CANDLE_DRAW_H,
  CUP_ON_TRAY,
  CUP_DRAW_H,
  CUP_PUDDLE,
  ITEMS,
  LANTERNS,
  SLOTS,
  STAR_POSITIONS,
  TRAY_CENTER,
} from '../games/havdalah/layout'
import {
  ART_SOURCES as SHABBAT_SOURCES,
  ShabbatRenderer,
  type ArtImages as ShabbatImages,
} from '../games/shabbat/art'
import { createInitialRunner } from '../games/shabbat/engine'
import {
  HIGH_REWARD_HEIGHT,
  LOW_REWARD_MAX_HEIGHT,
  LOW_WALLET_HEIGHT,
  TRACK_LENGTH,
  type CourseFeature,
} from '../games/shabbat/model'
import {
  REGALIM_ART_SOURCES,
  computeBoardLayout,
  drawBoardFrame,
  drawJerusalemAnchor,
  drawPilgrimGroup,
  drawPuzzleTile,
  drawRegelBackdrop,
  drawVillageAnchor,
  sampleProcessionPose,
  type RegalimImages,
} from '../games/regalim/art'
import { REGALIM_LEVELS, evaluateGrid, tileKey, type GridTile } from '../games/regalim/model'

export const PREVIEW_W = 640
export const PREVIEW_H = 360

export type PreviewKind =
  | 'sukkah'
  | 'hanukkah'
  | 'pesach'
  | 'shabbat'
  | 'brachot'
  | 'havdalah'
  | 'regalim'
export type PreviewImages = Partial<Record<string, HTMLImageElement>>

export interface PreviewState {
  particles: ParticlePool
  spot: SpotlightMask
  vp: ViewportState
  rnd: () => number
  shabbat: ShabbatRenderer
}

const PREVIEW_SOURCES: Record<PreviewKind, Record<string, string>> = {
  sukkah: { bg: sukkahDay, palm: sukkahPalm, wall: sukkahWallWood },
  hanukkah: { bg: hanukkahNight, menorah: hanukkahMenorah },
  pesach: { bg: pesachLiving, bread: pesachBread, matzah: pesachMatzah },
  shabbat: SHABBAT_SOURCES,
  brachot: {
    bg: brachotBg,
    plate: brachotPlate,
    challah: brachotChallah,
    apple: brachotApple,
    carrot: brachotCarrot,
    water: brachotWater,
    grapejuice: brachotGrapeJuice,
  },
  havdalah: {
    bg: havdalahNight,
    tray: havdalahTray,
    cup: havdalahCup,
    spice: havdalahSpice,
    candle: havdalahCandle,
  },
  regalim: REGALIM_ART_SOURCES,
}

let sharedShabbatRenderer: ShabbatRenderer | null = null

function getShabbatRenderer(): ShabbatRenderer {
  if (!sharedShabbatRenderer) sharedShabbatRenderer = new ShabbatRenderer()
  return sharedShabbatRenderer
}

function createPreviewState(seed: number): PreviewState {
  const vp: ViewportState = {
    cssW: PREVIEW_W,
    cssH: PREVIEW_H,
    dpr: 1,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    worldBounds: { minX: 0, maxX: PREVIEW_W, minY: 0, maxY: PREVIEW_H, width: PREVIEW_W, height: PREVIEW_H },
    isPortrait: false,
    isLowPower: false,
    reducedMotion: true,
  }
  return {
    particles: new ParticlePool(90),
    spot: new SpotlightMask(),
    vp,
    rnd: mulberry32(seed),
    shabbat: getShabbatRenderer(),
  }
}

function fillFallback(ctx: CanvasRenderingContext2D, c1: string, c2: string): void {
  const g = ctx.createLinearGradient(0, 0, 0, PREVIEW_H)
  g.addColorStop(0, c1)
  g.addColorStop(1, c2)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, PREVIEW_W, PREVIEW_H)
}

function softGroundShadow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number): void {
  ctx.fillStyle = 'rgba(60, 30, 10, 0.28)'
  ctx.beginPath()
  ctx.ellipse(x, y, rx, rx * 0.14, 0, 0, Math.PI * 2)
  ctx.fill()
}

/* ------------------------------------------------------------------ Sukkah */

export function drawSukkahPreview(
  ctx: CanvasRenderingContext2D,
  time: number,
  imgs: PreviewImages,
  st: PreviewState,
): void {
  if (imgs.bg) ctx.drawImage(imgs.bg, 0, 0, PREVIEW_W, PREVIEW_H)
  else fillFallback(ctx, '#f6e3a8', '#8fb760')

  ctx.save()
  ctx.scale(0.5, 0.5)
  drawSunbeams(ctx, 1000, -50, time, 0.085)
  ctx.restore()

  const cx = 235
  const ground = 298
  const top = 204

  softGroundShadow(ctx, cx + 10, ground + 2, 100)

  // back wall: hand-painted cedar planks
  if (imgs.wall && imgs.wall.complete && imgs.wall.naturalWidth > 0) {
    ctx.drawImage(imgs.wall, cx - 70, top, 140, ground - top - 8)
  } else {
    const wallG = ctx.createLinearGradient(0, top, 0, ground)
    wallG.addColorStop(0, '#8d6035')
    wallG.addColorStop(1, '#b98a52')
    ctx.fillStyle = wallG
    ctx.fillRect(cx - 70, top, 140, ground - top - 8)
  }

  const shade = ctx.createLinearGradient(0, top, 0, top + 40)
  shade.addColorStop(0, 'rgba(30, 20, 8, 0.45)')
  shade.addColorStop(1, 'rgba(30, 20, 8, 0)')
  ctx.fillStyle = shade
  ctx.fillRect(cx - 70, top, 140, 40)

  // lantern
  const swing = 0.08
  const hx = cx + 6
  const hy = top + 4
  const lx = hx + Math.sin(swing) * 40
  const ly = hy + Math.cos(swing) * 40
  ctx.strokeStyle = '#4a3320'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(hx, hy)
  ctx.lineTo(lx, ly - 7)
  ctx.stroke()
  drawSpriteGlow(ctx, lx, ly, 52, 'amber', 0.62)
  ctx.save()
  ctx.translate(lx, ly)
  ctx.rotate(swing)
  ctx.fillStyle = '#3a2a1a'
  ctx.fillRect(-5, -7, 10, 2.5)
  ctx.fillRect(-5, 6, 10, 2.5)
  ctx.fillStyle = '#ffd47a'
  ctx.fillRect(-4, -4.5, 8, 11)
  ctx.fillStyle = 'rgba(255, 250, 220, 0.9)'
  ctx.fillRect(-2, -2.5, 4, 6)
  ctx.restore()

  // schach palm canopy
  const palm = imgs.palm
  const fronds = 8
  for (let i = 0; i < fronds; i++) {
    const u = i / (fronds - 1)
    const x = cx - 84 + u * 168
    const tilt = (u - 0.5) * 0.5
    if (palm) {
      drawSprite(ctx, palm, x, top - 2 + (i % 2) * 3, { w: 74, anchorY: 0.62, rot: tilt, alpha: 0.97 })
    } else {
      ctx.fillStyle = '#5f8a3a'
      ctx.beginPath()
      ctx.ellipse(x, top - 4, 30, 8, tilt, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // cedar beam + posts
  ctx.fillStyle = '#6f4724'
  ctx.fillRect(cx - 80, top - 1, 160, 7)
  ctx.fillStyle = '#9a6a38'
  ctx.fillRect(cx - 80, top - 1, 160, 2.5)
  for (const px of [cx - 76, cx + 68]) {
    const g = ctx.createLinearGradient(px, 0, px + 8, 0)
    g.addColorStop(0, '#7a5028')
    g.addColorStop(1, '#a87640')
    ctx.fillStyle = g
    ctx.fillRect(px, top, 8, ground - top - 6)
  }

  // stone footing
  for (let i = 0; i < 9; i++) {
    const x = cx - 84 + i * 19
    ctx.fillStyle = i % 2 ? '#c9bfa6' : '#b4aa92'
    ctx.beginPath()
    ctx.roundRect(x, ground - 11, 18, 12, 3)
    ctx.fill()
    ctx.strokeStyle = 'rgba(80, 70, 50, 0.45)'
    ctx.lineWidth = 1
    ctx.stroke()
  }

  // subtle static leaves
  st.particles.clear()
  for (let i = 0; i < 6; i++) {
    st.particles.spawn({
      kind: 'leaf',
      x: cx - 72 + st.rnd() * 144,
      y: top + 14 + st.rnd() * 68,
      size: 3.2 + st.rnd() * 1.8,
      rot: st.rnd() * 3,
      life: 10,
      color: '#7aa24a',
      alpha: 0.78,
    })
  }
  st.particles.draw(ctx, time)

  ctx.fillStyle = 'rgba(255, 214, 120, 0.07)'
  ctx.fillRect(0, 0, PREVIEW_W, PREVIEW_H)
}

/* ---------------------------------------------------------------- Hanukkah */

const HK_CROP = { x: 280, y: 110, w: 720, h: 405 }
const HK_RECTS: Array<[number, number, number, number]> = [
  [54, 138, 120, 130],
  [254, 100, 98, 285],
  [471, 138, 122, 130],
]

const HK_CUP_RATIOS = [0.0514, 0.1594, 0.2666, 0.3739, 0.5, 0.6254, 0.7334, 0.8414, 0.9494]
const HK_COLORS = ['#e0453a', '#f28a2a', '#f6d238', '#46b04f', '#f6f1e4', '#1fb5a6', '#3a7fe0', '#8a52d6', '#ee6fa6']

function drawMenorah(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  time: number,
  sprite?: HTMLImageElement,
): void {
  if (sprite && sprite.complete && sprite.naturalWidth > 0) {
    const mw = 128
    const mh = 112
    ctx.drawImage(sprite, cx - mw * 0.5, baseY - mh, mw, mh)
    HK_CUP_RATIOS.forEach((r, idx) => {
      const x = cx + (r - 0.5) * mw
      const y = baseY - mh * (1 - (idx === 4 ? 0.022 : 0.084))
      ctx.fillStyle = HK_COLORS[idx]
      ctx.fillRect(x - 2.2, y - 16, 4.4, 17)
      drawCandleFlame(ctx, x, y - 17, time, {
        scale: idx === 4 ? 0.42 : 0.38,
        seed: idx * 1.3,
        haloRadius: 22,
        intensity: 0.9,
      })
    })
    return
  }
  ctx.save()
  ctx.translate(cx, baseY)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  const arm = (side: number, dx: number): void => {
    ctx.beginPath()
    ctx.moveTo(0, -10)
    ctx.bezierCurveTo(side * dx * 0.55, -3, side * dx, -12, side * dx, -40)
    ctx.stroke()
  }

  for (const pass of [0, 1]) {
    ctx.strokeStyle = pass === 0 ? '#8a5c12' : '#e8b840'
    ctx.lineWidth = pass === 0 ? 4.6 : 2.6
    for (let i = 1; i <= 4; i++) {
      arm(-1, i * 14)
      arm(1, i * 14)
    }
    ctx.beginPath()
    ctx.moveTo(0, -4)
    ctx.lineTo(0, -56)
    ctx.stroke()
  }
  ctx.strokeStyle = '#fff0b0'
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.moveTo(-1, -6)
  ctx.lineTo(-1, -52)
  ctx.stroke()

  ctx.fillStyle = '#c8922a'
  ctx.beginPath()
  ctx.moveTo(-20, 0)
  ctx.lineTo(-10, -9)
  ctx.lineTo(10, -9)
  ctx.lineTo(20, 0)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#f0cf6e'
  ctx.fillRect(-12, -9, 24, 2)

  const cups: Array<[number, number]> = []
  for (let i = -4; i <= 4; i++) {
    cups.push(i === 0 ? [0, -56] : [i * 14, -40])
  }
  cups.forEach(([x, y], idx) => {
    ctx.fillStyle = '#d9a63a'
    ctx.fillRect(x - 4, y - 1, 8, 3)
    ctx.fillStyle = '#fff1d0'
    ctx.fillRect(x - 1.7, y - 11, 3.4, 11)
    drawCandleFlame(ctx, x, y - 11, time, { scale: 0.4, seed: idx * 1.3, haloRadius: 24, intensity: 0.9 })
  })
  ctx.restore()
}

export function drawHanukkahPreview(
  ctx: CanvasRenderingContext2D,
  time: number,
  imgs: PreviewImages,
  st: PreviewState,
): void {
  if (imgs.bg) {
    ctx.drawImage(imgs.bg, HK_CROP.x, HK_CROP.y, HK_CROP.w, HK_CROP.h, 0, 0, PREVIEW_W, PREVIEW_H)
  } else {
    fillFallback(ctx, '#2a3160', '#1b1a33')
  }

  st.particles.clear()
  for (let i = 0; i < 36; i++) {
    const r = HK_RECTS[i % HK_RECTS.length]
    st.particles.spawn({
      kind: 'snow',
      x: r[0] + st.rnd() * r[2],
      y: r[1] + st.rnd() * r[3],
      size: 1 + st.rnd() * 1.4,
      life: 10,
      color: '#f4f8ff',
      alpha: 0.85,
    })
  }
  ctx.save()
  ctx.beginPath()
  for (const [x, y, w, h] of HK_RECTS) ctx.rect(x, y, w, h)
  ctx.clip()
  st.particles.draw(ctx, time)
  ctx.restore()

  drawSpriteGlow(ctx, 320, 270, 190, 'amber', 0.34)

  const tx = 236
  const tw = 168
  ctx.fillStyle = '#4a2f1c'
  ctx.fillRect(tx + 8, 306, 7, 54)
  ctx.fillRect(tx + tw - 15, 306, 7, 54)
  ctx.fillStyle = '#7b5130'
  ctx.beginPath()
  ctx.roundRect(tx, 298, tw, 9, 3)
  ctx.fill()
  ctx.fillStyle = '#a77a4a'
  ctx.fillRect(tx + 2, 298, tw - 4, 2)

  const refl = ctx.createRadialGradient(320, 303, 4, 320, 303, 80)
  refl.addColorStop(0, 'rgba(255, 210, 110, 0.55)')
  refl.addColorStop(1, 'rgba(255, 190, 80, 0)')
  ctx.fillStyle = refl
  ctx.beginPath()
  ctx.ellipse(320, 303, 82, 6, 0, 0, Math.PI * 2)
  ctx.fill()

  drawMenorah(ctx, 320, 298, time, imgs.menorah)
  drawSpriteGlow(ctx, 320, 255, 120, 'gold', 0.24)
}

/* ------------------------------------------------------------------ Pesach */

export function drawPesachPreview(
  ctx: CanvasRenderingContext2D,
  time: number,
  imgs: PreviewImages,
  st: PreviewState,
): void {
  if (imgs.bg) ctx.drawImage(imgs.bg, 0, 0, PREVIEW_W, PREVIEW_H)
  else fillFallback(ctx, '#7f9d84', '#6a4a30')

  if (imgs.matzah) {
    drawSprite(ctx, imgs.matzah, 325, 268, { h: 34, anchorY: 1, rot: -0.06, shadowAlpha: 0.2 })
    drawSprite(ctx, imgs.matzah, 520, 210, { h: 30, anchorY: 1, rot: 0.1, shadowAlpha: 0.2 })
  }
  if (imgs.bread) {
    drawSprite(ctx, imgs.bread, 150, 262, { h: 34, anchorY: 1, rot: 0.05, shadowAlpha: 0.2 })
  }

  const sx = 472
  const sy = 222
  st.spot.render(ctx, st.vp, sx, sy, 118, time, 0.84)

  st.particles.clear()
  for (let i = 0; i < 16; i++) {
    const a = st.rnd() * Math.PI * 2
    const r = Math.sqrt(st.rnd()) * 84
    st.particles.spawn({
      kind: 'sparkle',
      x: sx + Math.cos(a) * r,
      y: sy + Math.sin(a) * r * 0.8,
      size: 2.2 + st.rnd() * 2.4,
      rot: st.rnd() * 3,
      life: 10,
      color: i % 2 ? '#fff6cc' : '#ffe28a',
      alpha: 0.92,
    })
  }
  st.particles.draw(ctx, time)
}

/* ----------------------------------------------------------------- Shabbat */

const SHABBAT_PREVIEW_X = TRACK_LENGTH - 38
const SHABBAT_PREVIEW_COURSE: readonly CourseFeature[] = [
  { kind: 'obstacle', id: 'wallet', band: 'low', x: SHABBAT_PREVIEW_X + 2, clearance: LOW_WALLET_HEIGHT },
  { kind: 'reward', id: 'challah', band: 'high', x: SHABBAT_PREVIEW_X + 24, clearance: HIGH_REWARD_HEIGHT },
  { kind: 'reward', id: 'candles', band: 'low', x: SHABBAT_PREVIEW_X + 46, clearance: LOW_REWARD_MAX_HEIGHT },
]

export function drawShabbatPreview(
  ctx: CanvasRenderingContext2D,
  time: number,
  imgs: PreviewImages,
  st: PreviewState,
): void {
  const runner = createInitialRunner(1)
  runner.x = SHABBAT_PREVIEW_X
  runner.jumpTime = 0.86
  runner.speed = 35

  st.shabbat.seedStaticPose(runner)

  ctx.save()
  ctx.scale(0.5, 0.5)
  st.shabbat.draw(
    ctx,
    { minX: 0, maxX: WORLD_W, minY: 0, maxY: WORLD_H, width: WORLD_W, height: WORLD_H },
    {
      images: imgs as ShabbatImages,
      course: SHABBAT_PREVIEW_COURSE,
      runner,
      time,
    },
  )
  ctx.restore()
}

/* ----------------------------------------------------------------- Brachot */

export function drawBrachotPreview(
  ctx: CanvasRenderingContext2D,
  time: number,
  imgs: PreviewImages,
  st: PreviewState,
): void {
  if (imgs.bg) ctx.drawImage(imgs.bg, 0, 0, PREVIEW_W, PREVIEW_H)
  else fillFallback(ctx, '#f5e6c8', '#b8834b')

  ctx.save()
  ctx.scale(0.5, 0.5)
  drawSunbeams(ctx, 420, -40, time, 0.08)
  ctx.restore()

  drawSpriteGlow(ctx, 320, 222, 160, 'gold', 0.34)

  // Plate & challah centerpiece on the sunlit table runner
  if (imgs.plate) {
    drawSprite(ctx, imgs.plate, 320, 266, { w: 170, anchorY: 0.72, shadowAlpha: 0.2 })
  }
  if (imgs.challah) {
    drawSprite(ctx, imgs.challah, 320, 250, { h: 82, anchorY: 0.92, shadowAlpha: 0.2 })
  }
  // Flanking classic brachot foods: grape juice, apple, carrot, water
  if (imgs.grapejuice) {
    drawSprite(ctx, imgs.grapejuice, 178, 258, { h: 82, anchorY: 1, shadowAlpha: 0.22 })
  }
  if (imgs.apple) {
    drawSprite(ctx, imgs.apple, 232, 272, { h: 58, anchorY: 1, rot: -0.06, shadowAlpha: 0.2 })
  }
  if (imgs.carrot) {
    drawSprite(ctx, imgs.carrot, 412, 274, { h: 58, anchorY: 1, rot: 0.08, shadowAlpha: 0.2 })
  }
  if (imgs.water) {
    drawSprite(ctx, imgs.water, 468, 258, { h: 80, anchorY: 1, shadowAlpha: 0.22 })
  }

  // Subtle warm sparkles over the sunlit table
  st.particles.clear()
  for (let i = 0; i < 12; i++) {
    st.particles.spawn({
      kind: 'sparkle',
      x: 150 + st.rnd() * 340,
      y: 130 + st.rnd() * 110,
      size: 2.2 + st.rnd() * 2.2,
      rot: st.rnd() * 3,
      life: 10,
      color: i % 2 ? '#fff6cc' : '#fbbf24',
      alpha: 0.88,
    })
  }
  st.particles.draw(ctx, time)
}

/* ----------------------------------------------------------------- Havdalah */

export function drawHavdalahPreview(
  ctx: CanvasRenderingContext2D,
  time: number,
  imgs: PreviewImages,
  st: PreviewState,
): void {
  if (imgs.bg) ctx.drawImage(imgs.bg, 0, 0, PREVIEW_W, PREVIEW_H)
  else fillFallback(ctx, '#232a58', '#0d1228')

  ctx.save()
  ctx.scale(0.5, 0.5)

  // Final night sky: golden stars + a soft star wash.
  for (let i = 0; i < 3; i++) {
    const p = STAR_POSITIONS[i]
    drawSpriteGlow(ctx, p.x, p.y, 44, 'gold', 0.3)
    ctx.fillStyle = '#ffe27a'
    drawFourPointStar(ctx, p.x, p.y, 15, 3.6)
    ctx.fill()
  }
  for (let i = 0; i < 18; i++) {
    const x = 90 + st.rnd() * 1100
    const y = 34 + st.rnd() * 212
    drawFourPointStar(ctx, x, y, 1.8 + st.rnd() * 2.2, 0.6)
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,243,194,0.85)' : 'rgba(223,232,255,0.7)'
    ctx.fill()
  }

  // Wrought-iron terrace lanterns glowing warm.
  for (const l of LANTERNS) drawLanternGlow(ctx, l.x, l.y, time, 1)

  // Silver tray, brimming ruby cup, besamim tower & blazing braided candle.
  drawGoldenHalo(ctx, TRAY_CENTER.x, TRAY_CENTER.y - 8, 318, 112, time, { alpha: 0.45 })
  drawTray(ctx, imgs.tray)
  drawWinePuddle(ctx, CUP_PUDDLE.x, CUP_PUDDLE.y, 1, time)
  drawCupWithLiquid(ctx, imgs.cup, CUP_ON_TRAY.x, CUP_ON_TRAY.y, CUP_DRAW_H, { liquid: 1 })
  if (imgs.spice) {
    drawSprite(ctx, imgs.spice, SLOTS.spices.x, SLOTS.spices.y, {
      h: ITEMS['spice-tower'].trayH,
      shadowAlpha: 0.24,
    })
  }
  drawCandleWithFlames(ctx, imgs.candle, CANDLE_SLOT_POS.x, CANDLE_SLOT_POS.y, 0, time, 1, CANDLE_DRAW_H)

  // Warm fireflies drifting over the terrace.
  for (let i = 0; i < 14; i++) {
    const x = 220 + st.rnd() * 860
    const y = 420 + st.rnd() * 220
    const tw = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(time * 2.3 + i * 1.7))
    drawSpriteGlow(ctx, x, y, 12 + tw * 10, 'gold', 0.4 * tw)
    ctx.fillStyle = `rgba(255,248,206,${0.7 * tw})`
    ctx.beginPath()
    ctx.arc(x, y, 2, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

/* ----------------------------------------------------------------- Regalim */

export function drawRegalimPreview(
  ctx: CanvasRenderingContext2D,
  time: number,
  imgs: PreviewImages,
  _st: PreviewState,
): void {
  const variant = REGALIM_LEVELS[0].variants[0]
  const layout = computeBoardLayout(variant.cols, variant.rows)
  const solvedGrid: GridTile[] = variant.tiles.map((def, idx) => ({
    row: Math.floor(idx / variant.cols),
    col: idx % variant.cols,
    kind: def.kind,
    rot: def.solutionRot,
    turns: def.solutionRot,
    solutionRot: def.solutionRot,
    scenic: def.scenic,
    bridge: def.bridge,
    locked: def.locked,
  }))
  const res = evaluateGrid(variant, solvedGrid)
  const bounds = { minX: 0, maxX: WORLD_W, minY: 0, maxY: WORLD_H, width: WORLD_W, height: WORLD_H }
  const rImgs = imgs as RegalimImages

  ctx.save()
  ctx.scale(0.5, 0.5)

  drawRegelBackdrop(ctx, bounds, 'pesach', rImgs, time, 0)
  drawVillageAnchor(ctx, layout, 'pesach', rImgs, variant.villages[0].row, true, time, false)
  drawJerusalemAnchor(ctx, layout, 'pesach', rImgs, variant.jerusalem.row, 0.85, 1, 1, time, true)
  drawBoardFrame(ctx, layout, 'pesach', variant, rImgs, time)

  for (const tile of solvedGrid) {
    drawPuzzleTile(ctx, {
      tile,
      layout,
      regel: 'pesach',
      images: rImgs,
      angleRad: tile.rot * (Math.PI * 0.5),
      scale: 1,
      wobble: 0,
      connected: res.connected.has(tileKey(tile.row, tile.col)),
      hovered: false,
      focused: false,
      time,
    })
  }

  // Illustrated Pesach family marching across the glowing golden bridge toward Jerusalem!
  const path = res.paths[0]
  if (path) {
    const pose = sampleProcessionPose(layout, variant, 0, path, 0.56)
    drawPilgrimGroup(ctx, 'pesach', rImgs, pose.x, pose.y + 8, time, true, 1, 134, false)
  }

  ctx.restore()
}

/* ----------------------------------------------------------------- Runtime */

const DRAWERS: Record<
  PreviewKind,
  (ctx: CanvasRenderingContext2D, time: number, imgs: PreviewImages, st: PreviewState) => void
> = {
  sukkah: drawSukkahPreview,
  hanukkah: drawHanukkahPreview,
  pesach: drawPesachPreview,
  shabbat: drawShabbatPreview,
  brachot: drawBrachotPreview,
  havdalah: drawHavdalahPreview,
  regalim: drawRegalimPreview,
}

async function loadPreviewImages(kind: PreviewKind): Promise<PreviewImages> {
  const entries = Object.entries(PREVIEW_SOURCES[kind])
  const out: PreviewImages = {}
  await Promise.all(
    entries.map(async ([key, src]) => {
      try {
        out[key] = await loadImage(src)
      } catch {
        // missing art falls back cleanly
      }
    }),
  )
  return out
}

const previewCache = new Map<string, HTMLCanvasElement>()

/**
 * Render a single static illustration frame for a home game card (no motion loop).
 */
export function startPreview(canvas: HTMLCanvasElement, kind: PreviewKind): () => void {
  const pixel = Math.min(window.devicePixelRatio || 1, 2) >= 1.5 ? 1.5 : 1
  const key = `${kind}:${pixel}`
  const cached = previewCache.get(key)
  if (cached) {
    canvas.width = cached.width
    canvas.height = cached.height
    const cachedCtx = canvas.getContext('2d')
    if (cachedCtx) cachedCtx.drawImage(cached, 0, 0)
    return () => {}
  }

  const ctx = canvas.getContext('2d')
  if (!ctx) return () => {}

  canvas.width = Math.round(PREVIEW_W * pixel)
  canvas.height = Math.round(PREVIEW_H * pixel)

  const st = createPreviewState(kind.length * 131 + 7)
  const draw = DRAWERS[kind]
  const staticTime = 1.4

  let disposed = false

  const paint = (imgs: PreviewImages): void => {
    ctx.setTransform(pixel, 0, 0, pixel, 0, 0)
    draw(ctx, staticTime, imgs, st)
  }

  paint({})
  void loadPreviewImages(kind).then((loaded) => {
    if (disposed) return
    const off = document.createElement('canvas')
    off.width = canvas.width
    off.height = canvas.height
    const offCtx = off.getContext('2d')
    if (offCtx) {
      offCtx.setTransform(pixel, 0, 0, pixel, 0, 0)
      draw(offCtx, staticTime, loaded, st)
      previewCache.set(key, off)
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.drawImage(off, 0, 0)
    } else {
      paint(loaded)
    }
  })

  return () => {
    disposed = true
  }
}
