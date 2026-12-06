import { useRef, useState } from 'react'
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

/**
 * A yard object you can pick up and carry.
 *
 * Uses pointer events with window-level listeners rather than HTML5 drag-and-drop,
 * because HTML5 DnD does not work on touch screens at all — and a tablet is a
 * primary target here.
 */
export function YardItem({ item, x, y, scale, rotate = 0, placed, celebrating = false, onPickup, onDrop }: Props) {
  const start = useRef<{ cx: number; cy: number } | null>(null)
  const [delta, setDelta] = useState({ dx: 0, dy: 0 })
  const [dragging, setDragging] = useState(false)

  function handleDown(e: React.PointerEvent<HTMLDivElement>) {
    if (placed || celebrating || start.current) return
    e.preventDefault()
    start.current = { cx: e.clientX, cy: e.clientY }
    setDragging(true)
    setDelta({ dx: 0, dy: 0 })

    const move = (ev: PointerEvent) => {
      const origin = start.current
      if (!origin) return
      setDelta({ dx: ev.clientX - origin.cx, dy: ev.clientY - origin.cy })
    }

    const finish = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', cancel)
      start.current = null
      setDragging(false)
      setDelta({ dx: 0, dy: 0 })
      onDrop(item, ev.clientX, ev.clientY)
    }

    const cancel = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', cancel)
      start.current = null
      setDragging(false)
      setDelta({ dx: 0, dy: 0 })
    }

    // Listeners go on before the pickup sound: if audio ever throws, the drag
    // still has to work.
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', cancel)
    onPickup()
  }

  if (placed) return null

  return (
    <div
      data-item={item.id}
      data-role={item.role}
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
