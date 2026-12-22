import { useEffect, useState } from 'react'
import { WORLD_H, WORLD_W, type WorldBounds } from './viewport'

const imageCache = new Map<string, Promise<HTMLImageElement>>()
const resolvedImages = new Map<string, HTMLImageElement>()

export function loadImage(src: string): Promise<HTMLImageElement> {
  const ready = resolvedImages.get(src)
  if (ready) return Promise.resolve(ready)

  const pending = imageCache.get(src)
  if (pending) return pending

  const p = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.decoding = 'async'
    const finish = () => {
      resolvedImages.set(src, img)
      resolve(img)
    }
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().then(finish, finish)
      } else {
        finish()
      }
    }
    img.onerror = (err) => {
      imageCache.delete(src)
      reject(err)
    }
    img.src = src
  })
  imageCache.set(src, p)
  return p
}

export function getLoadedImage(src: string): HTMLImageElement | null {
  return resolvedImages.get(src) ?? null
}

/** Preload a dictionary of asset URLs and track readiness. */
export function useImageMap<K extends string>(
  sources: Record<K, string>,
): { images: Partial<Record<K, HTMLImageElement>>; ready: boolean } {
  const [state, setState] = useState<{
    images: Partial<Record<K, HTMLImageElement>>
    ready: boolean
  }>(() => {
    const out: Partial<Record<K, HTMLImageElement>> = {}
    let allReady = true
    for (const key of Object.keys(sources) as K[]) {
      const hit = resolvedImages.get(sources[key])
      if (hit) out[key] = hit
      else allReady = false
    }
    return { images: out, ready: allReady }
  })

  const keySig = Object.values(sources).join('|')

  useEffect(() => {
    let alive = true
    const entries = Object.entries(sources) as [K, string][]
    const loadedMap: Partial<Record<K, HTMLImageElement>> = {}
    let remaining = entries.length
    let flushRaf = 0

    for (const [k, url] of entries) {
      const hit = resolvedImages.get(url)
      if (hit) {
        loadedMap[k] = hit
        remaining--
      }
    }

    if (remaining === 0) {
      setState((prev) => (prev.ready ? prev : { images: { ...loadedMap }, ready: true }))
      return
    }

    const scheduleFlush = (done: boolean) => {
      if (!alive) return
      if (done) {
        if (flushRaf) {
          cancelAnimationFrame(flushRaf)
          flushRaf = 0
        }
        setState({ images: { ...loadedMap }, ready: true })
        return
      }
      if (!flushRaf) {
        flushRaf = requestAnimationFrame(() => {
          flushRaf = 0
          if (alive) setState({ images: { ...loadedMap }, ready: remaining <= 0 })
        })
      }
    }

    for (const [k, url] of entries) {
      if (loadedMap[k]) continue
      loadImage(url)
        .then((img) => {
          if (!alive) return
          loadedMap[k] = img
          remaining--
          scheduleFlush(remaining <= 0)
        })
        .catch(() => {
          if (!alive) return
          remaining--
          if (remaining <= 0) scheduleFlush(true)
        })
    }

    return () => {
      alive = false
      if (flushRaf) cancelAnimationFrame(flushRaf)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keySig])

  return state
}

export interface DrawBackdropOptions {
  /** Alpha blending for cross-fading day/night scenes. */
  alpha?: number
  /** Optional top/bottom tint wash over extended margins. */
  topWash?: string
  bottomWash?: string
}

interface EdgePalette {
  topStops: string[]
  topDeep: string
  botStops: string[]
  botDeep: string
  leftAvg: string
  rightAvg: string
  topGradCtx?: CanvasRenderingContext2D
  topHGrad?: CanvasGradient
  botHGrad?: CanvasGradient
  seamTopGrad?: CanvasGradient
  seamBotGrad?: CanvasGradient
}

const edgePaletteCache = new WeakMap<HTMLImageElement, EdgePalette>()
let sampleCanvas: HTMLCanvasElement | null = null
let sampleCtx: CanvasRenderingContext2D | null = null

function rgbStr(r: number, g: number, b: number, darken = 1): string {
  return `rgb(${Math.round(r * darken)}, ${Math.round(g * darken)}, ${Math.round(b * darken)})`
}

function getEdgePalette(img: HTMLImageElement, sx: number, sy: number, sw: number, sh: number): EdgePalette {
  const cached = edgePaletteCache.get(img)
  if (cached) return cached

  const fallback: EdgePalette = {
    topStops: ['#79a6c8', '#79a6c8', '#79a6c8', '#79a6c8', '#79a6c8'],
    topDeep: '#5882a6',
    botStops: ['#4b5e36', '#4b5e36', '#4b5e36', '#4b5e36', '#4b5e36'],
    botDeep: '#334224',
    leftAvg: '#687e5c',
    rightAvg: '#687e5c',
  }

  if (typeof document === 'undefined') return fallback
  if (!sampleCanvas) {
    sampleCanvas = document.createElement('canvas')
    sampleCanvas.width = 25
    sampleCanvas.height = 16
    sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true })
  }
  if (!sampleCtx) return fallback

  sampleCtx.clearRect(0, 0, 25, 16)
  sampleCtx.drawImage(img, sx, sy, sw, sh, 0, 0, 25, 16)
  const { data } = sampleCtx.getImageData(0, 0, 25, 16)

  const pxAt = (cx: number, cy: number): [number, number, number] => {
    const idx = (cy * 25 + cx) * 4
    return [data[idx], data[idx + 1], data[idx + 2]]
  }

  const cols = [2, 7, 12, 17, 22]
  const topStops: string[] = []
  const botStops: string[] = []
  let tr = 0, tg = 0, tb = 0
  let br = 0, bg = 0, bb = 0
  for (const cx of cols) {
    const [r0, g0, b0] = pxAt(cx, 0)
    const [r1, g1, b1] = pxAt(cx, 1)
    const mr = (r0 + r1) * 0.5
    const mg = (g0 + g1) * 0.5
    const mb = (b0 + b1) * 0.5
    topStops.push(rgbStr(mr, mg, mb))
    tr += mr; tg += mg; tb += mb

    const [r2, g2, b2] = pxAt(cx, 14)
    const [r3, g3, b3] = pxAt(cx, 15)
    const mbr = (r2 + r3) * 0.5
    const mbg = (g2 + g3) * 0.5
    const mbb = (b2 + b3) * 0.5
    botStops.push(rgbStr(mbr, mbg, mbb))
    br += mbr; bg += mbg; bb += mbb
  }

  const avgCol = (cx: number): string => {
    let r = 0, g = 0, b = 0
    for (let cy = 2; cy < 14; cy++) {
      const [cr, cg, cb] = pxAt(cx, cy)
      r += cr; g += cg; b += cb
    }
    return rgbStr(r / 12, g / 12, b / 12)
  }

  const palette: EdgePalette = {
    topStops,
    topDeep: rgbStr(tr / 5, tg / 5, tb / 5, 0.72),
    botStops,
    botDeep: rgbStr(br / 5, bg / 5, bb / 5, 0.68),
    leftAvg: avgCol(0),
    rightAvg: avgCol(24),
  }
  edgePaletteCache.set(img, palette)
  return palette
}

/**
 * Draw a 16:9 storybook illustration locked 1:1 to the logical `1280×720`
 * playfield so interactive hotspots align identically across every screen, while
 * seamlessly extending smooth color-matched atmospheric gradients into extra
 * viewport margins with zero barcode pixel stretching.
 */
export function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  bounds: WorldBounds,
  opts: DrawBackdropOptions = {},
): void {
  const iw = img.naturalWidth || img.width
  const ih = img.naturalHeight || img.height
  if (!iw || !ih) return

  // Fit source inside 1280x720 covering the playfield without distortion.
  const imgAspect = iw / ih
  const worldAspect = WORLD_W / WORLD_H
  let sx = 0
  let sy = 0
  let sw = iw
  let sh = ih
  if (imgAspect > worldAspect) {
    sw = ih * worldAspect
    sx = (iw - sw) * 0.5
  } else if (imgAspect < worldAspect) {
    sh = iw / worldAspect
    sy = (ih - sh) * 0.5
  }

  const pal = getEdgePalette(img, sx, sy, sw, sh)

  ctx.save()
  if (opts.alpha !== undefined) ctx.globalAlpha *= opts.alpha

  // Extend horizontal margins with color-matched washes + soft edge feathering.
  if (bounds.minX < 0) {
    ctx.fillStyle = pal.leftAvg
    ctx.fillRect(bounds.minX - 2, bounds.minY - 2, -bounds.minX + 6, bounds.height + 4)
  }
  if (bounds.maxX > WORLD_W) {
    ctx.fillStyle = pal.rightAvg
    ctx.fillRect(WORLD_W - 4, bounds.minY - 2, bounds.maxX - WORLD_W + 6, bounds.height + 4)
  }

  // Extend vertical margins (e.g. portrait phones) with smooth horizontal-to-vertical washes (no 1px stretching).
  if (bounds.minY < 0 || bounds.maxY > WORLD_H) {
    if (pal.topGradCtx !== ctx) {
      const topH = ctx.createLinearGradient(0, 0, WORLD_W, 0)
      const topDenom = pal.topStops.length - 1
      for (let i = 0; i < pal.topStops.length; i++) topH.addColorStop(i / topDenom, pal.topStops[i])

      const botH = ctx.createLinearGradient(0, 0, WORLD_W, 0)
      const botDenom = pal.botStops.length - 1
      for (let i = 0; i < pal.botStops.length; i++) botH.addColorStop(i / botDenom, pal.botStops[i])

      const seamTop = ctx.createLinearGradient(0, 0, 0, 26)
      seamTop.addColorStop(0, pal.topStops[2])
      seamTop.addColorStop(1, 'rgba(0,0,0,0)')

      const seamBot = ctx.createLinearGradient(0, WORLD_H - 26, 0, WORLD_H)
      seamBot.addColorStop(0, 'rgba(0,0,0,0)')
      seamBot.addColorStop(1, pal.botStops[2])

      pal.topGradCtx = ctx
      pal.topHGrad = topH
      pal.botHGrad = botH
      pal.seamTopGrad = seamTop
      pal.seamBotGrad = seamBot
    }
  }

  if (bounds.minY < 0) {
    ctx.fillStyle = pal.topHGrad!
    ctx.fillRect(bounds.minX - 2, bounds.minY - 2, bounds.width + 4, -bounds.minY + 10)

    const depth = ctx.createLinearGradient(0, bounds.minY, 0, 12)
    depth.addColorStop(0, opts.topWash ?? pal.topDeep)
    depth.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = depth
    ctx.fillRect(bounds.minX - 2, bounds.minY - 2, bounds.width + 4, 14 - bounds.minY)
  }

  if (bounds.maxY > WORLD_H) {
    ctx.fillStyle = pal.botHGrad!
    ctx.fillRect(bounds.minX - 2, WORLD_H - 10, bounds.width + 4, bounds.maxY - WORLD_H + 12)

    const depth = ctx.createLinearGradient(0, WORLD_H - 12, 0, bounds.maxY)
    depth.addColorStop(0, 'rgba(0,0,0,0)')
    depth.addColorStop(1, opts.bottomWash ?? pal.botDeep)
    ctx.fillStyle = depth
    ctx.fillRect(bounds.minX - 2, WORLD_H - 12, bounds.width + 4, bounds.maxY - WORLD_H + 14)
  }

  // Main centered playfield artwork.
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, WORLD_W, WORLD_H)

  // Softly blend top/bottom painting seams so vertical extensions read as continuous painted edges.
  if (bounds.minY < 0 && pal.seamTopGrad) {
    ctx.save()
    ctx.globalAlpha *= 0.45
    ctx.fillStyle = pal.seamTopGrad
    ctx.fillRect(0, -2, WORLD_W, 28)
    ctx.restore()
  }
  if (bounds.maxY > WORLD_H && pal.seamBotGrad) {
    ctx.save()
    ctx.globalAlpha *= 0.45
    ctx.fillStyle = pal.seamBotGrad
    ctx.fillRect(0, WORLD_H - 26, WORLD_W, 28)
    ctx.restore()
  }

  ctx.restore()
}

export interface DrawSpriteOptions {
  /** Target height in world units (width scales proportionally unless `w` is also provided). */
  h?: number
  /** Target width in world units (height scales proportionally unless `h` is also provided). */
  w?: number
  /** Normalized horizontal anchor (0 = left, 0.5 = center, 1 = right). Defaults to 0.5. */
  anchorX?: number
  /** Normalized vertical anchor (0 = top, 0.5 = center, 1 = bottom). Defaults to 0.5. */
  anchorY?: number
  rot?: number
  scaleX?: number
  scaleY?: number
  alpha?: number
  /** Optional soft grounded contact ellipse drawn under sprite. */
  shadowAlpha?: number
  shadowOffsetY?: number
}

/**
 * Draw a trimmed transparent illustration sprite with proportional aspect sizing,
 * anchor control, squash/stretch, rotation, and optional grounded shadow.
 */
export function drawSprite(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  opts: DrawSpriteOptions = {},
): { w: number; h: number } {
  const nw = img.naturalWidth || img.width || 1
  const nh = img.naturalHeight || img.height || 1
  let dw: number
  let dh: number
  if (opts.w !== undefined && opts.h !== undefined) {
    dw = opts.w
    dh = opts.h
  } else if (opts.h !== undefined) {
    dh = opts.h
    dw = (nw / nh) * dh
  } else if (opts.w !== undefined) {
    dw = opts.w
    dh = (nh / nw) * dw
  } else {
    dw = nw
    dh = nh
  }

  const ax = opts.anchorX ?? 0.5
  const ay = opts.anchorY ?? 0.5
  const sx = opts.scaleX ?? 1
  const sy = opts.scaleY ?? 1

  ctx.save()
  if (opts.alpha !== undefined) ctx.globalAlpha *= opts.alpha

  if (opts.shadowAlpha && opts.shadowAlpha > 0.005) {
    const syOff = opts.shadowOffsetY ?? dh * (1 - ay) * 0.92
    ctx.save()
    ctx.fillStyle = `rgba(22, 14, 8, ${opts.shadowAlpha})`
    ctx.beginPath()
    ctx.ellipse(x, y + syOff, dw * 0.4 * Math.abs(sx), Math.max(4, dw * 0.11), 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  ctx.translate(x, y)
  if (opts.rot) ctx.rotate(opts.rot)
  if (sx !== 1 || sy !== 1) ctx.scale(sx, sy)
  ctx.drawImage(img, -dw * ax, -dh * ay, dw, dh)
  ctx.restore()

  return { w: dw, h: dh }
}
