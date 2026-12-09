import { useEffect, useRef, useState } from 'react'
import { ItemArt } from '../art/ItemArt'
import type { Item } from '../game/items'
import { ITEM_SIZE } from '../game/layout'

interface Props {
  item: Item
  x: number
  y: number
  /** Stage scale, needed so the drag follows the cursor 1:1 on any screen. */
  scale: number
  /** Small resting tilt so the scattered objects look dropped, not gridded. */
  rotate?: number
  placed: boolean
  /** Let the finished scene have the spotlight without abrupt disappearing. */
  celebrating?: boolean
  onPickup: () => void
  /** Called with viewport coords; App converts them into stage coords. */
  onDrop: (item: Item, clientX: number, clientY: number) => void
}

interface ActiveDrag {
  pointerId: number
  startX: number
  startY: number
  centerX: number
  centerY: number
  moved: boolean
}

const DRAG_THRESHOLD_PX = 8

/**
 * A yard object you can pick up and carry.
 *
 * Pointer capture keeps a drag alive off-element and off-window. Window-level
 * listeners are filtered by pointer id, so a second finger cannot drop the
 * object held by the first. A small movement threshold keeps taps inert.
 */
export function YardItem({ item, x, y, scale, rotate = 0, placed, celebrating = false, onPickup, onDrop }: Props) {
  const active = useRef<ActiveDrag | null>(null)
  const cancelDrag = useRef<(() => void) | null>(null)
  const [delta, setDelta] = useState({ dx: 0, dy: 0 })
  const [dragging, setDragging] = useState(false)
  /** Pointer samples can arrive faster than the display refreshes; paint the
   *  latest one at most once per frame instead of re-rendering per event. */
  const deltaLive = useRef({ dx: 0, dy: 0 })
  const deltaFrame = useRef<number | null>(null)

  useEffect(() => () => cancelDrag.current?.(), [])

  useEffect(() => {
    if (celebrating) cancelDrag.current?.()
  }, [celebrating])

  function handleDown(e: React.PointerEvent<HTMLDivElement>) {
    if (placed || celebrating || active.current || (e.pointerType === 'mouse' && e.button !== 0)) return
    e.preventDefault()

    const target = e.currentTarget
    const rect = target.getBoundingClientRect()
    const pointerId = e.pointerId
    active.current = {
      pointerId,
      startX: e.clientX,
      startY: e.clientY,
      centerX: rect.left + rect.width / 2,
      centerY: rect.top + rect.height / 2,
      moved: false,
    }

    const cleanup = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', cancelPointer)
      window.removeEventListener('blur', cancel)
      target.removeEventListener('lostpointercapture', lostCapture)
      try {
        if (target.hasPointerCapture(pointerId)) target.releasePointerCapture(pointerId)
      } catch {
        // The browser may already have released capture during cancellation.
      }
      active.current = null
      cancelDrag.current = null
      if (deltaFrame.current !== null) {
        window.cancelAnimationFrame(deltaFrame.current)
        deltaFrame.current = null
      }
      deltaLive.current = { dx: 0, dy: 0 }
      setDragging(false)
      setDelta({ dx: 0, dy: 0 })
    }

    const move = (ev: PointerEvent) => {
      const current = active.current
      if (!current || ev.pointerId !== pointerId) return
      if (ev.pointerType === 'mouse' && ev.buttons === 0) {
        cleanup()
        return
      }
      const dx = ev.clientX - current.startX
      const dy = ev.clientY - current.startY
      if (!current.moved && dx * dx + dy * dy < DRAG_THRESHOLD_PX * DRAG_THRESHOLD_PX) return
      if (!current.moved) {
        current.moved = true
        setDragging(true)
      }
      deltaLive.current = { dx, dy }
      if (deltaFrame.current === null) {
        deltaFrame.current = window.requestAnimationFrame(() => {
          deltaFrame.current = null
          setDelta(deltaLive.current)
        })
      }
    }

    const finish = (ev: PointerEvent) => {
      const current = active.current
      if (!current || ev.pointerId !== pointerId) return
      const shouldDrop = current.moved
      // Judge the object's visible centre, not which edge the child grabbed.
      const clientX = current.centerX + ev.clientX - current.startX
      const clientY = current.centerY + ev.clientY - current.startY
      cleanup()
      if (shouldDrop) onDrop(item, clientX, clientY)
    }

    const cancelPointer = (ev: PointerEvent) => {
      if (ev.pointerId === pointerId) cleanup()
    }

    const lostCapture = (ev: PointerEvent) => {
      if (ev.pointerId === pointerId) cleanup()
    }

    const cancel = () => cleanup()

    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', cancelPointer)
    window.addEventListener('blur', cancel)
    target.addEventListener('lostpointercapture', lostCapture)
    cancelDrag.current = cleanup
    try {
      target.setPointerCapture(pointerId)
    } catch {
      // Window listeners are the fallback on older touch browsers.
    }
    onPickup()
  }

  if (placed) return null

  return (
    <div
      data-item={item.id}
      data-role={item.role}
      data-valid={item.valid}
      aria-label={item.label}
      aria-hidden={celebrating || undefined}
      onPointerDown={handleDown}
      className={`yard-item absolute touch-none select-none ${dragging ? 'yard-item--dragging z-50 cursor-grabbing' : 'z-10 cursor-grab'}`}
      style={{
        left: x,
        top: y,
        width: ITEM_SIZE.w,
        height: ITEM_SIZE.h,
        // Pointer deltas are in screen px; divide by scale to move in stage px.
        // Rotate back to level while dragging so the object is easy to aim.
        transform: `translate(${delta.dx / scale}px, ${delta.dy / scale}px) rotate(${dragging ? 0 : rotate}deg) scale(${dragging ? 1.08 : 1})`,
        transformOrigin: 'center 60%',
        opacity: celebrating ? 0 : 1,
        pointerEvents: celebrating ? 'none' : undefined,
        transition: dragging ? 'none' : 'transform 180ms cubic-bezier(.2,.8,.2,1), opacity 550ms ease, filter 160ms ease',
        filter: dragging ? 'drop-shadow(0 18px 16px rgba(0,0,0,.35))' : 'drop-shadow(0 5px 3px rgba(22,52,28,.12))',
      }}
    >
      <ItemArt item={item} />
    </div>
  )
}
