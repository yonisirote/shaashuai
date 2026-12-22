import {
  ParticlePool,
  WORLD_H,
  WORLD_W,
  computeViewport,
  createOffscreenCache,
  drawSunbeams,
  loadImage,
  mulberry32,
  setupCanvas,
  type OffscreenCache,
  type ViewportState,
  type WorldBounds,
} from '../engine'
import hubBgUrl from '../assets/art/hub-bg.webp'

const HUB_BG_LQIP_URL =
  'data:image/webp;base64,UklGRmIBAABXRUJQVlA4IFYBAABQCgCdASpAACQAPq1GnEmmI6KhMBqtUMAViUAVJQLgWIYR/Pmap+MFxHOBovz7nu0U83jui/BbDZnMIYpnDMUVqzDYes5Hyf9OlR9TMpJJDC51Nt9V8kozKRGAAP7tQLp0nXk4Ki6NfLgnT7HLnn4AFrVsCt1arNo9RKtIUUVWX1IArfvOjbRakUAqo0ySJjHYzYaCZAzeP4DlkbynUDgctR7vUeYehQD65SwXADy/B2InlxfFeM6buB8lwUo7UxedQmvQfpfaynof+Y0K7KDNZTTT3e3IIPYTXSm2shpRsc2F50QPckOkZdUoCQk/wAJAsyL1r/AQtSK/ybvUKPNkKqiiGPHiWjGFISUeHRq3BQsVSjTL4tBPSezZUmiMmUw0C+u2Vofd/gKQJqE7rFjdEmV4PlZ6p24oxB0FeYYEfrDbxBMjXN5R93W/rHdDWU5bACgAAAA='

let cachedHubBg: HTMLImageElement | null = null
let cachedHubLqip: HTMLImageElement | null = null
let hubBgPromise: Promise<HTMLImageElement> | null = null

function warmHubBackdrop(): Promise<HTMLImageElement> {
  if (typeof window !== 'undefined' && typeof document !== 'undefined' && !cachedHubLqip) {
    const lqipImg = new Image()
    lqipImg.src = HUB_BG_LQIP_URL
    cachedHubLqip = lqipImg

    if (!document.head.querySelector(`link[data-hub-bg-preload]`)) {
      const link = document.createElement('link')
      link.rel = 'preload'
      link.as = 'image'
      link.href = hubBgUrl
      link.setAttribute('fetchpriority', 'high')
      link.setAttribute('data-hub-bg-preload', '1')
      document.head.appendChild(link)
    }
  }
  if (!hubBgPromise) {
    hubBgPromise = loadImage(hubBgUrl).then((img) => {
      cachedHubBg = img
      return img
    })
  }
  return hubBgPromise
}

// Kick off preload at module-evaluation time so hub-bg.webp fetches immediately.
if (typeof window !== 'undefined') {
  void warmHubBackdrop().catch(() => {})
}

const LETTERS = 'אבגדהוזחטיכלמנסעפצקרשת'.split('')

interface FloatingLetter {
  ch: string
  side: -1 | 1
  u: number
  baseY: number
  size: number
  speed: number
  phase: number
  alpha: number
}

interface Flower {
  x: number
  y: number
  h: number
  phase: number
  amp: number
  kind: 0 | 1 | 2
  color: string
  r: number
}

interface Cloud {
  x: number
  y: number
  scale: number
  speed: number
  alpha: number
}

const FLOWER_COLORS = ['#ffd24a', '#fff6e0', '#f08a7c', '#9aa8f2', '#ffb04a', '#f5a3c7']

function buildLetters(): FloatingLetter[] {
  const rnd = mulberry32(77)
  return LETTERS.map((ch, i) => ({
    ch,
    side: i % 2 === 0 ? -1 : 1,
    u: rnd(),
    baseY: 30 + ((i * 53) % 640) + rnd() * 30,
    size: 34 + rnd() * 30,
    speed: 0.25 + rnd() * 0.3,
    phase: rnd() * Math.PI * 2,
    alpha: 0.2 + rnd() * 0.14,
  }))
}

function buildFlowers(): Flower[] {
  const rnd = mulberry32(2024)
  const out: Flower[] = []
  for (let i = 0; i < 90; i++) {
    const roll = rnd()
    out.push({
      x: -520 + rnd() * 2320,
      y: 612 + rnd() * 200,
      h: 20 + rnd() * 34,
      phase: rnd() * Math.PI * 2,
      amp: 3 + rnd() * 4,
      kind: roll < 0.5 ? 0 : roll < 0.78 ? 1 : 2,
      color: FLOWER_COLORS[Math.floor(rnd() * FLOWER_COLORS.length)],
      r: 4 + rnd() * 3,
    })
  }
  out.sort((a, b) => a.y - b.y)
  return out
}

function buildClouds(): Cloud[] {
  const rnd = mulberry32(31)
  return Array.from({ length: 6 }, (_, i) => ({
    x: rnd() * 1800 - 400,
    y: 22 + i * 26 + rnd() * 18,
    scale: 0.7 + rnd() * 0.7,
    speed: 3 + rnd() * 5,
    alpha: 0.3 + rnd() * 0.2,
  }))
}

function makeCloudSprite(): OffscreenCache {
  return createOffscreenCache(360, 140, (ctx, w, h) => {
    const puffs: Array<[number, number, number]> = [
      [0.18, 0.62, 50],
      [0.34, 0.45, 62],
      [0.52, 0.38, 70],
      [0.7, 0.5, 58],
      [0.84, 0.64, 44],
      [0.5, 0.68, 78],
    ]
    for (const [px, py, r] of puffs) {
      const cx = px * w
      const cy = py * h
      ctx.save()
      ctx.translate(cx, cy)
      ctx.scale(1, 0.62)
      const g = ctx.createRadialGradient(0, -r * 0.2, r * 0.1, 0, 0, r)
      g.addColorStop(0, 'rgba(255, 252, 240, 0.95)')
      g.addColorStop(0.6, 'rgba(255, 240, 214, 0.55)')
      g.addColorStop(1, 'rgba(255, 232, 200, 0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(0, 0, r, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
  })
}

function drawClouds(
  ctx: CanvasRenderingContext2D,
  sprite: OffscreenCache,
  clouds: Cloud[],
  b: WorldBounds,
  time: number,
): void {
  const span = b.width + 800
  for (const c of clouds) {
    const w = sprite.w * c.scale
    const h = sprite.h * c.scale
    const raw = c.x + time * c.speed - (b.minX - 400)
    const x = b.minX - 400 + (((raw % span) + span) % span)
    ctx.globalAlpha = c.alpha
    ctx.drawImage(sprite.canvas, x - w / 2, c.y, w, h)
  }
  ctx.globalAlpha = 1
}

const FLOWER_HEAD_R = 6
const FLOWER_HEAD_SIZE = 24

function makeFlowerHeadSprite(kind: 0 | 1, color: string): OffscreenCache {
  const size = FLOWER_HEAD_SIZE
  return createOffscreenCache(
    size,
    size,
    (c) => {
      const c0 = size / 2
      if (kind === 0) {
        c.fillStyle = color
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2
          c.beginPath()
          c.arc(
            c0 + Math.cos(a) * FLOWER_HEAD_R * 0.85,
            c0 + Math.sin(a) * FLOWER_HEAD_R * 0.85,
            FLOWER_HEAD_R * 0.62,
            0,
            Math.PI * 2,
          )
          c.fill()
        }
        c.fillStyle = '#e8a21c'
        c.beginPath()
        c.arc(c0, c0, FLOWER_HEAD_R * 0.5, 0, Math.PI * 2)
        c.fill()
      } else {
        c.fillStyle = color
        c.beginPath()
        c.ellipse(c0, c0, FLOWER_HEAD_R * 0.9, FLOWER_HEAD_R * 1.3, 0, 0, Math.PI * 2)
        c.fill()
        c.fillStyle = 'rgba(255, 255, 255, 0.45)'
        c.beginPath()
        c.arc(c0 - FLOWER_HEAD_R * 0.25, c0 - FLOWER_HEAD_R * 0.4, FLOWER_HEAD_R * 0.35, 0, Math.PI * 2)
        c.fill()
      }
    },
    2,
  )
}

function buildFlowerHeadSprites(): Map<string, OffscreenCache> {
  const map = new Map<string, OffscreenCache>()
  for (const color of FLOWER_COLORS) {
    map.set(`0:${color}`, makeFlowerHeadSprite(0, color))
    map.set(`1:${color}`, makeFlowerHeadSprite(1, color))
  }
  return map
}

function drawMeadow(
  ctx: CanvasRenderingContext2D,
  flowers: Flower[],
  headSprites: Map<string, OffscreenCache>,
  b: WorldBounds,
  time: number,
): void {
  ctx.save()
  ctx.lineCap = 'round'
  for (const f of flowers) {
    if (
      f.x < b.minX - 30 ||
      f.x > b.maxX + 30 ||
      f.y > b.maxY + 40 ||
      f.y - f.h - f.amp < b.minY - 20
    )
      continue
    const sway = Math.sin(time * 1.25 + f.phase + f.x * 0.01) * f.amp
    const tx = f.x + sway
    const ty = f.y - f.h
    if (f.kind === 2) {
      // grass tuft
      ctx.strokeStyle = 'rgba(86, 128, 52, 0.85)'
      ctx.lineWidth = 2.4
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath()
        ctx.moveTo(f.x + k * 3, f.y)
        ctx.quadraticCurveTo(f.x + k * 4, f.y - f.h * 0.5, f.x + k * 9 + sway * (0.8 + k * 0.2), f.y - f.h * 0.8)
        ctx.stroke()
      }
      continue
    }
    ctx.strokeStyle = 'rgba(78, 122, 48, 0.9)'
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.moveTo(f.x, f.y)
    ctx.quadraticCurveTo(f.x + sway * 0.2, f.y - f.h * 0.55, tx, ty)
    ctx.stroke()
    // head: cached per (kind, color)
    const sprite = headSprites.get(`${f.kind}:${f.color}`)
    if (sprite) {
      const scale = f.r / FLOWER_HEAD_R
      const dim = FLOWER_HEAD_SIZE * scale
      ctx.save()
      ctx.translate(tx, ty)
      ctx.rotate(sway * (f.kind === 0 ? 0.05 : 0.04))
      ctx.drawImage(sprite.canvas, -dim / 2, -dim / 2, dim, dim)
      ctx.restore()
    }
  }
  ctx.restore()
}

function makeLetterSprites(letters: FloatingLetter[]): OffscreenCache[] {
  const measure = document.createElement('canvas').getContext('2d')
  return letters.map((l) => {
    const font = `800 ${l.size}px Heebo, "Noto Sans Hebrew", "Arial Hebrew", sans-serif`
    let textW = l.size
    if (measure) {
      measure.font = font
      textW = measure.measureText(l.ch).width
    }
    const w = Math.ceil(textW + l.size * 0.5 + 12)
    const h = Math.ceil(l.size * 1.5 + 12)
    return createOffscreenCache(
      w,
      h,
      (c) => {
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.lineJoin = 'round'
        c.font = font
        c.lineWidth = 3
        c.strokeStyle = 'rgba(140, 90, 30, 0.55)'
        c.fillStyle = 'rgba(255, 246, 214, 1)'
        c.strokeText(l.ch, w / 2, h / 2)
        c.fillText(l.ch, w / 2, h / 2)
      },
      2,
    )
  })
}

function drawLetters(
  ctx: CanvasRenderingContext2D,
  letters: FloatingLetter[],
  sprites: OffscreenCache[],
  b: WorldBounds,
  time: number,
): void {
  const bandW = Math.min(220, Math.max(60, b.width * 0.13))
  ctx.save()
  for (let i = 0; i < letters.length; i++) {
    const l = letters[i]
    const sprite = sprites[i]
    if (!sprite) continue
    const baseX = l.side < 0 ? b.minX + 28 + l.u * bandW : b.maxX - 28 - l.u * bandW
    const x = baseX + Math.cos(time * l.speed * 0.8 + l.phase) * 12
    const yRange = Math.max(300, b.height - 140)
    const y = b.minY + 50 + (l.baseY / 720) * yRange + Math.sin(time * l.speed + l.phase) * 20
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(Math.sin(time * l.speed * 0.6 + l.phase) * 0.14)
    ctx.globalAlpha = l.alpha
    ctx.drawImage(sprite.canvas, -sprite.w / 2, -sprite.h / 2, sprite.w, sprite.h)
    ctx.restore()
  }
  ctx.restore()
}

/**
 * Start the animated Home hillside atmosphere on `canvas`. Returns a cleanup function.
 */
export function startHubCanvas(canvas: HTMLCanvasElement): () => void {
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) return () => {}

  const letters = buildLetters()
  const flowers = buildFlowers()
  const clouds = buildClouds()
  const cloudSprite = makeCloudSprite()
  const flowerHeadSprites = buildFlowerHeadSprites()
  let letterSprites = makeLetterSprites(letters)
  const pollen = new ParticlePool(140)
  const rnd = mulberry32(909)

  let bg: HTMLImageElement | null = cachedHubBg
  let bgAlpha = bg ? 1 : 0
  let vp: ViewportState = computeViewport(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight)
  let raf = 0
  let disposed = false
  let last = 0
  let time = 0
  let spawnAcc = 0

  const spawnPollen = (initial: boolean): void => {
    const b = vp.worldBounds
    pollen.spawn({
      kind: rnd() < 0.18 ? 'firefly' : 'ember',
      x: b.minX + rnd() * b.width,
      y: initial ? 160 + rnd() * 560 : 420 + rnd() * 340,
      vx: (rnd() - 0.5) * 10,
      vy: -(5 + rnd() * 9),
      ax: (rnd() - 0.5) * 3,
      size: 1.2 + rnd() * 1.8,
      life: 9 + rnd() * 8,
      color: rnd() < 0.5 ? '#ffd970' : '#ffe9a8',
      alpha: 0.55 + rnd() * 0.35,
    })
  }

  const warmPollen = (): void => {
    pollen.clear()
    for (let i = 0; i < 46; i++) spawnPollen(true)
    for (let i = 0; i < 80; i++) pollen.update(0.05)
  }

  const drawCoverImage = (img: HTMLImageElement, b: WorldBounds): void => {
    const iw = img.naturalWidth || img.width || WORLD_W
    const ih = img.naturalHeight || img.height || WORLD_H
    const s = Math.max(b.width / iw, b.height / ih)
    const dw = iw * s
    const dh = ih * s
    const dx = b.minX + (b.width - dw) * 0.5
    const dy = b.minY + (b.height - dh) * 0.5
    ctx.drawImage(img, dx, dy, dw, dh)
  }

  const render = (dt: number): void => {
    const b = vp.worldBounds
    setupCanvas(canvas, ctx, vp)

    if (!bg || bgAlpha < 1) {
      const sky = ctx.createLinearGradient(0, b.minY, 0, b.maxY)
      sky.addColorStop(0, '#b6dce8')
      sky.addColorStop(0.45, '#f5ebd1')
      sky.addColorStop(0.75, '#d6deaa')
      sky.addColorStop(1, '#9ab772')
      ctx.fillStyle = sky
      ctx.fillRect(b.minX - 2, b.minY - 2, b.width + 4, b.height + 4)

      if (cachedHubLqip && cachedHubLqip.complete && cachedHubLqip.naturalWidth > 0) {
        drawCoverImage(cachedHubLqip, b)
      }
    }

    if (bg) {
      if (bgAlpha < 1) {
        bgAlpha = vp.reducedMotion ? 1 : Math.min(1, bgAlpha + dt / 0.24)
      }
      ctx.save()
      ctx.globalAlpha = bgAlpha
      drawCoverImage(bg, b)
      ctx.restore()
    }

    drawSunbeams(ctx, 1100, -90, time, 0.075)
    drawClouds(ctx, cloudSprite, clouds, b, time)
    drawMeadow(ctx, flowers, flowerHeadSprites, b, time)

    if (!vp.reducedMotion) {
      spawnAcc += dt * (vp.isLowPower ? 2.5 : 5)
      while (spawnAcc >= 1) {
        spawnAcc -= 1
        spawnPollen(false)
      }
      pollen.update(dt)
    }
    pollen.draw(ctx, time)
    drawLetters(ctx, letters, letterSprites, b, time)
  }

  const frame = (now: number): void => {
    raf = 0
    if (disposed) return
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016
    last = now
    time += dt
    render(dt)
    if (!vp.reducedMotion && !document.hidden) raf = requestAnimationFrame(frame)
  }

  const kick = (): void => {
    if (disposed) return
    if (document.hidden) {
      if (raf) cancelAnimationFrame(raf)
      raf = 0
      return
    }
    if (vp.reducedMotion) {
      if (raf) cancelAnimationFrame(raf)
      raf = 0
      time = 3.2
      render(0)
    } else if (!raf) {
      last = 0
      raf = requestAnimationFrame(frame)
    }
  }

  const onVisibilityChange = (): void => {
    if (disposed) return
    if (document.hidden) {
      if (raf) cancelAnimationFrame(raf)
      raf = 0
    } else {
      kick()
    }
  }

  const onResize = (): void => {
    const next = computeViewport(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight)
    const wasReduced = vp.reducedMotion
    vp = next
    if (vp.reducedMotion && !wasReduced) warmPollen()
    kick()
  }

  warmPollen()
  if (!bg) {
    warmHubBackdrop()
      .then((img) => {
        if (disposed) return
        bg = img
        kick()
      })
      .catch(() => kick())
  }

  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(onResize) : null
  ro?.observe(canvas)
  window.addEventListener('resize', onResize)
  document.addEventListener('visibilitychange', onVisibilityChange)

  const fonts = typeof document !== 'undefined' ? document.fonts : undefined
  if (fonts && fonts.ready) {
    fonts.ready
      .then(() => {
        if (disposed) return
        letterSprites = makeLetterSprites(letters)
        kick()
      })
      .catch(() => {})
  }

  kick()

  return () => {
    disposed = true
    if (raf) cancelAnimationFrame(raf)
    ro?.disconnect()
    window.removeEventListener('resize', onResize)
    document.removeEventListener('visibilitychange', onVisibilityChange)
  }
}
