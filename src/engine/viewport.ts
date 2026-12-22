import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'

export const WORLD_W = 1280
export const WORLD_H = 720

export interface WorldBounds {
  minX: number
  maxX: number
  minY: number
  maxY: number
  width: number
  height: number
}

export interface ViewportState {
  cssW: number
  cssH: number
  dpr: number
  scale: number
  offsetX: number
  offsetY: number
  worldBounds: WorldBounds
  isPortrait: boolean
  isLowPower: boolean
  reducedMotion: boolean
}

export interface ViewportOptions {
  bottomReservePx?: number
}

export function detectLowPower(): boolean {
  if (typeof window === 'undefined') return false
  const coarse =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
  const cores = typeof navigator !== 'undefined' ? (navigator.hardwareConcurrency ?? 8) : 8
  return coarse && cores <= 4
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function computeViewport(
  cssW: number,
  cssH: number,
  options?: ViewportOptions,
): ViewportState {
  const safeW = Math.max(1, cssW)
  const safeH = Math.max(1, cssH)
  const bottomReserve = Math.max(0, options?.bottomReservePx ?? 0)
  const usableH = Math.max(220, safeH - bottomReserve)

  const isLowPower = detectLowPower()
  const reducedMotion = prefersReducedMotion()
  const rawDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1
  const dpr = Math.min(rawDpr, isLowPower ? 1.5 : 2)

  const scale = Math.min(safeW / WORLD_W, usableH / WORLD_H)
  const offsetX = (safeW - WORLD_W * scale) * 0.5
  const offsetY = (usableH - WORLD_H * scale) * 0.5

  const minX = -offsetX / scale
  const maxX = (safeW - offsetX) / scale
  const minY = -offsetY / scale
  const maxY = (safeH - offsetY) / scale

  return {
    cssW: safeW,
    cssH: safeH,
    dpr,
    scale,
    offsetX,
    offsetY,
    worldBounds: {
      minX,
      maxX,
      minY,
      maxY,
      width: maxX - minX,
      height: maxY - minY,
    },
    isPortrait: safeH > safeW,
    isLowPower,
    reducedMotion,
  }
}

export function setupCanvas(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  vp: ViewportState,
): void {
  const targetW = Math.max(1, Math.round(vp.cssW * vp.dpr))
  const targetH = Math.max(1, Math.round(vp.cssH * vp.dpr))
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW
    canvas.height = targetH
  }
  ctx.setTransform(
    vp.dpr * vp.scale,
    0,
    0,
    vp.dpr * vp.scale,
    vp.dpr * vp.offsetX,
    vp.dpr * vp.offsetY,
  )
}

export function clientToWorld(
  clientX: number,
  clientY: number,
  rect: Pick<DOMRect, 'left' | 'top'>,
  vp: ViewportState,
): { x: number; y: number } {
  return {
    x: (clientX - rect.left - vp.offsetX) / vp.scale,
    y: (clientY - rect.top - vp.offsetY) / vp.scale,
  }
}

export function useViewport(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  options?: ViewportOptions,
) {
  const bottomReservePx = options?.bottomReservePx ?? 0
  const [viewport, setViewport] = useState<ViewportState>(() =>
    typeof window !== 'undefined'
      ? computeViewport(window.innerWidth, window.innerHeight, { bottomReservePx })
      : computeViewport(WORLD_W, WORLD_H, { bottomReservePx }),
  )

  const viewportRef = useRef<ViewportState>(viewport)
  const rectRef = useRef<DOMRect | null>(null)

  const invalidateRect = useCallback(() => {
    rectRef.current = null
  }, [])

  const getCachedRect = useCallback((): DOMRect | null => {
    if (rectRef.current) return rectRef.current
    const el = canvasRef.current
    if (!el) return null
    const rect = el.getBoundingClientRect()
    rectRef.current = rect
    return rect
  }, [canvasRef])

  useEffect(() => {
    const update = () => {
      rectRef.current = null
      const el = canvasRef.current
      const w = el?.clientWidth || window.innerWidth
      const h = el?.clientHeight || window.innerHeight
      const next = computeViewport(w, h, { bottomReservePx })
      const prev = viewportRef.current
      viewportRef.current = next
      if (
        prev.cssW !== next.cssW ||
        prev.cssH !== next.cssH ||
        prev.dpr !== next.dpr ||
        prev.reducedMotion !== next.reducedMotion ||
        prev.isLowPower !== next.isLowPower
      ) {
        setViewport(next)
      }
    }

    update()

    let observer: ResizeObserver | null = null
    if (typeof ResizeObserver === 'function' && canvasRef.current) {
      observer = new ResizeObserver(update)
      observer.observe(canvasRef.current)
    }

    window.addEventListener('resize', update)
    window.addEventListener('orientationchange', update)
    const vv = window.visualViewport
    vv?.addEventListener('resize', update)
    vv?.addEventListener('scroll', invalidateRect)

    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', update)
      window.removeEventListener('orientationchange', update)
      vv?.removeEventListener('resize', update)
      vv?.removeEventListener('scroll', invalidateRect)
    }
  }, [canvasRef, bottomReservePx, invalidateRect])

  return { viewport, viewportRef, getCachedRect, invalidateRect }
}
