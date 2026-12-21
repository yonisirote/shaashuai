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

function drawMeadow(
  ctx: CanvasRenderingContext2D,
  flowers: Flower[],
  b: WorldBounds,
  time: number,
): void {
  ctx.save()
  ctx.lineCap = 'round'
  for (const f of flowers) {
    if (f.x < b.minX - 30 || f.x > b.maxX + 30 || f.y > b.maxY + 40) continue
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
    // head
    if (f.kind === 0) {
      ctx.fillStyle = f.color
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2 + sway * 0.05
        ctx.beginPath()
        ctx.arc(tx + Math.cos(a) * f.r * 0.85, ty + Math.sin(a) * f.r * 0.85, f.r * 0.62, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.fillStyle = '#e8a21c'
      ctx.beginPath()
      ctx.arc(tx, ty, f.r * 0.5, 0, Math.PI * 2)
      ctx.fill()
    } else {
      ctx.fillStyle = f.color
      ctx.beginPath()
      ctx.ellipse(tx, ty, f.r * 0.9, f.r * 1.3, sway * 0.04, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)'
      ctx.beginPath()
      ctx.arc(tx - f.r * 0.25, ty - f.r * 0.4, f.r * 0.35, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.restore()
}

function drawLetters(
  ctx: CanvasRenderingContext2D,
  letters: FloatingLetter[],
  b: WorldBounds,
  time: number,
): void {
  const bandW = Math.min(220, Math.max(60, b.width * 0.13))
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  for (const l of letters) {
    const baseX = l.side < 0 ? b.minX + 28 + l.u * bandW : b.maxX - 28 - l.u * bandW
    const x = baseX + Math.cos(time * l.speed * 0.8 + l.phase) * 12
    const yRange = Math.max(300, b.height - 140)
    const y = b.minY + 50 + (l.baseY / 720) * yRange + Math.sin(time * l.speed + l.phase) * 20
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(Math.sin(time * l.speed * 0.6 + l.phase) * 0.14)
    ctx.globalAlpha = l.alpha
    ctx.font = `800 ${l.size}px Heebo, "Noto Sans Hebrew", "Arial Hebrew", sans-serif`
    ctx.lineWidth = 3
    ctx.strokeStyle = 'rgba(140, 90, 30, 0.55)'
    ctx.strokeText(l.ch, 0, 0)
    ctx.fillStyle = 'rgba(255, 246, 214, 1)'
    ctx.fillText(l.ch, 0, 0)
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
    drawMeadow(ctx, flowers, b, time)

    if (!vp.reducedMotion) {
      spawnAcc += dt * (vp.isLowPower ? 2.5 : 5)
      while (spawnAcc >= 1) {
        spawnAcc -= 1
        spawnPollen(false)
      }
      pollen.update(dt)
    }
    pollen.draw(ctx, time)
    drawLetters(ctx, letters, b, time)
  }

  const frame = (now: number): void => {
    raf = 0
    if (disposed) return
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016
    last = now
    time += dt
    render(dt)
    if (!vp.reducedMotion) raf = requestAnimationFrame(frame)
  }

  const kick = (): void => {
    if (disposed) return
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
  kick()

  return () => {
    disposed = true
    if (raf) cancelAnimationFrame(raf)
    ro?.disconnect()
    window.removeEventListener('resize', onResize)
  }
}
