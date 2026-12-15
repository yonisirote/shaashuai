import {
  ParticlePool,
  SpotlightMask,
  drawCandleFlame,
  drawSprite,
  drawSpriteGlow,
  drawSunbeams,
  loadImage,
  mulberry32,
  prefersReducedMotion,
  type ViewportState,
} from '../engine'

import sukkahDay from '../assets/art/sukkah-day.webp'
import sukkahPalm from '../assets/art/sukkah/palm.webp'
import hanukkahNight from '../assets/art/hanukkah-room-night.webp'
import pesachLiving from '../assets/art/pesach/room-01-living.webp'
import pesachBread from '../assets/art/pesach/food-bread.webp'
import pesachMatzah from '../assets/art/pesach/food-matzah.webp'
import shabbatHomes from '../assets/art/shabbat-homes.webp'
import shabbatShul from '../assets/art/shabbat-shul.webp'
import shabbatCandles from '../assets/art/shabbat/candles.webp'
import shabbatChallah from '../assets/art/shabbat/challah.webp'

export const PREVIEW_W = 640
export const PREVIEW_H = 360

export type PreviewKind = 'sukkah' | 'hanukkah' | 'pesach' | 'shabbat'
export type PreviewImages = Partial<Record<string, HTMLImageElement>>

export interface PreviewState {
  particles: ParticlePool
  spot: SpotlightMask
  vp: ViewportState
  rnd: () => number
  acc: number
}

const PREVIEW_SOURCES: Record<PreviewKind, Record<string, string>> = {
  sukkah: { bg: sukkahDay, palm: sukkahPalm },
  hanukkah: { bg: hanukkahNight },
  pesach: { bg: pesachLiving, bread: pesachBread, matzah: pesachMatzah },
  shabbat: { homes: shabbatHomes, shul: shabbatShul, candles: shabbatCandles, challah: shabbatChallah },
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
    reducedMotion: false,
  }
  return { particles: new ParticlePool(90), spot: new SpotlightMask(), vp, rnd: mulberry32(seed), acc: 0 }
}

/** Spawn `rate` particles per second using an accumulator. */
function emit(st: PreviewState, dt: number, rate: number, spawn: () => void): void {
  st.acc += dt * rate
  while (st.acc >= 1) {
    st.acc -= 1
    spawn()
  }
}

function fillFallback(ctx: CanvasRenderingContext2D, c1: string, c2: string): void {
  const g = ctx.createLinearGradient(0, 0, 0, PREVIEW_H)
  g.addColorStop(0, c1)
  g.addColorStop(1, c2)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, PREVIEW_W, PREVIEW_H)
}

/* ------------------------------------------------------------------ Sukkah */

export function drawSukkahPreview(
  ctx: CanvasRenderingContext2D,
  time: number,
  dt: number,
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

  // ground shadow
  ctx.fillStyle = 'rgba(40, 60, 20, 0.28)'
  ctx.beginPath()
  ctx.ellipse(cx + 10, ground + 2, 100, 12, 0, 0, Math.PI * 2)
  ctx.fill()

  // back wall: cedar planks
  const wallG = ctx.createLinearGradient(0, top, 0, ground)
  wallG.addColorStop(0, '#8d6035')
  wallG.addColorStop(1, '#b98a52')
  ctx.fillStyle = wallG
  ctx.fillRect(cx - 70, top, 140, ground - top - 8)
  ctx.strokeStyle = 'rgba(70, 42, 20, 0.5)'
  ctx.lineWidth = 1
  for (let i = 1; i < 8; i++) {
    ctx.beginPath()
    ctx.moveTo(cx - 70 + i * 17.5, top)
    ctx.lineTo(cx - 70 + i * 17.5, ground - 8)
    ctx.stroke()
  }
  // shade under the roof
  const shade = ctx.createLinearGradient(0, top, 0, top + 40)
  shade.addColorStop(0, 'rgba(30, 20, 8, 0.45)')
  shade.addColorStop(1, 'rgba(30, 20, 8, 0)')
  ctx.fillStyle = shade
  ctx.fillRect(cx - 70, top, 140, 40)

  // lantern (swinging)
  const swing = Math.sin(time * 1.7) * 0.16
  const hx = cx + 6
  const hy = top + 4
  const len = 40
  const lx = hx + Math.sin(swing) * len
  const ly = hy + Math.cos(swing) * len
  ctx.strokeStyle = '#4a3320'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(hx, hy)
  ctx.lineTo(lx, ly - 7)
  ctx.stroke()
  const flick = 1 + Math.sin(time * 8.3) * 0.05 + Math.sin(time * 13.1) * 0.03
  drawSpriteGlow(ctx, lx, ly, 52 * flick, 'amber', 0.6)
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

  // schach: palm fronds swaying
  const palm = imgs.palm
  const fronds = 8
  for (let i = 0; i < fronds; i++) {
    const u = i / (fronds - 1)
    const x = cx - 84 + u * 168
    const sway = Math.sin(time * 1.3 + i * 0.8) * 0.05
    const tilt = (u - 0.5) * 0.5
    if (palm) {
      drawSprite(ctx, palm, x, top - 2 + (i % 2) * 3, { w: 74, anchorY: 0.62, rot: tilt + sway, alpha: 0.97 })
    } else {
      ctx.fillStyle = '#5f8a3a'
      ctx.beginPath()
      ctx.ellipse(x, top - 4, 30, 8, tilt + sway, 0, Math.PI * 2)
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
    const w = 18
    const x = cx - 84 + i * 19
    ctx.fillStyle = i % 2 ? '#c9bfa6' : '#b4aa92'
    ctx.beginPath()
    ctx.roundRect(x, ground - 11, w, 12, 3)
    ctx.fill()
    ctx.strokeStyle = 'rgba(80, 70, 50, 0.45)'
    ctx.lineWidth = 1
    ctx.stroke()
  }

  // falling leaves
  if (dt > 0) {
    emit(st, dt, 0.9, () => {
      st.particles.spawn({
        kind: 'leaf',
        x: cx - 80 + st.rnd() * 160,
        y: top + 2,
        vx: (st.rnd() - 0.4) * 14,
        vy: 10 + st.rnd() * 8,
        size: 3 + st.rnd() * 2,
        rot: st.rnd() * 3,
        vrot: (st.rnd() - 0.5) * 2,
        life: 3.2,
        color: '#7aa24a',
        alpha: 0.85,
      })
    })
    st.particles.update(dt)
  }
  st.particles.draw(ctx, time)

  ctx.fillStyle = 'rgba(255, 214, 120, 0.07)'
  ctx.fillRect(0, 0, PREVIEW_W, PREVIEW_H)
}

/* ---------------------------------------------------------------- Hanukkah */

// Crop of the 1280x720 art framing the two arched windows and the open doorway.
const HK_CROP = { x: 280, y: 110, w: 720, h: 405 }
const HK_RECTS: Array<[number, number, number, number]> = [
  [54, 138, 120, 130], // left window glass
  [254, 100, 98, 285], // open doorway
  [471, 138, 122, 130], // right window glass
]

function drawMenorah(ctx: CanvasRenderingContext2D, cx: number, baseY: number, time: number): void {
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

  // foot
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

  // candles + flames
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
  dt: number,
  imgs: PreviewImages,
  st: PreviewState,
): void {
  if (imgs.bg) {
    ctx.drawImage(imgs.bg, HK_CROP.x, HK_CROP.y, HK_CROP.w, HK_CROP.h, 0, 0, PREVIEW_W, PREVIEW_H)
  } else {
    fillFallback(ctx, '#2a3160', '#1b1a33')
  }

  // snow, clipped behind the glass and doorway
  if (dt > 0) {
    emit(st, dt, 16, () => {
      const r = HK_RECTS[Math.floor(st.rnd() * HK_RECTS.length)]
      st.particles.spawn({
        kind: 'snow',
        x: r[0] + st.rnd() * r[2],
        y: r[1] - 2,
        vx: (st.rnd() - 0.5) * 8,
        vy: 14 + st.rnd() * 14,
        ax: (st.rnd() - 0.5) * 6,
        size: 0.9 + st.rnd() * 1.3,
        life: 7,
        color: '#f4f8ff',
        alpha: 0.9,
      })
    })
    st.particles.update(dt)
  }
  ctx.save()
  ctx.beginPath()
  for (const [x, y, w, h] of HK_RECTS) ctx.rect(x, y, w, h)
  ctx.clip()
  st.particles.draw(ctx, time)
  ctx.restore()

  // warm room-light wash
  const flick = 0.9 + Math.sin(time * 7.1) * 0.05 + Math.sin(time * 11.3) * 0.03
  drawSpriteGlow(ctx, 320, 270, 190 * flick, 'amber', 0.32)

  // console table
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

  // reflection on the polished top
  const refl = ctx.createRadialGradient(320, 303, 4, 320, 303, 80)
  refl.addColorStop(0, `rgba(255, 210, 110, ${0.55 * flick})`)
  refl.addColorStop(1, 'rgba(255, 190, 80, 0)')
  ctx.fillStyle = refl
  ctx.beginPath()
  ctx.ellipse(320, 303, 82, 6, 0, 0, Math.PI * 2)
  ctx.fill()

  drawMenorah(ctx, 320, 298, time)
  drawSpriteGlow(ctx, 320, 255, 120 * flick, 'gold', 0.22)
}

/* ------------------------------------------------------------------ Pesach */

export function drawPesachPreview(
  ctx: CanvasRenderingContext2D,
  time: number,
  dt: number,
  imgs: PreviewImages,
  st: PreviewState,
): void {
  if (imgs.bg) ctx.drawImage(imgs.bg, 0, 0, PREVIEW_W, PREVIEW_H)
  else fillFallback(ctx, '#7f9d84', '#6a4a30')

  const bob = Math.sin(time * 2) * 1.2
  if (imgs.matzah) {
    drawSprite(ctx, imgs.matzah, 325, 268 + bob, { h: 34, anchorY: 1, rot: -0.06, shadowAlpha: 0.2 })
    drawSprite(ctx, imgs.matzah, 520, 210 + bob * 0.7, { h: 30, anchorY: 1, rot: 0.1, shadowAlpha: 0.2 })
  }
  if (imgs.bread) {
    drawSprite(ctx, imgs.bread, 150, 262 - bob, { h: 34, anchorY: 1, rot: 0.05, shadowAlpha: 0.2 })
  }

  const sx = 320 + Math.sin(time * 0.55) * 190
  const sy = 215 + Math.sin(time * 0.9 + 1) * 55
  st.spot.render(ctx, st.vp, sx, sy, 112, time, 0.84)

  if (dt > 0) {
    emit(st, dt, 18, () => {
      const a = st.rnd() * Math.PI * 2
      const r = Math.sqrt(st.rnd()) * 80
      st.particles.spawn({
        kind: 'sparkle',
        x: sx + Math.cos(a) * r,
        y: sy + Math.sin(a) * r * 0.8,
        vy: -6,
        size: 2 + st.rnd() * 2.6,
        rot: st.rnd() * 3,
        vrot: 1.5,
        life: 1.3,
        color: st.rnd() < 0.5 ? '#ffe28a' : '#fff6cc',
        alpha: 0.95,
      })
    })
    st.particles.update(dt)
  }
  st.particles.draw(ctx, time)
}

/* ----------------------------------------------------------------- Shabbat */

function limb(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  w: number,
  color: string,
): void {
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#3a2a1c'
  ctx.lineWidth = w + 2
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.stroke()
  ctx.strokeStyle = color
  ctx.lineWidth = w
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.stroke()
}

function drawLeg(ctx: CanvasRenderingContext2D, hipX: number, hipY: number, phase: number, shade: string): void {
  const thigh = Math.sin(phase) * 0.85
  const shin = thigh - (0.55 + 0.55 * Math.sin(phase + 1.2))
  const kx = hipX + Math.sin(thigh) * 20
  const ky = hipY + Math.cos(thigh) * 20
  const ax = kx + Math.sin(shin) * 20
  const ay = ky + Math.cos(shin) * 20
  limb(ctx, hipX, hipY, kx, ky, 8.5, shade)
  limb(ctx, kx, ky, ax, ay, 7.5, shade)
  ctx.fillStyle = '#2a1d16'
  ctx.beginPath()
  ctx.ellipse(ax + 4, ay + 1.5, 6.5, 3.4, shin * 0.3, 0, Math.PI * 2)
  ctx.fill()
}

function drawArm(ctx: CanvasRenderingContext2D, sx: number, sy: number, phase: number): void {
  const upper = -Math.sin(phase) * 0.95
  const fore = upper + 1.15
  const ex = sx + Math.sin(upper) * 15
  const ey = sy + Math.cos(upper) * 15
  const hx = ex + Math.sin(fore) * 14
  const hy = ey + Math.cos(fore) * 14
  limb(ctx, sx, sy, ex, ey, 6.5, '#fffaf0')
  limb(ctx, ex, ey, hx, hy, 5, '#f2c29b')
  ctx.fillStyle = '#f2c29b'
  ctx.beginPath()
  ctx.arc(hx, hy, 3.2, 0, Math.PI * 2)
  ctx.fill()
}

function drawRunnerBoy(ctx: CanvasRenderingContext2D, x: number, groundY: number, time: number): void {
  const ph = time * 11
  const bounce = Math.abs(Math.sin(ph)) * -4
  ctx.save()
  ctx.translate(x, groundY + bounce)

  const hipX = 0
  const hipY = -40
  const shX = 7
  const shY = -66

  drawArm(ctx, shX, shY, ph + Math.PI) // back arm
  drawLeg(ctx, hipX, hipY, ph + Math.PI, '#222640') // back leg

  // torso (white shirt)
  limb(ctx, hipX, hipY, shX, shY, 16, '#fffaf0')
  // shirt hem
  ctx.fillStyle = '#fffaf0'
  ctx.strokeStyle = '#3a2a1c'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.roundRect(-8, hipY - 4, 16, 8, 3)
  ctx.fill()
  ctx.stroke()

  drawLeg(ctx, hipX, hipY, ph, '#2b2f4a') // front leg
  drawArm(ctx, shX, shY, ph) // front arm

  // tzitzit strings fluttering from the hem
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)'
  ctx.lineWidth = 1.2
  ctx.lineCap = 'round'
  for (let k = 0; k < 4; k++) {
    const sx = -6 + k * 2.2
    ctx.beginPath()
    ctx.moveTo(sx, hipY + 4)
    for (let s = 1; s <= 6; s++) {
      ctx.lineTo(sx - s * 3.6 - k, hipY + 4 + s * 1.6 + Math.sin(time * 16 + s * 0.9 + k) * 2.2)
    }
    ctx.stroke()
  }

  // head (profile, facing right)
  const hx = 12
  const hy = -80
  ctx.fillStyle = '#4a2f1d'
  ctx.beginPath()
  ctx.arc(hx - 2.5, hy + 1, 9.6, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#f2c29b'
  ctx.strokeStyle = '#3a2a1c'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.arc(hx, hy, 9, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  // nose
  ctx.beginPath()
  ctx.moveTo(hx + 8.6, hy - 1)
  ctx.quadraticCurveTo(hx + 12.5, hy + 1, hx + 8.4, hy + 3)
  ctx.fillStyle = '#f2c29b'
  ctx.fill()
  ctx.stroke()
  // eye + cheek + smile
  ctx.fillStyle = '#2a1a10'
  ctx.beginPath()
  ctx.arc(hx + 4.6, hy - 1.2, 1.2, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(240, 120, 100, 0.45)'
  ctx.beginPath()
  ctx.arc(hx + 2.2, hy + 3.2, 2, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#8a4a30'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.arc(hx + 4.8, hy + 4.4, 2, 0.2, 1.6)
  ctx.stroke()
  // peyot (sidelock)
  ctx.strokeStyle = '#4a2f1d'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(hx - 1, hy - 4)
  ctx.quadraticCurveTo(hx - 3, hy + 5, hx - 1, hy + 9 + Math.sin(time * 12) * 1)
  ctx.stroke()
  // velvet kippah
  ctx.fillStyle = '#26337a'
  ctx.strokeStyle = '#d8b04a'
  ctx.lineWidth = 1.1
  ctx.beginPath()
  ctx.ellipse(hx - 0.5, hy - 7, 7.4, 4.4, -0.12, Math.PI, Math.PI * 2)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#e6c25c'
  ctx.beginPath()
  ctx.arc(hx - 0.5, hy - 9.4, 1, 0, Math.PI * 2)
  ctx.fill()

  ctx.restore()
}

export function drawShabbatPreview(
  ctx: CanvasRenderingContext2D,
  time: number,
  dt: number,
  imgs: PreviewImages,
  st: PreviewState,
): void {
  // sunset sky
  const sky = ctx.createLinearGradient(0, 0, 0, 280)
  sky.addColorStop(0, '#6f8fcf')
  sky.addColorStop(0.45, '#ffc47a')
  sky.addColorStop(1, '#ff9a5c')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, PREVIEW_W, PREVIEW_H)
  drawSpriteGlow(ctx, 470, 190, 190, 'gold', 0.7)
  ctx.fillStyle = '#fff0b8'
  ctx.beginPath()
  ctx.arc(470, 190, 26, 0, Math.PI * 2)
  ctx.fill()

  // parallax homes
  const homes = imgs.homes
  const groundTop = 278
  if (homes) {
    const h = 176
    const w = (homes.naturalWidth / homes.naturalHeight) * h
    const off = (time * 22) % w
    for (let x = -off; x < PREVIEW_W; x += w) {
      ctx.drawImage(homes, x, groundTop - h + 6, w, h)
    }
  }
  const haze = ctx.createLinearGradient(0, groundTop - 60, 0, groundTop)
  haze.addColorStop(0, 'rgba(255, 170, 90, 0)')
  haze.addColorStop(1, 'rgba(255, 170, 90, 0.28)')
  ctx.fillStyle = haze
  ctx.fillRect(0, groundTop - 60, PREVIEW_W, 60)

  // shul at the end of the lane
  const shul = imgs.shul
  if (shul) {
    const sh = 188
    const sw = (shul.naturalWidth / shul.naturalHeight) * sh
    const sx0 = 545 - sw / 2
    const sy0 = groundTop + 14 - sh
    softGroundShadow(ctx, 545, groundTop + 14, sw * 0.46)
    ctx.drawImage(shul, sx0, sy0, sw, sh)
    const fl = 1 + Math.sin(time * 9) * 0.06
    drawSpriteGlow(ctx, sx0 + sw * (120 / 692), sy0 + sh * (365 / 628), 30 * fl, 'amber', 0.7)
    drawSpriteGlow(ctx, sx0 + sw * (333 / 692), sy0 + sh * (360 / 628), 30 * fl, 'amber', 0.7)
  }

  // cobbled lane
  const lane = ctx.createLinearGradient(0, groundTop, 0, PREVIEW_H)
  lane.addColorStop(0, '#d2a46a')
  lane.addColorStop(1, '#8c5d36')
  ctx.fillStyle = lane
  ctx.fillRect(0, groundTop + 12, PREVIEW_W, PREVIEW_H - groundTop - 12)
  const rows = [292, 308, 328, 352]
  rows.forEach((ry, ri) => {
    const cw = 22 + ri * 12
    const speed = 70 + ri * 55
    const off = (time * speed) % cw
    ctx.fillStyle = ri % 2 ? 'rgba(120, 78, 44, 0.55)' : 'rgba(168, 122, 74, 0.6)'
    ctx.strokeStyle = 'rgba(70, 44, 24, 0.5)'
    ctx.lineWidth = 1
    for (let x = -off - (ri % 2) * cw * 0.5; x < PREVIEW_W + cw; x += cw) {
      ctx.beginPath()
      ctx.ellipse(x + cw / 2, ry, cw * 0.43, 5 + ri * 1.6, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
  })

  // runner
  softGroundShadow(ctx, 190, 308, 26)
  drawRunnerBoy(ctx, 190, 306, time)

  // dust puffs
  if (dt > 0) {
    emit(st, dt, 9, () => {
      st.particles.spawn({
        kind: 'dust',
        x: 176 + st.rnd() * 8,
        y: 304 + st.rnd() * 3,
        vx: -40 - st.rnd() * 20,
        vy: -6 - st.rnd() * 6,
        size: 2 + st.rnd() * 2,
        life: 0.7,
        color: 'rgba(235, 205, 160, 0.7)',
        alpha: 0.7,
      })
    })
    st.particles.update(dt)
  }
  st.particles.draw(ctx, time)

  // floating treasures: Shabbat candles + challah
  const bobA = Math.sin(time * 1.8) * 3
  const bobB = Math.sin(time * 1.8 + 1.7) * 3
  drawSpriteGlow(ctx, 62, 66 + bobA, 50 + Math.sin(time * 6) * 3, 'amber', 0.45)
  if (imgs.candles) drawSprite(ctx, imgs.candles, 62, 66 + bobA, { h: 64 })
  drawSpriteGlow(ctx, 132, 78 + bobB, 44, 'gold', 0.35)
  if (imgs.challah) drawSprite(ctx, imgs.challah, 132, 78 + bobB, { h: 50 })
  const tw = 0.5 + 0.5 * Math.sin(time * 4)
  ctx.save()
  ctx.globalAlpha = 0.5 + 0.5 * tw
  ctx.fillStyle = '#fff6c8'
  for (const [px, py] of [
    [36, 48 + bobA],
    [88, 44 + bobA],
    [110, 56 + bobB],
    [156, 70 + bobB],
  ] as const) {
    ctx.beginPath()
    ctx.moveTo(px, py - 4)
    ctx.lineTo(px + 1.2, py - 1.2)
    ctx.lineTo(px + 4, py)
    ctx.lineTo(px + 1.2, py + 1.2)
    ctx.lineTo(px, py + 4)
    ctx.lineTo(px - 1.2, py + 1.2)
    ctx.lineTo(px - 4, py)
    ctx.lineTo(px - 1.2, py - 1.2)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()

  ctx.fillStyle = 'rgba(255, 150, 60, 0.08)'
  ctx.fillRect(0, 0, PREVIEW_W, PREVIEW_H)
}

function softGroundShadow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number): void {
  ctx.fillStyle = 'rgba(60, 30, 10, 0.28)'
  ctx.beginPath()
  ctx.ellipse(x, y, rx, rx * 0.14, 0, 0, Math.PI * 2)
  ctx.fill()
}

/* ----------------------------------------------------------------- Runtime */

const DRAWERS: Record<
  PreviewKind,
  (ctx: CanvasRenderingContext2D, time: number, dt: number, imgs: PreviewImages, st: PreviewState) => void
> = {
  sukkah: drawSukkahPreview,
  hanukkah: drawHanukkahPreview,
  pesach: drawPesachPreview,
  shabbat: drawShabbatPreview,
}

async function loadPreviewImages(kind: PreviewKind): Promise<PreviewImages> {
  const entries = Object.entries(PREVIEW_SOURCES[kind])
  const out: PreviewImages = {}
  await Promise.all(
    entries.map(async ([key, src]) => {
      try {
        out[key] = await loadImage(src)
      } catch {
        // missing art falls back to flat gradients
      }
    }),
  )
  return out
}

/**
 * Run a live preview on a canvas. Idle ≈ 24fps, hovered/focused ≈ 52fps, a single
 * static frame when the user prefers reduced motion. Returns a cleanup function.
 */
export function startPreview(canvas: HTMLCanvasElement, kind: PreviewKind, isActive: () => boolean): () => void {
  const ctx = canvas.getContext('2d')
  if (!ctx) return () => {}

  const pixel = Math.min(window.devicePixelRatio || 1, 2) >= 1.5 ? 1.5 : 1
  canvas.width = Math.round(PREVIEW_W * pixel)
  canvas.height = Math.round(PREVIEW_H * pixel)

  const reduced = prefersReducedMotion()
  const st = createPreviewState(kind.length * 131 + 7)
  st.vp.reducedMotion = reduced
  const draw = DRAWERS[kind]

  let imgs: PreviewImages = {}
  let disposed = false
  let raf = 0
  let visible = true
  let lastDraw = 0
  let lastTick = 0
  let time = kind === 'shabbat' ? 0.3 : 1.2

  const paint = (dt: number): void => {
    ctx.setTransform(pixel, 0, 0, pixel, 0, 0)
    draw(ctx, time, dt, imgs, st)
  }

  const frame = (now: number): void => {
    raf = requestAnimationFrame(frame)
    if (!visible) {
      lastTick = now
      return
    }
    const interval = 1000 / (isActive() ? 52 : 24)
    if (now - lastDraw < interval - 4) return
    const dt = lastTick ? Math.min(0.1, (now - lastTick) / 1000) : 0.016
    lastDraw = now
    lastTick = now
    time += dt
    paint(dt)
  }

  let io: IntersectionObserver | null = null
  if (typeof IntersectionObserver === 'function') {
    io = new IntersectionObserver((entries) => {
      for (const e of entries) visible = e.isIntersecting
    })
    io.observe(canvas)
  }

  paint(0)
  void loadPreviewImages(kind).then((loaded) => {
    if (disposed) return
    imgs = loaded
    paint(0)
    if (!reduced) raf = requestAnimationFrame(frame)
  })

  return () => {
    disposed = true
    if (raf) cancelAnimationFrame(raf)
    io?.disconnect()
  }
}
