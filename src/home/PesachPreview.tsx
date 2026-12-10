import { useLayoutEffect, useRef, useState } from 'react'
import { CandleCursor } from '../pesach/CandleCursor'
import { FoodArt } from '../pesach/FoodArt'
import { RoomArt } from '../pesach/RoomArt'
import { PREVIEW_LIGHT, ROOM_BY_ID, STAGE } from '../pesach/layout'

/**
 * The living room in the dark, with one piece of bread on the couch caught in
 * the candlelight. The card's title does the explaining.
 */
export function PesachPreview({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.3)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const fit = () => setScale(el.clientWidth / STAGE.w)
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const room = ROOM_BY_ID.living
  const size = Math.round(74 * 0.84)

  return (
    <div
      ref={ref}
      className={`ps-preview relative w-full overflow-hidden ${className}`}
      style={{ aspectRatio: `${STAGE.w} / ${STAGE.h}` }}
    >
      <div
        className="absolute left-0 top-0 origin-top-left"
        style={{
          width: STAGE.w,
          height: STAGE.h,
          transform: `scale(${scale})`,
          ['--lx' as string]: `${PREVIEW_LIGHT.x}px`,
          ['--ly' as string]: `${PREVIEW_LIGHT.y}px`,
        }}
      >
        <RoomArt room={room} />

        {/* a piece of bread left on the couch, in the light */}
        <div
          className="absolute"
          style={{ left: 610 - size / 2, top: 500 - size, width: size, height: size }}
        >
          <FoodArt id="bread" size={size} />
        </div>

        <div
          className="ps-dark"
          aria-hidden
          style={{ transform: `translate3d(${PREVIEW_LIGHT.x}px, ${PREVIEW_LIGHT.y}px, 0)` }}
        />
        <div className="ps-glow absolute" aria-hidden />
        <CandleCursor sweeping={false} />
      </div>
    </div>
  )
}
