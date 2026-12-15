import { unlockAudio } from './audio'
import { clientToWorld, type ViewportState } from './viewport'

export interface WorldPoint {
  x: number
  y: number
}

export interface PointerCallbacks {
  dragThresholdPx?: number
  onDown?: (pt: WorldPoint, e: PointerEvent) => void
  onMove?: (pt: WorldPoint, moved: boolean, e: PointerEvent) => void
  onUp?: (pt: WorldPoint, moved: boolean, e: PointerEvent) => void
  onCancel?: () => void
  onHoverMove?: (pt: WorldPoint, e: PointerEvent) => void
}

export function attachCanvasPointer(
  canvas: HTMLCanvasElement,
  getViewport: () => ViewportState,
  getRect: () => DOMRect | null,
  callbacks: PointerCallbacks,
): () => void {
  const thresholdSq = (callbacks.dragThresholdPx ?? 8) ** 2

  let activeId: number | null = null
  let startClientX = 0
  let startClientY = 0
  let moved = false

  const toWorld = (clientX: number, clientY: number): WorldPoint | null => {
    const rect = getRect()
    if (!rect) return null
    return clientToWorld(clientX, clientY, rect, getViewport())
  }

  const resetActive = (notifyCancel: boolean) => {
    if (activeId !== null) {
      try {
        if (canvas.hasPointerCapture(activeId)) canvas.releasePointerCapture(activeId)
      } catch {
        // Ignore if already released.
      }
      activeId = null
      moved = false
      if (notifyCancel) callbacks.onCancel?.()
    }
  }

  const onPointerDown = (e: PointerEvent) => {
    unlockAudio()
    if (e.pointerType === 'mouse' && e.button !== 0) return
    if (activeId !== null) return
    e.preventDefault()

    activeId = e.pointerId
    startClientX = e.clientX
    startClientY = e.clientY
    moved = false

    try {
      canvas.setPointerCapture(e.pointerId)
    } catch {
      // Fallback window listeners track without capture.
    }

    const pt = toWorld(e.clientX, e.clientY)
    if (pt) callbacks.onDown?.(pt, e)
  }

  const onPointerMove = (e: PointerEvent) => {
    const pt = toWorld(e.clientX, e.clientY)
    if (!pt) return

    if (activeId === null) {
      callbacks.onHoverMove?.(pt, e)
      return
    }
    if (e.pointerId !== activeId) return
    if (e.pointerType === 'mouse' && e.buttons === 0) {
      resetActive(true)
      return
    }

    if (!moved) {
      const dx = e.clientX - startClientX
      const dy = e.clientY - startClientY
      if (dx * dx + dy * dy >= thresholdSq) moved = true
    }
    callbacks.onMove?.(pt, moved, e)
  }

  const onPointerUp = (e: PointerEvent) => {
    if (activeId === null || e.pointerId !== activeId) return
    const pt = toWorld(e.clientX, e.clientY) ?? { x: 0, y: 0 }
    const wasMoved = moved
    resetActive(false)
    callbacks.onUp?.(pt, wasMoved, e)
  }

  const onPointerCancel = (e: PointerEvent) => {
    if (activeId !== null && e.pointerId === activeId) resetActive(true)
  }

  const onLostCapture = (e: PointerEvent) => {
    if (activeId !== null && e.pointerId === activeId) resetActive(true)
  }

  const onBlur = () => resetActive(true)

  canvas.addEventListener('pointerdown', onPointerDown)
  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', onPointerUp)
  window.addEventListener('pointercancel', onPointerCancel)
  canvas.addEventListener('lostpointercapture', onLostCapture)
  window.addEventListener('blur', onBlur)

  return () => {
    resetActive(false)
    canvas.removeEventListener('pointerdown', onPointerDown)
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerup', onPointerUp)
    window.removeEventListener('pointercancel', onPointerCancel)
    canvas.removeEventListener('lostpointercapture', onLostCapture)
    window.removeEventListener('blur', onBlur)
  }
}
