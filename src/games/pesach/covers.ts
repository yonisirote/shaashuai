import { clamp, roundRectPath, smoothstep } from '../../engine'

export type CoverKind =
  | 'cushion'
  | 'blanket'
  | 'tablecloth'
  | 'plate'
  | 'cabinet'
  | 'drawer'
  | 'hatbox'
  | 'basket'
  | 'coat'
  | 'bench'
  | 'chest'
  | 'suitcase'
  | 'toolbox'
  | 'cooler'
  | 'glovebox'
  | 'backpack'
  | 'floormat'
  | 'washer'
  | 'bin'
  | 'towelpile'
  | 'tin'

type Motion = 'slide' | 'door' | 'drawer' | 'lid' | 'plate'

const MOTION: Record<CoverKind, Motion> = {
  cushion: 'slide',
  blanket: 'slide',
  tablecloth: 'slide',
  backpack: 'slide',
  floormat: 'slide',
  towelpile: 'slide',
  plate: 'plate',
  cabinet: 'door',
  coat: 'slide',
  washer: 'door',
  drawer: 'drawer',
  glovebox: 'drawer',
  hatbox: 'lid',
  basket: 'lid',
  bench: 'lid',
  chest: 'lid',
  suitcase: 'lid',
  toolbox: 'lid',
  cooler: 'lid',
  bin: 'lid',
  tin: 'lid',
}

type Pal = [string, string, string]

// [highlight, mid, shade] x 3 variants
const PAL: Record<CoverKind, Pal[]> = {
  cushion: [
    ['#e9a7a0', '#c9726a', '#8f4540'],
    ['#9fc6c4', '#5f9a99', '#3c6b6c'],
    ['#f0cf8a', '#d0a24f', '#946d2a'],
  ],
  blanket: [
    ['#d98f7a', '#b4543f', '#7c3226'],
    ['#8fb5d8', '#4f7fae', '#2f5278'],
    ['#b9c98a', '#7d9650', '#52662f'],
  ],
  tablecloth: [
    ['#fbf3e2', '#e6d3ad', '#b99d6e'],
    ['#f7e3e0', '#e1a9a2', '#b0706a'],
    ['#e4eef6', '#a9c4de', '#6f90b3'],
  ],
  plate: [['#fffaf0', '#ece0c8', '#b9a47c']],
  cabinet: [
    ['#c99963', '#9c6a3a', '#65401f'],
    ['#f0e8d6', '#d4c6a6', '#9d8d68'],
    ['#8fb0a2', '#5f8878', '#3a5a4d'],
  ],
  drawer: [
    ['#d2a56d', '#a2723f', '#6a4422'],
    ['#efe6d0', '#cfbf9c', '#988762'],
    ['#9bb0c6', '#6c86a2', '#44566d'],
  ],
  hatbox: [
    ['#f3b9c2', '#d9818f', '#a24c5c'],
    ['#b9d8e6', '#7eb0c8', '#4c7f98'],
    ['#f3dca0', '#d9b45c', '#a07a28'],
  ],
  basket: [
    ['#e3bf82', '#c19650', '#85602a'],
    ['#d9b27a', '#b0834a', '#78532a'],
  ],
  coat: [
    ['#c46a5a', '#963c2f', '#601f18'],
    ['#6f8bb0', '#46618a', '#2a3d5c'],
    ['#8fa27a', '#62784d', '#3c4f2e'],
  ],
  bench: [
    ['#c0745f', '#98493a', '#62281f'],
    ['#7aa0b8', '#4d7893', '#2f4f66'],
  ],
  chest: [
    ['#b98552', '#8a5a2f', '#573512'],
    ['#9b6f4b', '#744d2d', '#472b15'],
  ],
  suitcase: [
    ['#c9a06a', '#9b7240', '#684a23'],
    ['#6d97a8', '#477283', '#2c4855'],
    ['#c0675a', '#903f35', '#5f221b'],
  ],
  toolbox: [['#e0584a', '#b4332a', '#771c17']],
  cooler: [
    ['#7fc0e6', '#3f93c8', '#25628d'],
    ['#e87d6e', '#c04b3d', '#82281f'],
  ],
  glovebox: [['#6b7480', '#4b535e', '#2c3239']],
  backpack: [
    ['#e0925a', '#bd6a30', '#7e4118'],
    ['#8aa7d2', '#5877ac', '#35507a'],
    ['#8fc29d', '#5a9a6d', '#366b46'],
  ],
  floormat: [
    ['#c98c6a', '#9c5f43', '#693a26'],
    ['#8aa9c0', '#587a95', '#365067'],
    ['#b7ae7b', '#8a8250', '#5a542c'],
  ],
  washer: [['#f4f4ef', '#d6d9d6', '#9ea4a6']],
  bin: [
    ['#c9e2ef', '#8fbbd2', '#5c8aa3'],
    ['#f2d7a6', '#d9ae66', '#a07a35'],
  ],
  towelpile: [
    ['#f3f0e8', '#d8cdb8', '#a8997c'],
    ['#bfe0e3', '#86bcc2', '#528a91'],
    ['#f3c7cc', '#df929c', '#a9606b'],
  ],
  tin: [
    ['#e9d9a8', '#c4ab62', '#8a7433'],
    ['#d4dde3', '#9db0bc', '#667c8a'],
  ],
}

export const COVER_FOOD_SIZE: Record<CoverKind, number> = {
  cushion: 78,
  blanket: 74,
  tablecloth: 66,
  plate: 56,
  cabinet: 78,
  drawer: 72,
  hatbox: 74,
  basket: 72,
  coat: 78,
  bench: 74,
  chest: 78,
  suitcase: 76,
  toolbox: 72,
  cooler: 74,
  glovebox: 68,
  backpack: 74,
  floormat: 66,
  washer: 74,
  bin: 74,
  towelpile: 68,
  tin: 66,
}

/** How far (world px) the food rises above the spot center once fully open. */
export function coverFoodLift(kind: CoverKind, h: number): number {
  switch (MOTION[kind]) {
    case 'lid':
      return h * 0.3
    case 'drawer':
      return h * 0.42
    default:
      return 0
  }
}

/** True when the food should render before (beneath) the cover's front body. */
export function coverFoodBehindFront(kind: CoverKind): boolean {
  const m = MOTION[kind]
  return m === 'lid' || m === 'drawer' || m === 'door'
}

function pal(kind: CoverKind, variant: number): Pal {
  const list = PAL[kind]
  return list[Math.abs(variant) % list.length]
}

function vgrad(
  ctx: CanvasRenderingContext2D,
  y0: number,
  y1: number,
  p: Pal,
): CanvasGradient {
  const g = ctx.createLinearGradient(0, y0, 0, y1)
  g.addColorStop(0, p[0])
  g.addColorStop(0.5, p[1])
  g.addColorStop(1, p[2])
  return g
}

function rim(ctx: CanvasRenderingContext2D, p: Pal, lw = 2): void {
  ctx.lineWidth = lw
  ctx.strokeStyle = p[2]
  ctx.stroke()
}

function shine(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const g = ctx.createLinearGradient(0, y, 0, y + h)
  g.addColorStop(0, 'rgba(255,255,255,0.32)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  roundRectPath(ctx, x, y, w, h, Math.min(8, h / 2))
  ctx.fill()
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
}

// ---------------------------------------------------------------------------
// Closed-pose painters. All draw centered on the origin inside w x h.
// ---------------------------------------------------------------------------

function paintSurface(
  ctx: CanvasRenderingContext2D,
  kind: CoverKind,
  w: number,
  h: number,
  p: Pal,
): void {
  const x = -w / 2
  const y = -h / 2
  switch (kind) {
    case 'cushion': {
      roundRectPath(ctx, x, y, w, h, h * 0.4)
      ctx.fillStyle = vgrad(ctx, y, y + h, p)
      ctx.fill()
      rim(ctx, p)
      ctx.save()
      roundRectPath(ctx, x + 5, y + 5, w - 10, h - 10, h * 0.34)
      ctx.strokeStyle = 'rgba(255,255,255,0.28)'
      ctx.lineWidth = 1.5
      ctx.stroke()
      ctx.restore()
      shine(ctx, x + w * 0.14, y + 6, w * 0.72, h * 0.3)
      ctx.strokeStyle = 'rgba(0,0,0,0.18)'
      ctx.lineWidth = 1.5
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3
        ctx.beginPath()
        ctx.moveTo(Math.cos(a) * 5, Math.sin(a) * 4)
        ctx.quadraticCurveTo(Math.cos(a) * w * 0.2, Math.sin(a) * h * 0.2, Math.cos(a) * w * 0.34, Math.sin(a) * h * 0.3)
        ctx.stroke()
      }
      ctx.fillStyle = p[2]
      circle(ctx, 0, 0, 4)
      ctx.fill()
      break
    }
    case 'blanket': {
      roundRectPath(ctx, x, y, w, h, 12)
      ctx.fillStyle = vgrad(ctx, y, y + h, p)
      ctx.fill()
      ctx.save()
      roundRectPath(ctx, x, y, w, h, 12)
      ctx.clip()
      ctx.fillStyle = 'rgba(255,255,255,0.22)'
      for (let i = 0; i < 6; i++) ctx.fillRect(x + 10 + i * 22, y, 8, h)
      for (let i = 0; i < 4; i++) ctx.fillRect(x, y + 8 + i * 20, w, 7)
      ctx.fillStyle = 'rgba(0,0,0,0.12)'
      for (let i = 0; i < 6; i++) ctx.fillRect(x + 14 + i * 22, y, 3, h)
      ctx.restore()
      roundRectPath(ctx, x, y, w, h, 12)
      rim(ctx, p)
      ctx.strokeStyle = p[2]
      ctx.lineWidth = 2
      for (let i = 0; i < 12; i++) {
        const fx = x + 6 + i * ((w - 12) / 11)
        ctx.beginPath()
        ctx.moveTo(fx, y + h)
        ctx.lineTo(fx + 1, y + h + 7)
        ctx.stroke()
      }
      break
    }
    case 'tablecloth': {
      ctx.beginPath()
      ctx.moveTo(x, y + 4)
      ctx.quadraticCurveTo(0, y - 6, x + w, y + 4)
      ctx.lineTo(x + w, y + h - 6)
      const n = 6
      for (let i = n; i > 0; i--) {
        const sx = x + (w * i) / n
        const mx = x + (w * (i - 0.5)) / n
        ctx.quadraticCurveTo(mx, y + h + 6, sx - w / n, y + h - 6)
      }
      ctx.closePath()
      ctx.fillStyle = vgrad(ctx, y, y + h, p)
      ctx.fill()
      rim(ctx, p, 1.8)
      ctx.save()
      ctx.clip()
      ctx.fillStyle = 'rgba(255,255,255,0.35)'
      for (let i = 0; i < 8; i++) ctx.fillRect(x + i * (w / 7) - 3, y, 6, h)
      for (let j = 0; j < 4; j++) ctx.fillRect(x, y + j * (h / 3) - 3, w, 6)
      ctx.restore()
      break
    }
    case 'cabinet': {
      roundRectPath(ctx, x, y, w, h, 7)
      ctx.fillStyle = vgrad(ctx, y, y + h, p)
      ctx.fill()
      rim(ctx, p, 2.5)
      roundRectPath(ctx, x + 9, y + 9, w - 18, h - 18, 4)
      ctx.strokeStyle = p[2]
      ctx.lineWidth = 2
      ctx.stroke()
      roundRectPath(ctx, x + 11, y + 11, w - 22, (h - 22) * 0.45, 3)
      ctx.fillStyle = 'rgba(255,255,255,0.12)'
      ctx.fill()
      ctx.fillStyle = '#e7c76e'
      circle(ctx, x + w - 16, 0, 4.5)
      ctx.fill()
      ctx.strokeStyle = '#7c5d1b'
      ctx.lineWidth = 1.2
      ctx.stroke()
      break
    }
    case 'drawer': {
      roundRectPath(ctx, x, y, w, h, 6)
      ctx.fillStyle = vgrad(ctx, y, y + h, p)
      ctx.fill()
      rim(ctx, p, 2.5)
      roundRectPath(ctx, x + 8, y + 7, w - 16, h - 14, 3)
      ctx.strokeStyle = p[2]
      ctx.lineWidth = 1.8
      ctx.stroke()
      shine(ctx, x + 10, y + 8, w - 20, h * 0.28)
      roundRectPath(ctx, -16, -2, 32, 7, 3.5)
      ctx.fillStyle = '#e7c76e'
      ctx.fill()
      ctx.strokeStyle = '#7c5d1b'
      ctx.lineWidth = 1.2
      ctx.stroke()
      break
    }
    case 'glovebox': {
      roundRectPath(ctx, x, y, w, h, 9)
      ctx.fillStyle = vgrad(ctx, y, y + h, p)
      ctx.fill()
      rim(ctx, p, 2.5)
      shine(ctx, x + 6, y + 5, w - 12, h * 0.3)
      roundRectPath(ctx, -14, y + h - 14, 28, 8, 3)
      ctx.fillStyle = '#9aa3ad'
      ctx.fill()
      ctx.strokeStyle = '#2c3239'
      ctx.lineWidth = 1.2
      ctx.stroke()
      break
    }
    case 'washer': {
      roundRectPath(ctx, x, y, w, h, 10)
      ctx.fillStyle = vgrad(ctx, y, y + h, p)
      ctx.fill()
      rim(ctx, p, 2.5)
      circle(ctx, 0, 4, h * 0.38)
      ctx.fillStyle = '#c8ced0'
      ctx.fill()
      rim(ctx, p, 3)
      const g = ctx.createRadialGradient(-6, -2, 4, 0, 4, h * 0.3)
      g.addColorStop(0, '#9fcfe6')
      g.addColorStop(1, '#2f5c73')
      circle(ctx, 0, 4, h * 0.29)
      ctx.fillStyle = g
      ctx.fill()
      ctx.fillStyle = 'rgba(255,255,255,0.4)'
      ctx.beginPath()
      ctx.ellipse(-8, -6, 7, 3.5, -0.6, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#7a8d96'
      circle(ctx, x + 12, y + 10, 3)
      ctx.fill()
      break
    }
    case 'coat': {
      ctx.beginPath()
      ctx.moveTo(x + 12, y)
      ctx.lineTo(x + w - 12, y)
      ctx.quadraticCurveTo(x + w + 2, y + 10, x + w - 2, y + h * 0.55)
      ctx.lineTo(x + w - 6, y + h)
      ctx.lineTo(x + 6, y + h)
      ctx.lineTo(x + 2, y + h * 0.55)
      ctx.quadraticCurveTo(x - 2, y + 10, x + 12, y)
      ctx.closePath()
      ctx.fillStyle = vgrad(ctx, y, y + h, p)
      ctx.fill()
      rim(ctx, p, 2.2)
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(0, y + 8)
      ctx.lineTo(0, y + h)
      ctx.stroke()
      ctx.fillStyle = p[2]
      ctx.beginPath()
      ctx.moveTo(-18, y)
      ctx.lineTo(0, y + 24)
      ctx.lineTo(18, y)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#e8d6a0'
      for (let i = 0; i < 3; i++) {
        circle(ctx, 8, y + 40 + i * 24, 3.2)
        ctx.fill()
      }
      roundRectPath(ctx, x + 12, y + h * 0.62, 20, 14, 3)
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'
      ctx.stroke()
      break
    }
    case 'backpack': {
      roundRectPath(ctx, x + 4, y, w - 8, h, h * 0.32)
      ctx.fillStyle = vgrad(ctx, y, y + h, p)
      ctx.fill()
      rim(ctx, p, 2.2)
      roundRectPath(ctx, x + 14, y + h * 0.5, w - 28, h * 0.38, 8)
      ctx.fillStyle = p[1]
      ctx.fill()
      rim(ctx, p, 1.8)
      ctx.strokeStyle = '#e9d9a0'
      ctx.lineWidth = 1.8
      ctx.beginPath()
      ctx.moveTo(x + 18, y + h * 0.5)
      ctx.lineTo(x + w - 18, y + h * 0.5)
      ctx.stroke()
      shine(ctx, x + 12, y + 6, w - 24, h * 0.22)
      ctx.strokeStyle = p[2]
      ctx.lineWidth = 3.5
      ctx.beginPath()
      ctx.arc(0, y + 2, 11, Math.PI, 0)
      ctx.stroke()
      break
    }
    case 'floormat': {
      roundRectPath(ctx, x, y, w, h, 8)
      ctx.fillStyle = vgrad(ctx, y, y + h, p)
      ctx.fill()
      rim(ctx, p, 2)
      roundRectPath(ctx, x + 7, y + 6, w - 14, h - 12, 5)
      ctx.strokeStyle = 'rgba(255,255,255,0.4)'
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.strokeStyle = 'rgba(0,0,0,0.18)'
      ctx.lineWidth = 1.5
      for (let i = 0; i < 9; i++) {
        ctx.beginPath()
        ctx.moveTo(x + 14 + i * ((w - 28) / 8), y + 12)
        ctx.lineTo(x + 14 + i * ((w - 28) / 8), y + h - 12)
        ctx.stroke()
      }
      break
    }
    case 'towelpile': {
      const bars = 3
      const bh = h / bars
      for (let i = bars - 1; i >= 0; i--) {
        const by = y + i * bh
        const inset = i % 2 === 0 ? 0 : 4
        roundRectPath(ctx, x + inset, by, w - inset * 2, bh + 2, bh * 0.45)
        ctx.fillStyle = vgrad(ctx, by, by + bh, pal(kind, i + 1))
        ctx.fill()
        rim(ctx, p, 1.6)
        ctx.fillStyle = 'rgba(255,255,255,0.4)'
        ctx.fillRect(x + inset + 10, by + bh * 0.4, w - inset * 2 - 20, 3)
      }
      break
    }
    default:
      paintLidKind(ctx, kind, w, h, p)
  }
}

/** Lid-type containers: top 38% is the lid, remainder is the body. */
function paintLidKind(
  ctx: CanvasRenderingContext2D,
  kind: CoverKind,
  w: number,
  h: number,
  p: Pal,
): void {
  const x = -w / 2
  const y = -h / 2
  const split = y + h * 0.38
  const rad = kind === 'hatbox' || kind === 'tin' ? h * 0.18 : 8
  roundRectPath(ctx, x, y, w, h, rad)
  ctx.fillStyle = vgrad(ctx, y, y + h, p)
  ctx.fill()
  ctx.save()
  roundRectPath(ctx, x, y, w, h, rad)
  ctx.clip()
  switch (kind) {
    case 'basket': {
      ctx.strokeStyle = 'rgba(80,50,20,0.35)'
      ctx.lineWidth = 1.6
      for (let i = -h; i < w; i += 9) {
        ctx.beginPath()
        ctx.moveTo(x + i, y)
        ctx.lineTo(x + i + h, y + h)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(x + i + h, y)
        ctx.lineTo(x + i, y + h)
        ctx.stroke()
      }
      break
    }
    case 'bench': {
      ctx.fillStyle = 'rgba(255,255,255,0.18)'
      ctx.fillRect(x, y, w, h * 0.38)
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'
      ctx.lineWidth = 1.5
      for (let i = 1; i < 4; i++) {
        ctx.beginPath()
        ctx.moveTo(x + (w * i) / 4, split)
        ctx.lineTo(x + (w * i) / 4, y + h)
        ctx.stroke()
      }
      break
    }
    case 'chest': {
      ctx.fillStyle = '#5b5148'
      ctx.fillRect(x + w * 0.16, y, 8, h)
      ctx.fillRect(x + w * 0.84 - 8, y, 8, h)
      ctx.strokeStyle = 'rgba(0,0,0,0.22)'
      ctx.lineWidth = 1.2
      for (let i = 1; i < 5; i++) {
        ctx.beginPath()
        ctx.moveTo(x, y + (h * i) / 5)
        ctx.lineTo(x + w, y + (h * i) / 5)
        ctx.stroke()
      }
      break
    }
    case 'suitcase': {
      ctx.fillStyle = 'rgba(0,0,0,0.12)'
      for (let i = 0; i < 5; i++) ctx.fillRect(x + 8 + i * ((w - 16) / 4.4), y, 3, h)
      break
    }
    case 'toolbox': {
      ctx.fillStyle = 'rgba(255,255,255,0.14)'
      ctx.fillRect(x, y, w, h * 0.38)
      break
    }
    case 'cooler': {
      ctx.fillStyle = '#f6f4ee'
      ctx.fillRect(x, y, w, h * 0.38)
      ctx.fillStyle = 'rgba(0,0,0,0.1)'
      ctx.fillRect(x, split - 3, w, 3)
      break
    }
    case 'bin': {
      ctx.fillStyle = 'rgba(255,255,255,0.28)'
      ctx.fillRect(x, y, w, h * 0.38)
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'
      ctx.lineWidth = 2
      for (let i = 1; i < 4; i++) {
        ctx.beginPath()
        ctx.moveTo(x + (w * i) / 4, split)
        ctx.lineTo(x + (w * i) / 4 + 4, y + h)
        ctx.stroke()
      }
      break
    }
    case 'hatbox': {
      ctx.fillStyle = 'rgba(255,255,255,0.3)'
      ctx.fillRect(x, y, w, h * 0.38)
      ctx.fillStyle = 'rgba(255,255,255,0.5)'
      ctx.fillRect(x, y + h * 0.6, w, 6)
      break
    }
    case 'tin': {
      ctx.fillStyle = 'rgba(255,255,255,0.26)'
      ctx.fillRect(x, y, w, h * 0.38)
      ctx.strokeStyle = 'rgba(0,0,0,0.2)'
      ctx.lineWidth = 2
      circle(ctx, 0, y + h * 0.66, h * 0.16)
      ctx.stroke()
      break
    }
    default:
      break
  }
  ctx.restore()
  roundRectPath(ctx, x, y, w, h, rad)
  rim(ctx, p, 2.4)
  ctx.beginPath()
  ctx.moveTo(x + 1, split)
  ctx.lineTo(x + w - 1, split)
  ctx.strokeStyle = p[2]
  ctx.lineWidth = 2.4
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x + 3, split + 2.5)
  ctx.lineTo(x + w - 3, split + 2.5)
  ctx.strokeStyle = 'rgba(255,255,255,0.3)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  shine(ctx, x + 5, y + 3, w - 10, h * 0.2)

  // Hardware on top of everything.
  ctx.fillStyle = '#e7c76e'
  ctx.strokeStyle = '#6e5016'
  ctx.lineWidth = 1.2
  if (kind === 'chest' || kind === 'suitcase' || kind === 'toolbox' || kind === 'cooler') {
    roundRectPath(ctx, -6, split - 3, 12, 11, 2.5)
    ctx.fill()
    ctx.stroke()
  }
  if (kind === 'toolbox' || kind === 'suitcase' || kind === 'cooler') {
    ctx.strokeStyle = kind === 'toolbox' ? '#2d2d2d' : '#43382a'
    ctx.lineWidth = 3.4
    ctx.beginPath()
    ctx.moveTo(-12, y + 8)
    ctx.quadraticCurveTo(0, y - 2, 12, y + 8)
    ctx.stroke()
  }
  if (kind === 'basket') {
    ctx.strokeStyle = p[2]
    ctx.lineWidth = 3.2
    ctx.beginPath()
    ctx.moveTo(x + 14, y + 6)
    ctx.quadraticCurveTo(0, y - 12, x + w - 14, y + 6)
    ctx.stroke()
  }
  if (kind === 'bin') {
    ctx.fillStyle = p[2]
    roundRectPath(ctx, -10, y + 6, 20, 5, 2.5)
    ctx.fill()
  }
}

// ---------------------------------------------------------------------------
// Back layer: interior / dusty surface revealed as the cover opens.
// ---------------------------------------------------------------------------

const STRETCH_KINDS = new Set<CoverKind>([
  'cabinet',
  'drawer',
  'glovebox',
  'floormat',
  'washer',
  'plate',
])

function drawCoverSprite(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLImageElement,
  kind: CoverKind,
  w: number,
  h: number,
): void {
  const sw = sprite.naturalWidth || sprite.width
  const sh = sprite.naturalHeight || sprite.height
  if (sw <= 0 || sh <= 0) return
  if (STRETCH_KINDS.has(kind)) {
    ctx.drawImage(sprite, -w / 2, -h / 2, w, h)
    if (kind === 'cabinet' || kind === 'drawer') {
      // Warm walnut glaze + subtle inset frame so painted wood doors/drawers harmonize with dark furniture.
      ctx.fillStyle = 'rgba(58, 30, 12, 0.24)'
      roundRectPath(ctx, -w / 2, -h / 2, w, h, 4)
      ctx.fill()
      ctx.strokeStyle = 'rgba(28, 16, 8, 0.42)'
      ctx.lineWidth = 1.5
      ctx.stroke()
    }
    return
  }
  const scale = Math.min((w * 1.12) / sw, (h * 1.14) / sh)
  const dw = sw * scale
  const dh = sh * scale
  // Bottom-align inside the spot box so objects rest flush on shelves, floors, and tables.
  ctx.drawImage(sprite, -dw / 2, h / 2 - dh, dw, dh)
}

function paintCoverOrFallback(
  ctx: CanvasRenderingContext2D,
  kind: CoverKind,
  w: number,
  h: number,
  col: Pal,
  sprite?: HTMLImageElement,
): void {
  if (sprite && sprite.complete && sprite.naturalWidth > 0) {
    drawCoverSprite(ctx, sprite, kind, w, h)
    return
  }
  paintSurface(ctx, kind, w, h, col)
}

export function drawCoverBack(
  ctx: CanvasRenderingContext2D,
  kind: CoverKind,
  w: number,
  h: number,
  progress: number,
  variant = 0,
  sprite?: HTMLImageElement,
): void {
  const p = clamp(progress, 0, 1)
  const m = MOTION[kind]
  const x = -w / 2
  const y = -h / 2
  ctx.save()
  if (m === 'plate') {
    ctx.fillStyle = 'rgba(30,18,10,0.28)'
    ctx.beginPath()
    ctx.ellipse(0, h * 0.24, w * 0.56, h * 0.34, 0, 0, Math.PI * 2)
    ctx.fill()
    if (sprite && sprite.complete && sprite.naturalWidth > 0) {
      ctx.drawImage(sprite, -w * 0.62, -h * 0.34, w * 1.24, h * 0.92)
    } else {
      const g = ctx.createLinearGradient(0, y, 0, y + h)
      g.addColorStop(0, '#fffdf6')
      g.addColorStop(1, '#d8c9a6')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.ellipse(0, h * 0.1, w * 0.54, h * 0.4, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#a89870'
      ctx.lineWidth = 1.6
      ctx.stroke()
      ctx.fillStyle = 'rgba(190,170,130,0.55)'
      ctx.beginPath()
      ctx.ellipse(0, h * 0.12, w * 0.36, h * 0.26, 0, 0, Math.PI * 2)
      ctx.fill()
    }
  } else if (m === 'slide') {
    // Dusty patch of surface under the lifted cloth/cushion.
    const a = smoothstep(0, 0.35, p)
    ctx.globalAlpha = a * 0.5
    ctx.fillStyle = 'rgba(52,34,22,0.55)'
    ctx.beginPath()
    ctx.ellipse(0, h * 0.18, w * 0.4, h * 0.3, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = a * 0.55
    ctx.fillStyle = 'rgba(214,196,160,0.5)'
    for (let i = 0; i < 9; i++) {
      const ang = i * 2.399 + variant
      circle(ctx, Math.cos(ang) * w * 0.26 * ((i % 4) / 4 + 0.3), h * 0.16 + Math.sin(ang) * h * 0.18, 1.6 + (i % 3))
      ctx.fill()
    }
  } else {
    // Dark interior cavity with depth gradient.
    const a = smoothstep(0, 0.25, p)
    ctx.globalAlpha = a
    const ix = x + 4
    const iw = w - 8
    const iy = m === 'lid' ? y + h * 0.08 : m === 'drawer' ? y + 3 : y + 3
    const ih = m === 'lid' ? h * 0.7 : h - 6
    if (kind === 'washer') {
      circle(ctx, 0, 4, h * 0.34)
      const g = ctx.createRadialGradient(0, 4, 4, 0, 4, h * 0.34)
      g.addColorStop(0, '#10181c')
      g.addColorStop(1, '#46555c')
      ctx.fillStyle = g
      ctx.fill()
    } else if (m === 'lid') {
      // Neat dark interior mouth at the container rim so rounded sprites never show a rectangular box behind them.
      ctx.beginPath()
      ctx.ellipse(0, y + h * 0.38, w * 0.36, h * 0.14, 0, 0, Math.PI * 2)
      const g = ctx.createRadialGradient(0, y + h * 0.38, 2, 0, y + h * 0.38, w * 0.38)
      g.addColorStop(0, '#140c06')
      g.addColorStop(1, '#3b2515')
      ctx.fillStyle = g
      ctx.fill()
    } else {
      roundRectPath(ctx, ix, iy, iw, ih, 6)
      const g = ctx.createLinearGradient(0, iy, 0, iy + ih)
      g.addColorStop(0, '#1a1009')
      g.addColorStop(0.6, '#3b2616')
      g.addColorStop(1, '#5a3b22')
      ctx.fillStyle = g
      ctx.fill()
      ctx.fillStyle = 'rgba(214,196,160,0.18)'
      for (let i = 0; i < 6; i++) {
        circle(ctx, ix + 10 + ((i * 37 + variant * 11) % Math.max(10, iw - 20)), iy + ih - 6 - (i % 3) * 3, 1.8)
        ctx.fill()
      }
    }
  }
  ctx.restore()
}

// ---------------------------------------------------------------------------
// Front layer: the cover itself, animated by a 0 -> 1 spring `progress`.
// ---------------------------------------------------------------------------

export function drawCoverFront(
  ctx: CanvasRenderingContext2D,
  kind: CoverKind,
  w: number,
  h: number,
  progress: number,
  variant = 0,
  dir = 1,
  sprite?: HTMLImageElement,
): void {
  const m = MOTION[kind]
  const p = progress
  const pc = clamp(p, 0, 1.15)
  const col = pal(kind, variant)
  const x = -w / 2
  const y = -h / 2

  if (m === 'plate') {
    // Cloche dome lifts and tips off, fading away entirely once open.
    const fade = 1 - smoothstep(0.55, 0.95, p)
    if (fade <= 0.01) return
    ctx.save()
    ctx.globalAlpha = fade
    ctx.translate(dir * pc * w * 0.4, -pc * h * 1.5)
    ctx.rotate(dir * pc * 0.5)
    ctx.beginPath()
    ctx.moveTo(x - 2, h * 0.28)
    ctx.quadraticCurveTo(x - 2, y - h * 0.35, 0, y - h * 0.35)
    ctx.quadraticCurveTo(-x + 2, y - h * 0.35, -x + 2, h * 0.28)
    ctx.closePath()
    const g = ctx.createLinearGradient(x, 0, -x, 0)
    g.addColorStop(0, '#9aa5ad')
    g.addColorStop(0.35, '#f4f8fa')
    g.addColorStop(1, '#808b94')
    ctx.fillStyle = g
    ctx.fill()
    rim(ctx, ['#fff', '#fff', '#5d6870'], 2)
    ctx.fillStyle = '#c9d2d8'
    circle(ctx, 0, y - h * 0.38, 4)
    ctx.fill()
    ctx.restore()
    return
  }

  const shadowA = 0.28 * (1 - clamp(p, 0, 1))
  const drawShadow = () => {
    if (shadowA <= 0.01) return
    ctx.fillStyle = `rgba(24,14,8,${shadowA})`
    ctx.beginPath()
    ctx.ellipse(0, h * 0.5, w * 0.5, h * 0.08, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  if (m === 'slide') {
    drawShadow()
    const openAlpha = 1 - 0.86 * smoothstep(0.22, 1, p)
    if (openAlpha <= 0.02) return
    ctx.save()
    ctx.globalAlpha *= openAlpha
    ctx.translate(dir * pc * w * 0.56, -pc * h * 0.14)
    ctx.rotate(dir * pc * 0.38)
    ctx.scale(1 - pc * 0.08, 1 - pc * 0.12)
    paintCoverOrFallback(ctx, kind, w, h, col, sprite)
    ctx.restore()
    return
  }

  if (m === 'door') {
    drawShadow()
    const open = clamp(p, 0, 1.05)
    ctx.save()
    ctx.translate(x, 0)
    ctx.transform(Math.max(0.06, 1 - open * 0.92), 0, 0, 1, 0, 0)
    ctx.translate(-x, 0)
    ctx.translate(0, -open * 2)
    paintCoverOrFallback(ctx, kind, w, h, col, sprite)
    ctx.fillStyle = `rgba(10,6,3,${0.42 * clamp(open, 0, 1)})`
    roundRectPath(ctx, x, y, w, h, 7)
    ctx.fill()
    ctx.restore()
    // Inner hinge shadow cast over the revealed cavity.
    const sg = ctx.createLinearGradient(x, 0, x + w * 0.4, 0)
    sg.addColorStop(0, `rgba(0,0,0,${0.35 * clamp(open, 0, 1)})`)
    sg.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = sg
    ctx.fillRect(x, y + 3, w * 0.4, h - 6)
    return
  }

  if (m === 'drawer') {
    drawShadow()
    const open = clamp(p, 0, 1.12)
    const dy = open * h * 0.72
    const openAlpha = 1 - 0.58 * smoothstep(0.25, 1, p)
    ctx.save()
    ctx.globalAlpha *= openAlpha
    ctx.translate(0, dy)
    ctx.scale(1 + open * 0.04, 1 + open * 0.04)
    paintCoverOrFallback(ctx, kind, w, h, col, sprite)
    ctx.restore()
    const sg = ctx.createLinearGradient(0, y + dy - 12, 0, y + dy)
    sg.addColorStop(0, 'rgba(0,0,0,0)')
    sg.addColorStop(1, `rgba(0,0,0,${0.35 * clamp(open, 0, 1) * openAlpha})`)
    ctx.fillStyle = sg
    ctx.fillRect(x, y + dy - 12, w, 12)
    return
  }

  // Lid-type: body stays put cleanly, lid lifts aside and fades softly so it never blocks neighboring spots.
  drawShadow()
  const open = clamp(p, 0, 1.12)
  const split = y + h * 0.36
  ctx.save()
  ctx.beginPath()
  ctx.rect(x - 16, split - 0.5, w + 32, h + 20)
  ctx.clip()
  paintCoverOrFallback(ctx, kind, w, h, col, sprite)
  ctx.restore()

  const lidAlpha = 1 - 0.8 * smoothstep(0.2, 1, p)
  if (lidAlpha > 0.02) {
    ctx.save()
    ctx.globalAlpha *= lidAlpha
    ctx.translate(dir * open * w * 0.34, -open * h * 0.42)
    ctx.rotate(dir * open * 0.52)
    ctx.scale(1, 1 - open * 0.22)
    ctx.beginPath()
    ctx.rect(x - 16, y - 28, w + 32, split - (y - 28) + 0.5)
    ctx.clip()
    paintCoverOrFallback(ctx, kind, w, h, col, sprite)
    ctx.restore()
  }
}

export const COVER_KIND_MOTION = MOTION
