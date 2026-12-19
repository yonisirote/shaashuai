import {
  createOffscreenCache,
  drawFestoonLights,
  drawSpriteGlow,
  easeOutBack,
  mulberry32,
  roundRectPath,
  softShadow,
  type OffscreenCache,
  type FestoonSpan,
} from '../../engine'
import { ITEM_BY_ID, type ItemId, type ItemRole, SPRITE_H, SPRITE_W } from './items'
import { BALCONY_SHADOW, GROUND_Y, ROOF_SLOTS, WALL_SLOTS, type SlotDef } from './layout'

type Pt = [number, number]

/** Perspective faces of the three walls (front edge outward). */
const WALL_QUADS: Record<string, Pt[]> = {
  'wall-left': [
    [218, 262],
    [300, 292],
    [300, 514],
    [218, GROUND_Y],
  ],
  'wall-back': [
    [300, 292],
    [555, 292],
    [555, 514],
    [300, 514],
  ],
  'wall-right': [
    [555, 292],
    [642, 262],
    [642, GROUND_Y],
    [555, 514],
  ],
}
/** Darkening per wall face for lighting (sun from upper-left). */
const WALL_SHADE: Record<string, number> = {
  'wall-left': 0.2,
  'wall-back': 0.08,
  'wall-right': 0.02,
}

export interface PavilionFrame {
  slots: Readonly<Record<string, string | null | undefined>>
  /** Seconds since each slot was filled (for the settle pop). */
  ages: Readonly<Record<string, number>>
  images: Partial<Record<ItemId, HTMLImageElement>>
  /** Hand-painted watercolor wall panels for wood-panels, stone, bricks. */
  wallTextures?: Partial<Record<Material, HTMLImageElement>>
  /** Hand-painted Sukkah hanging ornaments for night finale (drawn inside pavilion). */
  ornaments?: { pomegranate?: HTMLImageElement; etrog?: HTMLImageElement }
  time: number
  /** 0 day … 1 night. */
  night: number
  /** Role of the item currently being dragged, if any. */
  dragRole: ItemRole | null
}

// ---------------------------------------------------------------- textures

type Material = 'wood-panels' | 'stone' | 'bricks'
const TEX_W = 360
const TEX_H = 300
const textures = new Map<Material, OffscreenCache>()

function getTexture(m: Material): OffscreenCache {
  const hit = textures.get(m)
  if (hit) return hit
  const tex = createOffscreenCache(TEX_W, TEX_H, (c, w, h) => paintMaterial(c, m, w, h))
  textures.set(m, tex)
  return tex
}

function paintMaterial(c: CanvasRenderingContext2D, m: Material, w: number, h: number): void {
  const rng = mulberry32(m.length * 977 + 13)
  if (m === 'wood-panels') {
    const rowH = 24
    for (let y = 0, r = 0; y < h; y += rowH, r++) {
      const g = c.createLinearGradient(0, y, 0, y + rowH)
      const tone = 0.9 + rng() * 0.18
      g.addColorStop(0, `rgb(${Math.round(214 * tone)}, ${Math.round(160 * tone)}, ${Math.round(96 * tone)})`)
      g.addColorStop(1, `rgb(${Math.round(172 * tone)}, ${Math.round(118 * tone)}, ${Math.round(66 * tone)})`)
      c.fillStyle = g
      c.fillRect(0, y, w, rowH)
      // horizontal grain
      c.strokeStyle = 'rgba(96, 58, 28, 0.28)'
      c.lineWidth = 1
      for (let k = 0; k < 4; k++) {
        const gy = y + 4 + rng() * (rowH - 8)
        c.beginPath()
        c.moveTo(rng() * 40, gy)
        c.bezierCurveTo(w * 0.3, gy + (rng() - 0.5) * 4, w * 0.7, gy + (rng() - 0.5) * 4, w - rng() * 40, gy)
        c.stroke()
      }
      // groove
      c.fillStyle = 'rgba(52, 28, 12, 0.55)'
      c.fillRect(0, y + rowH - 2, w, 2)
      c.fillStyle = 'rgba(255, 224, 170, 0.35)'
      c.fillRect(0, y, w, 1.5)
      // brass nailheads
      for (const nx of [14, w - 14]) {
        c.fillStyle = '#e6bd62'
        c.beginPath()
        c.arc(nx, y + rowH / 2, 2.4, 0, Math.PI * 2)
        c.fill()
        c.fillStyle = 'rgba(255, 246, 200, 0.8)'
        c.beginPath()
        c.arc(nx - 0.7, y + rowH / 2 - 0.8, 0.9, 0, Math.PI * 2)
        c.fill()
      }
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
        c.fillStyle = 'rgba(255, 252, 232, 0.35)'
        c.fillRect(x + 5, y + 4, bw - 10, 3)
        c.fillStyle = 'rgba(120, 92, 52, 0.25)'
        c.fillRect(x + 4, y + rh - 7, bw - 8, 3)
        for (let k = 0; k < 7; k++) {
          c.fillStyle = 'rgba(130, 100, 60, 0.22)'
          c.fillRect(x + 6 + rng() * (bw - 12), y + 8 + rng() * (rh - 16), 1.6, 1.6)
        }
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
      c.fillStyle = 'rgba(255, 210, 170, 0.22)'
      c.fillRect(x + 1.5, y + 1.5, brickW - 3, 2.2)
      c.fillStyle = 'rgba(70, 24, 12, 0.28)'
      c.fillRect(x + 1.5, y + brickH - 4, brickW - 3, 2.5)
      for (let k = 0; k < 3; k++) {
        c.fillStyle = 'rgba(70, 30, 18, 0.25)'
        c.fillRect(x + 4 + rng() * (brickW - 8), y + 4 + rng() * (brickH - 8), 1.5, 1.5)
      }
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

function drawPost(ctx: CanvasRenderingContext2D, x: number, top: number, bottom: number, w: number): void {
  const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0)
  g.addColorStop(0, '#9a6a3c')
  g.addColorStop(0.45, '#c88f55')
  g.addColorStop(1, '#7a4f2b')
  ctx.fillStyle = g
  roundRectPath(ctx, x - w / 2, top, w, bottom - top, 3)
  ctx.fill()
  ctx.strokeStyle = 'rgba(60, 34, 16, 0.55)'
  ctx.lineWidth = 1.4
  ctx.stroke()
  ctx.strokeStyle = 'rgba(70, 40, 18, 0.3)'
  ctx.lineWidth = 1
  for (let i = 0; i < 3; i++) {
    const gx = x - w / 4 + i * (w / 4)
    ctx.beginPath()
    ctx.moveTo(gx, top + 6)
    ctx.lineTo(gx + 1, bottom - 6)
    ctx.stroke()
  }
  // brass bracket pegs
  for (const py of [top + 14, bottom - 18]) {
    ctx.fillStyle = '#e6bd62'
    ctx.beginPath()
    ctx.arc(x, py, 3.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(255, 246, 200, 0.85)'
    ctx.beginPath()
    ctx.arc(x - 1, py - 1, 1.1, 0, Math.PI * 2)
    ctx.fill()
  }
}

function drawBeam(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, t: number): void {
  const ang = Math.atan2(y2 - y1, x2 - x1)
  const len = Math.hypot(x2 - x1, y2 - y1)
  ctx.save()
  ctx.translate(x1, y1)
  ctx.rotate(ang)
  const g = ctx.createLinearGradient(0, -t / 2, 0, t / 2)
  g.addColorStop(0, '#d9a468')
  g.addColorStop(0.5, '#b57b46')
  g.addColorStop(1, '#7f5330')
  ctx.fillStyle = g
  roundRectPath(ctx, 0, -t / 2, len, t, 3)
  ctx.fill()
  ctx.strokeStyle = 'rgba(60, 34, 16, 0.5)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.restore()
}

function drawSlotOutline(
  ctx: CanvasRenderingContext2D,
  slot: SlotDef,
  time: number,
  emphasis: number,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(time * 3.2)
  ctx.save()
  ctx.setLineDash([10, 8])
  ctx.lineDashOffset = -time * 16
  ctx.lineWidth = 2.4 + emphasis * 1.6
  ctx.strokeStyle = `rgba(255, 244, 196, ${0.2 + emphasis * (0.45 + 0.25 * pulse)})`
  ctx.fillStyle = `rgba(255, 238, 170, ${emphasis * (0.1 + 0.06 * pulse)})`
  const q = WALL_QUADS[slot.id]
  if (q) {
    quadPath(ctx, q)
  } else {
    roundRectPath(ctx, slot.cx - 49, 232, 98, 56, 14)
  }
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

function drawWall(
  ctx: CanvasRenderingContext2D,
  slot: SlotDef,
  itemId: string,
  age: number,
  night: number,
  painted?: HTMLImageElement,
): void {
  const q = WALL_QUADS[slot.id]
  const material = itemId as Material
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
    // squash texture so coursing follows the perspective slope
    const inset = Math.round(srcW * 0.1)
    ctx.drawImage(texSrc, inset, 0, srcW - inset * 2, srcH, minX, minY, bw, bh)
  }
  // face shading
  ctx.fillStyle = `rgba(30, 18, 10, ${WALL_SHADE[slot.id]})`
  ctx.fillRect(minX, minY, bw, bh)
  // roof/eave shadow
  const eave = ctx.createLinearGradient(0, minY, 0, minY + 70)
  eave.addColorStop(0, 'rgba(24, 14, 8, 0.4)')
  eave.addColorStop(1, 'rgba(24, 14, 8, 0)')
  ctx.fillStyle = eave
  ctx.fillRect(minX, minY, bw, 70)
  // ground contact
  const gr = ctx.createLinearGradient(0, maxY - 36, 0, maxY)
  gr.addColorStop(0, 'rgba(24, 14, 8, 0)')
  gr.addColorStop(1, 'rgba(24, 14, 8, 0.32)')
  ctx.fillStyle = gr
  ctx.fillRect(minX, maxY - 36, bw, 36)
  if (material === 'wood-panels') {
    // sunlit beam slanting across the boards
    ctx.fillStyle = 'rgba(255, 236, 170, 0.14)'
    ctx.beginPath()
    ctx.moveTo(minX + bw * 0.1, minY)
    ctx.lineTo(minX + bw * 0.38, minY)
    ctx.lineTo(minX + bw * 0.12, maxY)
    ctx.lineTo(minX - bw * 0.16, maxY)
    ctx.closePath()
    ctx.fill()
  }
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
  slot: SlotDef,
  itemId: ItemId,
  img: HTMLImageElement | undefined,
  age: number,
  time: number,
): void {
  const idx = Number(slot.id.split('-')[1])
  const s = popScale(age)
  const alpha = Math.min(1, age / 0.18)
  const sway = Math.sin(time * 0.8 + idx * 1.3) * 0.01
  const w = 156
  const h = (w * SPRITE_H) / SPRITE_W
  ctx.save()
  ctx.globalAlpha = alpha
  if (img) {
    // Lush horizontal overlapping bundles resting cleanly atop the roof rafters & front beam
    const layers: Array<[number, number, number, number]> = [
      [-22, 4, -0.1, 0.92],
      [22, 3, 0.09, 0.93],
      [0, -4, idx % 2 ? 0.04 : -0.04, 0.98],
    ]
    for (const [dx, dy, rot, sc] of layers) {
      ctx.save()
      ctx.translate(slot.cx + dx, slot.cy + 2 + dy)
      ctx.rotate(rot + sway)
      ctx.scale(sc * s, sc * s * 0.78)
      ctx.drawImage(img, -w / 2, -h / 2, w, h)
      ctx.restore()
    }
  } else {
    ctx.fillStyle = ITEM_BY_ID[itemId].valid ? '#5b7a3a' : '#888'
    roundRectPath(ctx, slot.cx - 52, slot.cy - 22, 104, 44, 14)
    ctx.fill()
  }
  ctx.restore()
}

/** Soft shadow cast by filled roof bays onto the walls beneath, with sky gaps. */
function drawSchachShadow(ctx: CanvasRenderingContext2D, slot: SlotDef, time: number): void {
  const x0 = slot.cx - 52
  const g = ctx.createLinearGradient(0, 288, 0, 352)
  g.addColorStop(0, 'rgba(18, 36, 18, 0.34)')
  g.addColorStop(1, 'rgba(18, 36, 18, 0)')
  ctx.fillStyle = g
  ctx.fillRect(x0, 288, 104, 64)
  // sky gaps: warm dapples between fronds
  ctx.fillStyle = 'rgba(255, 238, 170, 0.22)'
  const idx = Number(slot.id.split('-')[1])
  for (let i = 0; i < 4; i++) {
    const gx = x0 + 12 + i * 24 + Math.sin(time * 0.6 + i + idx) * 2
    ctx.beginPath()
    ctx.ellipse(gx, 304 + (i % 2) * 10, 5, 3, 0.3, 0, Math.PI * 2)
    ctx.fill()
  }
}

// ---------------------------------------------------------------- public

export function drawPavilion(ctx: CanvasRenderingContext2D, f: PavilionFrame): void {
  // ground shadow & clearing pad
  softShadow(ctx, 436, GROUND_Y - 2, 250, 22, 0.34)

  // back posts + back/side beams
  drawPost(ctx, 300, 284, 516, 12)
  drawPost(ctx, 555, 284, 516, 12)
  drawBeam(ctx, 296, 286, 560, 286, 10)

  // empty slot guides (under filled materials)
  for (const slot of WALL_SLOTS) {
    if (f.slots[slot.id]) continue
    drawSlotOutline(ctx, slot, f.time, f.dragRole === 'wall' ? 1 : 0)
  }

  // filled walls: back first
  for (const id of ['wall-back', 'wall-left', 'wall-right']) {
    const slot = WALL_SLOTS.find((s) => s.id === id)
    const item = f.slots[id]
    if (slot && item) {
      drawWall(ctx, slot, item, f.ages[id] ?? 1, f.night, f.wallTextures?.[item as Material])
    }
  }

  // side beams
  drawBeam(ctx, 213, 256, 300, 288, 10)
  drawBeam(ctx, 558, 288, 647, 256, 10)

  // roof rafters across the open span
  ctx.strokeStyle = '#8a5b34'
  ctx.lineWidth = 5
  ctx.lineCap = 'round'
  for (let i = 0; i <= 4; i++) {
    const rx = 220 + i * 105
    ctx.beginPath()
    ctx.moveTo(rx, 256)
    ctx.lineTo(rx + (rx < 430 ? 4 : -4), 288)
    ctx.stroke()
  }

  for (const slot of ROOF_SLOTS) {
    const item = f.slots[slot.id]
    if (item) drawSchachShadow(ctx, slot, f.time)
  }

  // Interior finale garlands, paper chains, and warm interior glow hang INSIDE the sukkah
  // (behind the front posts, front beam, and schach canopy).
  if (f.night > 0.01) {
    drawInteriorFinale(ctx, f.time, f.night, f.ornaments)
  }

  for (const slot of ROOF_SLOTS) {
    if (f.slots[slot.id]) continue
    drawSlotOutline(ctx, slot, f.time, f.dragRole === 'schach' ? 1 : 0)
  }

  // Front posts & foot plates sit cleanly beneath the front beam and schach canopy.
  drawPost(ctx, 220, 254, GROUND_Y + 4, 16)
  drawPost(ctx, 640, 254, GROUND_Y + 4, 16)
  ctx.fillStyle = 'rgba(60, 40, 24, 0.7)'
  for (const px of [220, 640]) {
    ctx.beginPath()
    ctx.ellipse(px, GROUND_Y + 5, 15, 5, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  // Front top beam rests on the front posts; schach drapes naturally over the top.
  drawBeam(ctx, 205, 256, 655, 256, 15)
  for (const slot of ROOF_SLOTS) {
    const item = f.slots[slot.id] as ItemId | null | undefined
    if (item) drawSchachBay(ctx, slot, item, f.images[item], f.ages[slot.id] ?? 1, f.time)
  }
}

/** Cool indigo warning wash on the balcony and its cast shadow. */
export function drawBalconyWarning(ctx: CanvasRenderingContext2D, time: number, strength: number): void {
  if (strength <= 0.01) return
  ctx.save()
  ctx.globalAlpha = Math.min(1, strength)
  ctx.setLineDash([14, 10])
  ctx.lineDashOffset = -time * 22
  ctx.lineWidth = 3
  const pulse = 0.5 + 0.5 * Math.sin(time * 2.6)
  for (const r of BALCONY_SHADOW) {
    roundRectPath(ctx, r.x, r.y, r.w, r.h, 28)
    ctx.fillStyle = `rgba(54, 62, 150, ${0.16 + 0.07 * pulse})`
    ctx.fill()
    ctx.strokeStyle = 'rgba(176, 190, 255, 0.72)'
    ctx.stroke()
  }
  ctx.restore()
}

/** Interior night finale decorations (glow, paper chains, hanging fruit inside the sukkah). */
function drawInteriorFinale(
  ctx: CanvasRenderingContext2D,
  time: number,
  night: number,
  ornaments?: { pomegranate?: HTMLImageElement; etrog?: HTMLImageElement },
): void {
  // warm interior glow
  drawSpriteGlow(ctx, 430, 420, 250, 'amber', 0.55 * night)
  drawSpriteGlow(ctx, 430, 340, 160, 'gold', 0.4 * night)

  // paper chains
  const colors = ['#ef5b6c', '#f8c445', '#4fb6e8', '#6cc47a', '#c27be0']
  ctx.save()
  ctx.globalAlpha = night
  for (let c = 0; c < 6; c++) {
    const x0 = 278 + c * 58
    const sw = Math.sin(time * 1.1 + c * 1.7) * 3
    const links = 4 + (c % 3)
    for (let i = 0; i < links; i++) {
      const lx = x0 + sw * (i / links)
      const ly = 296 + i * 15
      ctx.strokeStyle = colors[(i + c) % colors.length]
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.ellipse(lx, ly, 5.5, 8.5, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
  }

  // pomegranate / etrog garland hanging inside under the back/interior rafters
  for (let i = 0; i < 6; i++) {
    const gx = 300 + i * 52
    const sw = Math.sin(time * 1.3 + i * 0.9) * 2.5
    const gy = 336 + (i % 3) * 16
    ctx.strokeStyle = 'rgba(70, 48, 24, 0.7)'
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.moveTo(gx, 286)
    ctx.lineTo(gx + sw, gy + 6)
    ctx.stroke()
    const pom = i % 2 === 0
    const spr = pom ? ornaments?.pomegranate : ornaments?.etrog
    if (spr && spr.complete && spr.naturalWidth > 0) {
      const dh = 40
      const dw = dh * (spr.naturalWidth / spr.naturalHeight)
      ctx.save()
      ctx.translate(gx + sw, gy)
      ctx.rotate(sw * 0.03)
      ctx.drawImage(spr, -dw * 0.5, 0, dw, dh)
      ctx.restore()
    } else {
      ctx.fillStyle = pom ? '#c43a3f' : '#e8d65a'
      ctx.beginPath()
      if (pom) ctx.arc(gx + sw, gy + 14, 9, 0, Math.PI * 2)
      else ctx.ellipse(gx + sw, gy + 15, 7, 11, 0, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.restore()
}

/** Exterior night finale festoon string lights draped cleanly along the front eave. */
export function drawFinale(
  ctx: CanvasRenderingContext2D,
  time: number,
  night: number,
): void {
  if (night <= 0.01) return

  // festoon string lights along eaves
  const spans: FestoonSpan[] = [
    { x1: 212, y1: 262, x2: 430, y2: 262, sag: 24 + Math.sin(time * 0.9) * 3, bulbs: 7 },
    { x1: 430, y1: 262, x2: 648, y2: 262, sag: 24 + Math.sin(time * 0.9 + 1.4) * 3, bulbs: 7 },
    { x1: 300, y1: 292, x2: 555, y2: 292, sag: 30 + Math.sin(time * 0.8 + 0.6) * 3, bulbs: 8 },
  ]
  drawFestoonLights(ctx, spans, time, night)

  // multi-colour bulb accents
  const kinds = ['crimson', 'emerald', 'blue', 'gold'] as const
  for (let i = 0; i < 10; i++) {
    const t = (i + 0.5) / 10
    const bx = 212 + t * 436
    const by = 262 + Math.sin(t * Math.PI) * 26 + 10
    const tw = 0.7 + 0.3 * Math.sin(time * 2.4 + i * 1.6)
    drawSpriteGlow(ctx, bx, by, 20, kinds[i % kinds.length], 0.5 * night * tw)
  }
}
