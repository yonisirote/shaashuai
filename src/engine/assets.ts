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
    img.onload = () => {
      resolvedImages.set(src, img)
      resolve(img)
    }
    img.onerror = (err) => reject(err)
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
    Promise.all(
      entries.map(([k, url]) =>
        loadImage(url).then((img) => [k, img] as const),
      ),
    )
      .then((loaded) => {
        if (!alive) return
        const next: Partial<Record<K, HTMLImageElement>> = {}
        for (const [k, img] of loaded) next[k] = img
        setState({ images: next, ready: true })
      })
      .catch(() => {
        // Partial failures shouldn't freeze the scene.
      })
    return () => {
      alive = false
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

/**
 * Draw a 16:10 storybook illustration locked 1:1 to the logical `1200×760`
 * playfield so interactive hotspots align identically across every screen, while
 * smoothly extending mirrored edge strips outward to fill `worldBounds` with
 * zero dark letterboxing on portrait phones or ultrawide monitors.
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

  // Fit source inside 1200x760 covering the playfield without distortion.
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

  ctx.save()
  if (opts.alpha !== undefined) ctx.globalAlpha *= opts.alpha

  // Extend horizontal margins by stretching edge slices smoothly.
  const edgeSrcW = Math.max(4, Math.min(28, sw * 0.025))
  if (bounds.minX < 0) {
    ctx.drawImage(
      img,
      sx,
      sy,
      edgeSrcW,
      sh,
      bounds.minX - 2,
      0,
      -bounds.minX + 4,
      WORLD_H,
    )
  }
  if (bounds.maxX > WORLD_W) {
    ctx.drawImage(
      img,
      sx + sw - edgeSrcW,
      sy,
      edgeSrcW,
      sh,
      WORLD_W - 2,
      0,
      bounds.maxX - WORLD_W + 4,
      WORLD_H,
    )
  }

  // Main centered playfield artwork.
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, WORLD_W, WORLD_H)

  // Extend vertical margins (e.g. portrait phones) above & below seamlessly.
  const edgeSrcH = Math.max(4, Math.min(28, sh * 0.03))
  if (bounds.minY < 0) {
    // Stretch top edge strip upward across full width
    if (bounds.minX < 0) {
      ctx.drawImage(
        img,
        sx,
        sy,
        edgeSrcW,
        edgeSrcH,
        bounds.minX - 2,
        bounds.minY - 2,
        -bounds.minX + 4,
        -bounds.minY + 4,
      )
    }
    if (bounds.maxX > WORLD_W) {
      ctx.drawImage(
        img,
        sx + sw - edgeSrcW,
        sy,
        edgeSrcW,
        edgeSrcH,
        WORLD_W - 2,
        bounds.minY - 2,
        bounds.maxX - WORLD_W + 4,
        -bounds.minY + 4,
      )
    }
    ctx.drawImage(img, sx, sy, sw, edgeSrcH, 0, bounds.minY - 2, WORLD_W, -bounds.minY + 4)
    if (opts.topWash) {
      const g = ctx.createLinearGradient(0, bounds.minY, 0, 12)
      g.addColorStop(0, opts.topWash)
      g.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = g
      ctx.fillRect(bounds.minX, bounds.minY, bounds.width, 12 - bounds.minY)
    }
  }

  if (bounds.maxY > WORLD_H) {
    if (bounds.minX < 0) {
      ctx.drawImage(
        img,
        sx,
        sy + sh - edgeSrcH,
        edgeSrcW,
        edgeSrcH,
        bounds.minX - 2,
        WORLD_H - 2,
        -bounds.minX + 4,
        bounds.maxY - WORLD_H + 4,
      )
    }
    if (bounds.maxX > WORLD_W) {
      ctx.drawImage(
        img,
        sx + sw - edgeSrcW,
        sy + sh - edgeSrcH,
        edgeSrcW,
        edgeSrcH,
        WORLD_W - 2,
        WORLD_H - 2,
        bounds.maxX - WORLD_W + 4,
        bounds.maxY - WORLD_H + 4,
      )
    }
    ctx.drawImage(
      img,
      sx,
      sy + sh - edgeSrcH,
      sw,
      edgeSrcH,
      0,
      WORLD_H - 2,
      WORLD_W,
      bounds.maxY - WORLD_H + 4,
    )
    if (opts.bottomWash) {
      const g = ctx.createLinearGradient(0, WORLD_H - 12, 0, bounds.maxY)
      g.addColorStop(0, 'rgba(0,0,0,0)')
      g.addColorStop(1, opts.bottomWash)
      ctx.fillStyle = g
      ctx.fillRect(bounds.minX, WORLD_H - 12, bounds.width, bounds.maxY - WORLD_H + 12)
    }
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
