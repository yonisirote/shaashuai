/**
 * The zoomed-in spot: the chosen window or doorway blown up full-frame, the
 * big menorah on the ledge, and the candle ritual.
 *
 * Every interaction carries the real thing — nothing is tapped into place
 * and no flame travels alone:
 *  - drag a whole candle out of the box into a holder. Wrong cups shake the
 *    candle off; nothing marks the right ones, that is the puzzle.
 *  - drag the match to the shamash. It flares when picked up.
 *  - then lift the lit shamash candle itself and touch its flame to each
 *    candle, left to right. The next wick holds a faint ember; a wrong wick
 *    only puffs smoke.
 *
 * All drag zones are generous HTML areas floating over the SVG art, the same
 * trick the sukkah game uses for its objects.
 */

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { CANDLE_COLORS, CUP_X, SHAMASH_X, STAGE, TRAY, type Spot } from './layout'
import { Candle, Flame, MenorahArt } from './MenorahArt'
import { StreetView } from './RoomScene'

const WOOD_DARK = '#6b4a2a'
const SILL_Y = 744

interface Props {
  spot: Spot
  subPhase: 'candles' | 'light' | 'burning'
  branchColors: (string | null)[]
  shamashColor: string | null
  litBranch: boolean[]
  shamashLit: boolean
  /** A rejected seating: the ghost candle shakes at this cup. */
  reject: { cup: number; id: number } | null
  /** A wrong wick: smoke puffs here. */
  puff: { cup: number; id: number } | null
  /** The wick that may catch next, or null when it is match time / done. */
  nextWick: number | null
  stageRef: RefObject<HTMLDivElement | null>
  onTrayGrab: () => void
  /** Lifting a candle out of its cup: the parent unseats it immediately. */
  onCupGrab: (cup: number) => void
  /** A carried candle released: the parent hit-tests the cups. */
  onCandleDrop: (color: string, clientX: number, clientY: number) => void
  onMatchPickup: () => void
  onMatchDrop: (clientX: number, clientY: number) => void
  onShamashGrab: () => void
  /** The flame's position while the shamash is carried: a mere touch lights
   *  the next wick — there is no letting go. */
  onShamashTouch: (clientX: number, clientY: number) => void
}

export function CloseupScene(props: Props) {
  const {
    spot, subPhase, branchColors, shamashColor, litBranch, shamashLit,
    reject, puff, nextWick, stageRef,
    onTrayGrab, onCupGrab, onCandleDrop, onMatchPickup, onMatchDrop, onShamashGrab, onShamashTouch,
  } = props

  /** The touch handler reads live lighting state, so the drag listener must
   *  always call the latest one, not the one captured when grabbed. */
  const onShamashTouchRef = useRef(onShamashTouch)
  onShamashTouchRef.current = onShamashTouch

  /** What is in the child's hand. The position deliberately lives in a ref:
   *  a pointer move only rewrites one SVG transform, instead of re-rendering
   *  the whole room (hundreds of nodes) for every touch sample. */
  const [dragCandle, setDragCandle] = useState<{ color: string } | null>(null)
  const [dragMatch, setDragMatch] = useState(false)
  /** The lit shamash, carried flame-and-all to the other candles. */
  const [dragShamash, setDragShamash] = useState(false)
  /** The cup under the carried candle. Kept in a ref and painted straight
   *  into the highlight ellipses: crossing a cup must not re-render the room. */
  const hoverCupLive = useRef<number | null>(null)
  const hoverGlowRefs = useRef<(SVGEllipseElement | null)[]>([])
  const hoverRingRefs = useRef<(SVGEllipseElement | null)[]>([])
  const cancelDrag = useRef<(() => void) | null>(null)

  const dragPos = useRef<{ x: number; y: number } | null>(null)
  const dragKind = useRef<'candle' | 'match' | 'shamash' | null>(null)
  const dragFrame = useRef<number | null>(null)
  const dragCandleG = useRef<SVGGElement | null>(null)
  const dragMatchG = useRef<SVGGElement | null>(null)
  const dragShamashG = useRef<SVGGElement | null>(null)
  const dragTiltG = useRef<SVGGElement | null>(null)

  // Leaving the close-up mid-drag must not leave window listeners behind.
  useEffect(() => () => cancelDrag.current?.(), [])

  /** When the last candle catches while the shamash is still held, it glides
   *  home and keeps burning — it never goes out mid-air. */
  const [returning, setReturning] = useState<{ dx: number; dy: number; animating: boolean } | null>(null)

  // capture where the hand is the moment the night completes
  useEffect(() => {
    if (subPhase === 'burning' && dragShamash) {
      const p = dragPos.current
      if (p) setReturning({ dx: p.x - SHAMASH_X, dy: p.y + 56 - 460, animating: false })
    }
    // dragShamash is read at the flip only; the flame then travels without it.
  }, [subPhase])

  // kick off the glide on the next frame so the transition runs
  useEffect(() => {
    if (!returning || returning.animating) return
    const id = requestAnimationFrame(() => setReturning({ dx: 0, dy: 0, animating: true }))
    return () => cancelAnimationFrame(id)
  }, [returning])

  // once it lands, the seated shamash takes over
  useEffect(() => {
    if (!returning?.animating) return
    const t = window.setTimeout(() => setReturning(null), 450)
    return () => window.clearTimeout(t)
  }, [returning])

  // a night jumped mid-celebration clears any stray glide
  useEffect(() => {
    if (subPhase === 'candles') setReturning(null)
  }, [subPhase])

  /** Stage coords from a viewport point. The rect is measured once per drag,
   *  never inside pointermove, so a move cannot force a layout of the room. */
  function toStage(rect: DOMRect, clientX: number, clientY: number) {
    const s = rect.width / STAGE.w
    if (!s) return null
    return { x: (clientX - rect.left) / s, y: (clientY - rect.top) / s }
  }

  /** Write the carried object's position straight into the SVG. One rAF at
   *  most per frame, and never a React render of the scene behind it. */
  function paintDrag() {
    dragFrame.current = null
    const p = dragPos.current
    const kind = dragKind.current
    if (!p || !kind) return
    const g = kind === 'candle' ? dragCandleG.current : kind === 'match' ? dragMatchG.current : dragShamashG.current
    if (!g) return
    g.setAttribute('transform', `translate(${p.x} ${p.y})`)
    if (kind === 'shamash' && dragTiltG.current) {
      const tilt = Math.max(-22, Math.min(22, (p.x - SHAMASH_X) / 7))
      dragTiltG.current.setAttribute('transform', `rotate(${tilt} 0 -65)`)
    }
  }

  function queuePaint() {
    if (dragFrame.current !== null) return
    dragFrame.current = window.requestAnimationFrame(paintDrag)
  }

  /** Warm the cup nearest the hand. Opacity is written straight onto the two
   *  highlight ellipses per cup, so crossing one never re-renders the room. */
  function paintHover(cup: number | null) {
    const glow = hoverGlowRefs.current
    const ring = hoverRingRefs.current
    for (let i = 0; i < glow.length; i++) {
      glow[i]?.setAttribute('opacity', cup === i ? (i === 8 ? '0.55' : '0.5') : '0.16')
      ring[i]?.setAttribute('opacity', cup === i ? '0.95' : '0.28')
    }
  }

  // A wick catching mid-drag re-renders the scene; refresh the carried
  // object's transform and the landing cue after every commit so they do
  // not snap back.
  useLayoutEffect(() => {
    if (dragKind.current) {
      paintDrag()
      paintHover(hoverCupLive.current)
    }
  })

  /** Window listeners like YardItem: works with mouse, pen and touch. */
  function startDrag(
    e: React.PointerEvent,
    kind: 'candle' | 'match' | 'shamash',
    begin: () => void,
    end: (clientX: number, clientY: number) => void,
    touch?: (clientX: number, clientY: number) => void,
  ) {
    if (dragKind.current) return
    e.preventDefault()
    const rect = stageRef.current?.getBoundingClientRect() ?? null
    const p = rect ? toStage(rect, e.clientX, e.clientY) : null

    dragKind.current = kind
    dragPos.current = p
    if (kind === 'candle' && p) {
      const cup = nearestCup(p)
      hoverCupLive.current = cup
      paintHover(cup)
    }
    begin()
    queuePaint()

    const cleanup = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', cancel)
      if (dragFrame.current !== null) {
        window.cancelAnimationFrame(dragFrame.current)
        dragFrame.current = null
      }
      cancelDrag.current = null
      dragKind.current = null
      dragPos.current = null
      hoverCupLive.current = null
      paintHover(null)
      setDragCandle(null)
      setDragMatch(false)
      setDragShamash(false)
    }
    const move = (ev: PointerEvent) => {
      const q = rect ? toStage(rect, ev.clientX, ev.clientY) : null
      if (q) {
        dragPos.current = q
        queuePaint()
        if (kind === 'candle') {
          const cup = nearestCup(q)
          if (cup !== hoverCupLive.current) {
            hoverCupLive.current = cup
            paintHover(cup)
          }
        }
      }
      if (touch) touch(ev.clientX, ev.clientY)
    }
    const finish = (ev: PointerEvent) => {
      cleanup()
      end(ev.clientX, ev.clientY)
    }
    const cancel = () => cleanup()

    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', cancel)
    cancelDrag.current = cleanup
  }

  function grabTrayCandle(e: React.PointerEvent<HTMLDivElement>, color: string) {
    startDrag(
      e,
      'candle',
      () => {
        setDragCandle({ color })
        onTrayGrab()
      },
      (cx, cy) => onCandleDrop(color, cx, cy),
    )
  }

  function grabSeatedCandle(e: React.PointerEvent<HTMLDivElement>, cup: number) {
    const color = cup === 8 ? shamashColor : branchColors[cup]
    if (!color) return
    startDrag(
      e,
      'candle',
      () => {
        setDragCandle({ color })
        onCupGrab(cup)
      },
      (cx, cy) => onCandleDrop(color, cx, cy),
    )
  }

  function grabShamash(e: React.PointerEvent<HTMLDivElement>) {
    // Lighting happens on touch, not on release: end is a no-op.
    startDrag(
      e,
      'shamash',
      () => {
        setDragShamash(true)
        onShamashGrab()
      },
      () => {},
      (cx, cy) => onShamashTouchRef.current(cx, cy),
    )
  }

  function grabMatch(e: React.PointerEvent<HTMLDivElement>) {
    startDrag(
      e,
      'match',
      () => {
        setDragMatch(true)
        onMatchPickup()
      },
      onMatchDrop,
    )
  }

  const candlePhase = subPhase === 'candles'
  const lightPhase = subPhase === 'light'
  const burning = subPhase === 'burning'
  const litCount = litBranch.filter(Boolean).length + (shamashLit ? 1 : 0)

  /** The cup under the carried candle, for a soft landing cue. Every cup is
   *  treated alike, so the cue never gives the night's answer away. */
  function nearestCup(p: { x: number; y: number }): number | null {
    let best: number | null = null
    let bestD = Number.POSITIVE_INFINITY
    const dShamash = Math.hypot(p.x - SHAMASH_X, p.y - 430)
    if (dShamash < 120) {
      best = 8
      bestD = dShamash
    }
    for (let i = 0; i < 8; i++) {
      const d = Math.hypot(p.x - CUP_X[i], p.y - 520)
      if (d < bestD) {
        best = i
        bestD = d
      }
    }
    return best
  }

  /** The tray widens with the colour set; keep its glow and shadow centred. */
  const trayW = CANDLE_COLORS.length * 31 + 14
  const trayCx = TRAY.x - 6 + trayW / 2

  return (
    <div className="absolute inset-0">
      <svg viewBox={`0 0 ${STAGE.w} ${STAGE.h}`} width={STAGE.w} height={STAGE.h} className="absolute inset-0" aria-hidden="true">
        <defs>
          <linearGradient id="hk-wall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f6e8cb" />
            <stop offset="46%" stopColor="#eddbb8" />
            <stop offset="100%" stopColor="#d3b98c" />
          </linearGradient>
          <linearGradient id="hk-casing" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#d4a76c" />
            <stop offset="48%" stopColor="#b9813f" />
            <stop offset="100%" stopColor="#8d5a2b" />
          </linearGradient>
          <linearGradient id="hk-sill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e8c894" />
            <stop offset="42%" stopColor="#c79a5d" />
            <stop offset="100%" stopColor="#8f6231" />
          </linearGradient>
          <linearGradient id="hk-stone" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#cdd6e4" />
            <stop offset="100%" stopColor="#a3b0c8" />
          </linearGradient>
          <linearGradient id="hk-curtain" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#8f3835" />
            <stop offset="40%" stopColor="#c05c53" />
            <stop offset="72%" stopColor="#a94a45" />
            <stop offset="100%" stopColor="#7d302e" />
          </linearGradient>
          <linearGradient id="hk-doorGlow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e8c88a" />
            <stop offset="34%" stopColor="#d9a95e" />
            <stop offset="72%" stopColor="#b77f3d" />
            <stop offset="100%" stopColor="#7c5128" />
          </linearGradient>
          <radialGradient id="hk-doorHalo" cx="50%" cy="45%" r="60%">
            <stop offset="0%" stopColor="#ffdf9a" stopOpacity="0.38" />
            <stop offset="60%" stopColor="#ffc870" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#ffb85c" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="hk-houseShade" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#17233f" stopOpacity="0.5" />
            <stop offset="45%" stopColor="#17233f" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#17233f" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="hk-houseWall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#d3ba92" />
            <stop offset="55%" stopColor="#c2a67d" />
            <stop offset="100%" stopColor="#a98d66" />
          </linearGradient>
          <linearGradient id="hk-snowBank" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f4f8ff" />
            <stop offset="100%" stopColor="#c8d4e8" />
          </linearGradient>
          <radialGradient id="hk-roomShade" cx="50%" cy="42%" r="72%">
            <stop offset="0%" stopColor="#101a34" stopOpacity="0" />
            <stop offset="64%" stopColor="#101a34" stopOpacity="0.02" />
            <stop offset="100%" stopColor="#101a34" stopOpacity="0.3" />
          </radialGradient>
          <radialGradient id="hk-candleHalo" cx="50%" cy="55%" r="50%">
            <stop offset="0%" stopColor="#ffd47d" stopOpacity="0.62" />
            <stop offset="52%" stopColor="#ffbe5c" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#ffb84d" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="hk-trayWood" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#d3a66b" />
            <stop offset="45%" stopColor="#b9813f" />
            <stop offset="100%" stopColor="#8a5628" />
          </linearGradient>
          <linearGradient id="hk-matchSleeve" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#d96b56" />
            <stop offset="52%" stopColor="#bc4e42" />
            <stop offset="100%" stopColor="#963a34" />
          </linearGradient>
          <linearGradient id="hk-matchTray" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ead9b8" />
            <stop offset="100%" stopColor="#c8aa7c" />
          </linearGradient>
          <linearGradient id="hk-matchWood" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#b98955" />
            <stop offset="45%" stopColor="#e8c692" />
            <stop offset="100%" stopColor="#c79a63" />
          </linearGradient>
          {/* the same street gradients RoomScene defines; the two scenes never
              render at once, so the ids never collide */}
          <linearGradient id="hk-streetSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#263260" />
            <stop offset="48%" stopColor="#5b5188" />
            <stop offset="73%" stopColor="#a86a67" />
            <stop offset="100%" stopColor="#e2a76c" />
          </linearGradient>
          <linearGradient id="hk-streetSkyN" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#080e26" />
            <stop offset="58%" stopColor="#18213f" />
            <stop offset="100%" stopColor="#2d3556" />
          </linearGradient>
          <radialGradient id="hk-lampGlow">
            <stop offset="0%" stopColor="#ffd97a" stopOpacity="0.78" />
            <stop offset="100%" stopColor="#ffd97a" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="hk-warmSpill">
            <stop offset="0%" stopColor="#ffca6b" stopOpacity="0.92" />
            <stop offset="55%" stopColor="#ffca6b" stopOpacity="0.44" />
            <stop offset="100%" stopColor="#ffca6b" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* the room wall behind */}
        <rect width={STAGE.w} height={STAGE.h} fill="url(#hk-wall)" />
        <ellipse cx={600} cy={360} rx={520} ry={330} fill="url(#hk-warmSpill)" opacity=".1" />

        {/* the opening we chose, full frame */}
        {spot === 'door' ? (
          <g>
            {/* we are out on the walkway: the street behind the menorah, the
                house front and its warm doorway to the right */}
            <StreetView x={0} y={0} w={952} h={700} night={false} door warmSpill={false} people="none" seed={3} />

            {/* a sagging string of little warm bulbs, filling the empty sky
                and echoing the flames below */}
            <path d="M155,160 Q560,230 952,118" stroke="#222a40" strokeWidth={2.2} fill="none" opacity=".85" />
            <g>
              {[
                { x: 195, y: 174 },
                { x: 300, y: 186 },
                { x: 413, y: 193 },
                { x: 525, y: 193 },
                { x: 636, y: 185 },
                { x: 747, y: 171 },
                { x: 850, y: 151 },
                { x: 928, y: 131 },
              ].map((b, i) => (
                <g key={i}>
                  <circle cx={b.x} cy={b.y} r={9} fill="url(#hk-warmSpill)" opacity=".5" />
                  <circle cx={b.x} cy={b.y} r={1.9} fill="#ffe2a0" />
                </g>
              ))}
            </g>

            {/* a nearer tenement cropped at the left edge gives the street depth */}
            <g>
              <rect x={-24} y={72} width={176} height={398} fill="#222a46" />
              <rect x={-24} y={72} width={176} height={12} fill="#303a5b" />
              <polygon points="-24,84 34,34 152,34 152,84" fill="#2a3352" />
              <path d="M-24,72 L34,36 L152,36 L152,72 Z" fill="url(#hk-snowBank)" opacity=".5" />
              <rect x={-24} y={72} width={176} height={6} fill="#39415f" opacity=".8" />
              {/* two warm windows, two dark: it is a home, not a landmark */}
              <g>
                <rect x={16} y={122} width={44} height={62} rx={2} fill="#151c30" />
                <rect x={20} y={126} width={36} height={54} fill="#f0bd6e" />
                <rect x={20} y={126} width={36} height={20} fill="#ffdca0" opacity=".5" />
                <g stroke="#2a3352" strokeWidth={3}>
                  <line x1={38} y1={126} x2={38} y2={180} />
                  <line x1={20} y1={153} x2={56} y2={153} />
                </g>
                <rect x={12} y={184} width={52} height={5} rx={2} fill="#c9d4e8" opacity=".7" />
                <rect x={96} y={122} width={44} height={62} rx={2} fill="#151c30" />
                <rect x={100} y={126} width={36} height={54} fill="#e9b164" />
                <rect x={100} y={126} width={36} height={20} fill="#ffdca0" opacity=".45" />
                <g stroke="#2a3352" strokeWidth={3}>
                  <line x1={118} y1={126} x2={118} y2={180} />
                  <line x1={100} y1={153} x2={136} y2={153} />
                </g>
                <rect x={92} y={184} width={52} height={5} rx={2} fill="#c9d4e8" opacity=".7" />
                <rect x={16} y={214} width={44} height={62} rx={2} fill="#131a2c" />
                <rect x={20} y={218} width={36} height={54} fill="#38445f" />
                <g stroke="#2a3352" strokeWidth={3} opacity=".8">
                  <line x1={38} y1={218} x2={38} y2={272} />
                  <line x1={20} y1={245} x2={56} y2={245} />
                </g>
                <rect x={12} y={276} width={52} height={5} rx={2} fill="#c9d4e8" opacity=".55" />
                <rect x={96} y={214} width={44} height={62} rx={2} fill="#151c30" />
                <rect x={100} y={218} width={36} height={54} fill="#f0bd6e" opacity=".9" />
                <rect x={100} y={218} width={36} height={18} fill="#ffdca0" opacity=".4" />
                <g stroke="#2a3352" strokeWidth={3}>
                  <line x1={118} y1={218} x2={118} y2={272} />
                  <line x1={100} y1={245} x2={136} y2={245} />
                </g>
                <rect x={92} y={276} width={52} height={5} rx={2} fill="#c9d4e8" opacity=".55" />
              </g>
              <rect x={-24} y={452} width={176} height={20} fill="#151c33" />
              <path d="M-24,472 Q40,454 152,472 L152,492 L-24,492 Z" fill="url(#hk-snowBank)" opacity=".6" />
              <rect x={-24} y={72} width={176} height={420} fill="url(#hk-houseShade)" />
            </g>

            {/* the house front, right of the menorah */}
            <rect x={952} y={0} width={248} height={760} fill="url(#hk-houseWall)" />
            <g stroke="#8f7957" strokeWidth={1.6} opacity=".22">
              <line x1={952} y1={54} x2={1200} y2={54} />
              <line x1={952} y1={116} x2={1200} y2={116} />
              <line x1={952} y1={330} x2={1200} y2={330} />
              <line x1={952} y1={408} x2={1200} y2={408} />
              <line x1={952} y1={560} x2={1200} y2={560} />
              <line x1={1092} y1={0} x2={1092} y2={150} />
              <line x1={1020} y1={150} x2={1020} y2={330} />
            </g>
            {/* the eave over the house, a dark band of shelter */}
            <rect x={940} y={0} width={260} height={16} fill="#5a3d22" />
            <path d="M940,0 L1200,0 L1200,7 Q1130,15 1060,7 Q995,1 940,9 Z" fill="#eef4ff" opacity=".85" />
            <rect x={940} y={16} width={260} height={6} fill="#3a2716" opacity=".45" />
            {/* a warm upper window over the door, so the facade is inhabited */}
            <g>
              <rect x={1008} y={36} width={122} height={86} rx={3} fill="rgba(0,0,0,.22)" />
              <rect x={1011} y={33} width={116} height={82} rx={2} fill="url(#hk-casing)" stroke={WOOD_DARK} strokeWidth={2.4} />
              <rect x={1017} y={39} width={104} height={70} fill="#3a2a1a" />
              <rect x={1020} y={42} width={98} height={64} fill="#f2c781" />
              <rect x={1020} y={42} width={98} height={22} fill="#ffe3ab" opacity=".6" />
              <g stroke="#6b4a2a" strokeWidth={3.2}>
                <line x1={1069} y1={42} x2={1069} y2={106} />
                <line x1={1020} y1={74} x2={1118} y2={74} />
              </g>
              <rect x={1023} y={45} width={16} height={61} fill="#fff" opacity=".1" />
              <rect x={1005} y={115} width={128} height={8} rx={2} fill="url(#hk-sill)" stroke={WOOD_DARK} strokeWidth={1.8} />
              <path d="M1005,115 Q1040,109 1072,114 Q1104,119 1133,115 L1133,120 L1005,120 Z" fill="#f4f8ff" opacity=".65" />
              <ellipse cx={1069} cy={128} rx={72} ry={16} fill="url(#hk-warmSpill)" opacity=".16" />
            </g>

            {/* the warm doorway: a reveal, a lit room and an open leaf */}
            <rect x={992} y={176} width={196} height={524} fill="#4a3120" />
            <rect x={1000} y={182} width={164} height={518} fill="url(#hk-doorGlow)" />
            <rect x={1000} y={182} width={164} height={70} fill="#3a2514" opacity=".34" />
            <ellipse cx={1052} cy={440} rx={104} ry={250} fill="url(#hk-doorHalo)" />
            {/* the room inside: a pendant and a low console, softly out of focus */}
            <g opacity=".72">
              <line x1={1052} y1={182} x2={1052} y2={300} stroke="#6b4a2a" strokeWidth={2.2} />
              <path d="M1032,300 L1072,300 L1080,322 L1024,322 Z" fill="#b9813f" stroke="#6b4a2a" strokeWidth={2} />
              <ellipse cx={1052} cy={330} rx={34} ry={26} fill="url(#hk-lampGlow)" opacity=".8" />
              <circle cx={1052} cy={326} r={4} fill="#fff2c4" />
              <rect x={1012} y={642} width={100} height={7} rx={2} fill="#7a4a26" />
              <rect x={1018} y={649} width={7} height={40} fill="#6b3f20" />
              <rect x={1099} y={649} width={7} height={40} fill="#6b3f20" />
            </g>
            <rect x={1000} y={640} width={164} height={60} fill="#7d4a24" opacity=".28" />
            {/* the door leaf, swung inward on the right hinge */}
            <polygon points="1098,196 1148,208 1148,690 1098,676" fill="url(#hk-casing)" stroke={WOOD_DARK} strokeWidth={2.4} />
            <polygon points="1104,216 1142,225 1142,320 1104,314" fill="#8d5a2b" stroke="#5a3a1d" strokeWidth={1.6} />
            <polygon points="1104,338 1142,345 1142,462 1104,458" fill="#8d5a2b" stroke="#5a3a1d" strokeWidth={1.6} />
            <polygon points="1104,480 1142,484 1142,612 1104,610" fill="#8d5a2b" stroke="#5a3a1d" strokeWidth={1.6} />
            <rect x={1102} y={196} width={3} height={494} fill="#e6c28b" opacity=".35" />
            <circle cx={1111} cy={430} r={5.5} fill="#efe0b4" stroke="#5a3a1d" strokeWidth={1.6} />
            <rect x={1098} y={196} width={50} height={494} fill="url(#hk-houseShade)" opacity=".4" />
            {/* lintel and posts, with a bevel on the near edge */}
            <rect x={966} y={148} width={216} height={32} rx={4} fill="url(#hk-casing)" stroke={WOOD_DARK} strokeWidth={2.5} />
            <rect x={970} y={152} width={208} height={5} rx={2.5} fill="#e6c28b" opacity=".55" />
            <rect x={966} y={176} width={34} height={518} fill="url(#hk-casing)" stroke={WOOD_DARK} strokeWidth={2.5} />
            <rect x={970} y={182} width={5} height={510} fill="#e6c28b" opacity=".35" />
            <rect x={1148} y={176} width={40} height={518} fill="url(#hk-casing)" stroke={WOOD_DARK} strokeWidth={2.5} />
            <rect x={1152} y={182} width={6} height={510} fill="#e6c28b" opacity=".3" />
            {/* the mezuzah, high on the far post — the right of those walking in */}
            <g data-mezuzah transform="rotate(-12 1172 240)">
              <rect x={1160} y={210} width={24} height={60} rx={5} fill="rgba(0,0,0,.22)" />
              <rect x={1163} y={213} width={18} height={54} rx={4.5} fill="#3d2c1c" stroke="#241708" strokeWidth={2.2} />
              <rect x={1168} y={221} width={8} height={38} rx={3.5} fill="#6b4e30" />
              <rect x={1169.5} y={223} width={2} height={33} rx={1} fill="#d9b06a" opacity=".6" />
            </g>
            {/* a cool rim on the near edge, separating house from street */}
            <rect x={952} y={0} width={4} height={760} fill="#a9c6ee" opacity=".3" />
            <rect x={952} y={0} width={248} height={760} fill="url(#hk-houseShade)" pointerEvents="none" />
            {/* snow heaped along the foot of the wall */}
            <path d="M952,700 L952,688 Q980,678 1010,690 L1040,700 Z" fill="#f4f8ff" opacity=".6" />
            <path d="M1180,700 L1180,686 Q1194,680 1200,688 L1200,700 Z" fill="#f4f8ff" opacity=".6" />

            {/* the near walkway the camera stands on */}
            <rect x={0} y={700} width={1200} height={60} fill="url(#hk-stone)" />
            <rect x={0} y={700} width={1200} height={5} fill="#e3ebf6" opacity=".8" />
            <g stroke="#8996b0" strokeWidth={2.5} opacity=".8">
              <line x1={150} y1={700} x2={30} y2={760} />
              <line x1={420} y1={700} x2={385} y2={760} />
              <line x1={690} y1={700} x2={725} y2={760} />
              <line x1={960} y1={700} x2={1090} y2={760} />
            </g>
            <path d="M0,760 L0,744 Q90,750 150,760 Z" fill="#f4f7ff" opacity=".5" />
            <path d="M1200,760 L1200,746 Q1120,752 1060,760 Z" fill="#f4f7ff" opacity=".45" />
            {/* the threshold where the door meets the walkway, light spilling out */}
            <rect x={960} y={736} width={248} height={16} rx={3} fill="url(#hk-sill)" stroke={WOOD_DARK} strokeWidth={2} />
            <rect x={964} y={738} width={240} height={3} rx={1.5} fill="#f0d7a4" opacity=".6" />
            <ellipse cx={1050} cy={732} rx={138} ry={22} fill="url(#hk-warmSpill)" opacity=".3" className="hk-halo" />

            {/* the warm pool the menorah stands in — the brightest thing
                near the child, so the eye lands low and centre */}
            <ellipse cx={600} cy={560} rx={390} ry={270} fill="url(#hk-warmSpill)" opacity=".18" />
            <ellipse cx={600} cy={690} rx={210} ry={58} fill="url(#hk-warmSpill)" opacity=".2" />
          </g>
        ) : (
          <g>
            {/* storybook drapes on the wall either side of the casing */}
            <g>
              <g transform="translate(-34 0)">
                <rect x={38} y={16} width={86} height={708} rx={8} fill="rgba(0,0,0,.12)" />
                <path d="M52,16 Q92,24 88,420 Q86,560 98,724 L42,724 Q52,560 50,420 Q48,24 52,16 Z" fill="url(#hk-curtain)" />
                <path d="M62,20 Q66,300 64,440 Q62,580 70,720" stroke="#7d302e" strokeWidth={3} fill="none" opacity=".45" />
                <path d="M80,20 Q84,300 82,440 Q80,580 86,720" stroke="#f0a08d" strokeWidth={2.5} fill="none" opacity=".18" />
                <rect x={44} y={430} width={52} height={9} rx={4.5} fill="#e0b26a" stroke="#8f5a2d" strokeWidth={1.5} />
              </g>
              <g transform="translate(1234 0) scale(-1 1)">
                <rect x={38} y={16} width={86} height={708} rx={8} fill="rgba(0,0,0,.12)" />
                <path d="M52,16 Q92,24 88,420 Q86,560 98,724 L42,724 Q52,560 50,420 Q48,24 52,16 Z" fill="url(#hk-curtain)" />
                <path d="M62,20 Q66,300 64,440 Q62,580 70,720" stroke="#7d302e" strokeWidth={3} fill="none" opacity=".45" />
                <path d="M80,20 Q84,300 82,440 Q80,580 86,720" stroke="#f0a08d" strokeWidth={2.5} fill="none" opacity=".18" />
                <rect x={44} y={430} width={52} height={9} rx={4.5} fill="#e0b26a" stroke="#8f5a2d" strokeWidth={1.5} />
              </g>
            </g>
            <rect x={122} y={4} width={956} height={SILL_Y - 4} rx={6} fill="rgba(0,0,0,.18)" />
            <rect x={128} y={12} width={944} height={SILL_Y - 12} rx={6} fill="url(#hk-casing)" stroke={WOOD_DARK} strokeWidth={3} />
            <rect x={134} y={17} width={932} height={5} rx={2.5} fill="#e6c28b" opacity=".6" />
            <rect x={134} y={SILL_Y - 18} width={932} height={5} rx={2.5} fill="#7d4f26" opacity=".5" />
            <StreetView x={144} y={28} w={912} h={SILL_Y - 34} night={false} door={false} warmSpill={false} people="none" seed={3} />
            <rect x={144} y={28} width={912} height={SILL_Y - 34} fill="none" stroke="rgba(22,16,26,.42)" strokeWidth={10} />
            <rect x={147} y={31} width={906} height={SILL_Y - 40} fill="none" stroke="#ffe8bb" strokeWidth={2} opacity=".14" />
            <g stroke={WOOD_DARK} strokeWidth={6}>
              <line x1={448} y1={28} x2={448} y2={SILL_Y - 6} />
              <line x1={752} y1={28} x2={752} y2={SILL_Y - 6} />
              <line x1={144} y1={264} x2={1056} y2={264} />
              <line x1={144} y1={500} x2={1056} y2={500} />
            </g>
            <g stroke="#d9a967" strokeWidth={2} opacity=".9">
              <line x1={445} y1={30} x2={445} y2={SILL_Y - 8} />
              <line x1={749} y1={30} x2={749} y2={SILL_Y - 8} />
              <line x1={146} y1={261} x2={1054} y2={261} />
              <line x1={146} y1={497} x2={1054} y2={497} />
            </g>
            <polygon points="170,712 220,712 260,60 210,60" fill="#fff" opacity=".12" />
            <polygon points="1000,712 1036,712 964,30 936,30" fill="#fff" opacity=".06" />
            <path d="M150,724 Q170,714 196,724 L150,724 Z" fill="#f4f7ff" opacity=".35" />
            <path d="M1044,724 Q1018,714 996,724 L1044,724 Z" fill="#f4f7ff" opacity=".3" />
          </g>
        )}

        {/* the windowsill ledge — window spots only. At the door there is no
            sill: the street runs past the frame and the menorah stands out
            on its stool. */}
        {spot !== 'door' && (
          <g>
            <rect x={0} y={SILL_Y} width={STAGE.w} height={4} fill="#e8c894" opacity=".8" />
            <rect x={0} y={SILL_Y + 4} width={STAGE.w} height={11} rx={3} fill="url(#hk-sill)" />
            <rect x={0} y={SILL_Y + 15} width={STAGE.w} height={11} fill="#8f6a3d" />
            <rect x={0} y={SILL_Y + 24} width={STAGE.w} height={4} fill="rgba(0,0,0,.22)" />
            <g stroke="#7d4f26" strokeWidth={1.5} opacity=".45">
              <line x1={0} y1={SILL_Y + 9} x2={STAGE.w} y2={SILL_Y + 9} />
              <line x1={0} y1={SILL_Y + 20} x2={STAGE.w} y2={SILL_Y + 20} />
            </g>
            <ellipse cx={SHAMASH_X} cy={SILL_Y + 13} rx={150} ry={9} fill="rgba(0,0,0,.2)" />
          </g>
        )}

        {/* the stool up close, standing on the near walkway in the foreground:
            the menorah stands on it, outdoors */}
        {spot === 'door' && (
          <g data-stool>
            <ellipse cx={600} cy={754} rx={200} ry={9} fill="rgba(0,0,0,.24)" />
            <rect x={470} y={712} width={32} height={30} rx={3} fill="#7d4f26" stroke={WOOD_DARK} strokeWidth={2} />
            <rect x={474} y={715} width={5} height={24} fill="#c89a62" opacity=".55" />
            <rect x={698} y={712} width={32} height={30} rx={3} fill="#7d4f26" stroke={WOOD_DARK} strokeWidth={2} />
            <rect x={702} y={715} width={5} height={24} fill="#c89a62" opacity=".55" />
            <rect x={430} y={739} width={340} height={4} fill="#efd5a1" opacity=".75" />
            <rect x={430} y={743} width={340} height={8} rx={3} fill="url(#hk-sill)" stroke={WOOD_DARK} strokeWidth={2.5} />
            <rect x={430} y={751} width={340} height={8} fill="#8f6a3d" />
            <g stroke="#7d4f26" strokeWidth={1.5} opacity=".4">
              <line x1={470} y1={746} x2={730} y2={746} />
              <line x1={486} y1={750} x2={714} y2={750} />
            </g>
            <ellipse cx={600} cy={747} rx={80} ry={4} fill="rgba(0,0,0,.18)" />
          </g>
        )}

        {/* soft warm room light so the menorah reads against the dusk — at
            the window. Out by the door, the street's own light does the job
            and the warm tint only muddied the gold on gold */}
        {spot !== 'door' && (
          <ellipse cx={600} cy={560} rx={480} ry={260} fill="url(#hk-warmSpill)" opacity=".16" />
        )}

        {/* the candle box sits on the ledge: an endless supply of each colour */}
        <g>
          {candlePhase && <ellipse cx={trayCx} cy={700} rx={trayW / 2 + 24} ry={54} fill="url(#hk-warmSpill)" opacity=".14" className="hk-tray-glow" />}
          <ellipse cx={trayCx} cy={744} rx={trayW / 2} ry={8} fill="rgba(0,0,0,.2)" />
          <rect x={TRAY.x - 6} y={700} width={trayW} height={38} rx={8} fill="url(#hk-trayWood)" stroke={WOOD_DARK} strokeWidth={2.5} />
          <rect x={TRAY.x - 2} y={703} width={trayW - 8} height={4} rx={2} fill="#f0d7a4" opacity=".6" />
          <rect x={TRAY.x - 6} y={700} width={trayW} height={38} rx={8} fill="none" stroke="#5a3a1d" strokeWidth={1} opacity=".35" />
          <g stroke="#7d4f26" strokeWidth={2} opacity=".5">
            <line x1={TRAY.x - 2} y1={730} x2={TRAY.x - 6 + trayW - 2} y2={730} />
            {CANDLE_COLORS.map((c, i) => (
              <line key={c.id} x1={TRAY.x + 1 + i * 31} y1={704} x2={TRAY.x + 1 + i * 31} y2={734} />
            ))}
          </g>
          {CANDLE_COLORS.map((c, i) => {
            const x = TRAY.x + 6 + i * 31
            return (
              <g key={c.id}>
                <rect x={x - 1} y={661} width={22} height={46} rx={8} fill="rgba(0,0,0,.16)" />
                <rect x={x} y={662} width={20} height={44} rx={7} fill={c.hex} stroke="rgba(0,0,0,.2)" strokeWidth={1.4} />
                <rect x={x + 3.5} y={668} width={5} height={32} rx={2.5} fill="rgba(255,255,255,.46)" />
                <rect x={x + 11} y={668} width={2} height={30} rx={1} fill="rgba(0,0,0,.1)" />
                <ellipse cx={x + 10} cy={663} rx={9.5} ry={2.4} fill={c.hex} stroke="rgba(0,0,0,.16)" strokeWidth={1} />
                <ellipse cx={x + 8} cy={662.5} rx={5.5} ry={1.2} fill="#fff" opacity=".28" />
                <line x1={x + 10} y1={662} x2={x + 10} y2={654} stroke="#3a2a1d" strokeWidth={2.4} strokeLinecap="round" />
              </g>
            )
          })}
        </g>

        {/* the matchbox, once every candle is set */}
        {lightPhase && !shamashLit && (
          <g>
            <ellipse cx={170} cy={710} rx={120} ry={9} fill="rgba(0,0,0,.2)" />
            <circle cx={166} cy={654} r={68} fill="url(#hk-lampGlow)" className="hk-glow-pulse" />

            {/* Light cardboard drawer, pulled well clear of the sleeve. The
                deep open top exposes a neat stack of red-headed matches. */}
            <path d="M48 654 L82 633 H192 L158 654 Z" fill="#e4d1ac" stroke="#6e5540" strokeWidth={1.6} strokeLinejoin="round" />
            <path d="M58 650 L86 638 H176 L153 650 Z" fill="#4b3a2f" />
            <g stroke="#edc98f" strokeWidth={3.8} strokeLinecap="round">
              <path d="M72 645 L139 638" />
              <path d="M66 649 L145 640" />
              <path d="M81 651 L151 643" />
              <path d="M91 646 L157 640" />
            </g>
            <g fill="#a83935" stroke="#712a29" strokeWidth={0.8}>
              <ellipse cx={71} cy={645} rx={4.2} ry={3.4} />
              <ellipse cx={65} cy={649} rx={4.2} ry={3.4} />
              <ellipse cx={80} cy={651} rx={4.2} ry={3.4} />
              <ellipse cx={90} cy={646} rx={4.2} ry={3.4} />
            </g>
            <path d="M48 654 H158 V697 H48 Z" fill="url(#hk-matchTray)" stroke="#6e5540" strokeWidth={1.6} />
            <path d="M158 654 L192 633 V676 L158 697 Z" fill="#bda279" stroke="#6e5540" strokeWidth={1.6} strokeLinejoin="round" />
            <path d="M49 655 H157 V662 H49 Z" fill="#f0e2c4" opacity=".8" />
            <path d="M55 690 H151" stroke="#a88c64" strokeWidth={1} strokeLinecap="round" opacity=".55" />

            {/* Printed paper sleeve: shallow perspective, a crisp label and
                a narrow striker, with no heavy wood-like outlines. */}
            <path d="M148 632 L174 616 H292 L266 632 Z" fill="#df7962" stroke="#713c34" strokeWidth={1.6} strokeLinejoin="round" />
            <path d="M266 632 L292 616 V675 L266 697 Z" fill="#873a33" stroke="#713c34" strokeWidth={1.6} strokeLinejoin="round" />
            <rect x={148} y={632} width={118} height={65} rx={1.5} fill="url(#hk-matchSleeve)" stroke="#713c34" strokeWidth={1.6} />
            <path d="M148 639 L155 637 V690 L148 695 Z" fill="#4d312a" />
            <path d="M157 636 H261" stroke="#f4a086" strokeWidth={1.4} strokeLinecap="round" opacity=".65" />

            <rect x={160} y={641} width={94} height={37} rx={2} fill="#f8edda" stroke="#d6b78c" strokeWidth={1.2} />
            <rect x={164} y={645} width={86} height={29} rx={1} fill="none" stroke="#d9bd96" strokeWidth={0.8} />
            <path d="M207 646 C210 652 216 655 214 662 C213 668 208 671 203 668 C198 665 198 659 201 655 C203 652 205 650 207 646 Z" fill="#bd4b3f" />
            <path d="M207 655 C210 659 210 663 207 665 C204 664 203 661 207 655 Z" fill="#e8a64f" />

            <rect x={151} y={684} width={112} height={10} rx={1} fill="#3c342e" />
            <g fill="#a39480" opacity=".6">
              {Array.from({ length: 14 }, (_, k) => (
                <circle key={k} cx={156 + k * 8} cy={689} r={0.75} />
              ))}
            </g>
            <path d="M153 684 H261" stroke="#d7c3a3" strokeWidth={0.9} opacity=".35" />

            {/* One spare match lies flat on the ledge, never floating beside
                or sticking out of the box. */}
            {!dragMatch && (
              <g>
                <ellipse cx={128} cy={730} rx={66} ry={4.5} transform="rotate(-7 128 730)" fill="rgba(0,0,0,.16)" />
                <Match from={{ x: 72, y: 728 }} to={{ x: 184, y: 716 }} />
              </g>
            )}
          </g>
        )}

        {/* the candles' warm light gathers on the ledge as more wicks catch */}
        {litCount > 0 && (
          <g>
            <ellipse cx={600} cy={520} rx={380} ry={230} fill="url(#hk-candleHalo)" opacity={0.12 + litCount * 0.05} className="hk-halo" />
            <ellipse cx={600} cy={SILL_Y + 4} rx={250} ry={16} fill="url(#hk-warmSpill)" opacity={0.18 + litCount * 0.04} />
          </g>
        )}
        <ellipse cx={SHAMASH_X} cy={SILL_Y + 2} rx={72} ry={7} fill="rgba(0,0,0,.22)" />

        {/* the menorah. While the shamash itself is being carried, its cup
            shows empty — the child is holding the lit candle. While it
            glides home after the last catch, the traveller renders in its
            place, flame still burning. */}
        <MenorahArt
          cx={SHAMASH_X}
          baseY={SILL_Y}
          s={1}
          branch={branchColors}
          shamash={dragShamash && !burning ? null : returning ? null : shamashColor}
          litBranch={litBranch}
          shamashLit={shamashLit}
          burning={burning}
        />

        {/* a newly seated candle sends out one soft ring of heat */}
        {branchColors.map((color, i) =>
          color ? (
            <g key={`seat-${i}-${color}`} className="hk-seat" pointerEvents="none">
              <ellipse cx={CUP_X[i]} cy={574} rx={24} ry={8} fill="none" stroke="#ffd79a" strokeWidth={2.5} opacity={0} />
            </g>
          ) : null,
        )}
        {shamashColor && (
          <g key={`seat-shamash-${shamashColor}`} className="hk-seat" pointerEvents="none">
            <ellipse cx={SHAMASH_X} cy={461} rx={27} ry={9} fill="none" stroke="#ffd79a" strokeWidth={2.5} opacity={0} />
          </g>
        )}

        {/* while a candle is in hand, the cups glow faintly as landing places,
            and the nearest one warms — the same for every cup, so the puzzle
            stays a puzzle */}
        {candlePhase && dragCandle && (
          <g pointerEvents="none">
            {CUP_X.map((x, i) => (
              <g key={`hover-${i}`}>
                <ellipse ref={(el) => { hoverGlowRefs.current[i] = el }} cx={x} cy={574} rx={26} ry={9} fill="url(#hk-warmSpill)" opacity={0.16} style={{ transition: 'opacity .12s ease' }} />
                <ellipse ref={(el) => { hoverRingRefs.current[i] = el }} cx={x} cy={574} rx={19} ry={6.5} fill="none" stroke="#ffe0a8" strokeWidth={2.4} opacity={0.28} style={{ transition: 'opacity .12s ease' }} />
              </g>
            ))}
            <ellipse ref={(el) => { hoverGlowRefs.current[8] = el }} cx={SHAMASH_X} cy={461} rx={30} ry={10} fill="url(#hk-warmSpill)" opacity={0.16} style={{ transition: 'opacity .12s ease' }} />
            <ellipse ref={(el) => { hoverRingRefs.current[8] = el }} cx={SHAMASH_X} cy={461} rx={22} ry={7} fill="none" stroke="#ffe0a8" strokeWidth={2.4} opacity={0.28} style={{ transition: 'opacity .12s ease' }} />
          </g>
        )}

        {/* the match is carried toward a known goal: the shamash wick breathes */}
        {dragMatch && (
          <g className="hk-target" pointerEvents="none">
            <circle cx={SHAMASH_X} cy={344} r={30} fill="url(#hk-lampGlow)" opacity=".55" />
            <circle cx={SHAMASH_X} cy={344} r={17} fill="none" stroke="#ffe3a0" strokeWidth={2} opacity=".65" />
          </g>
        )}

        {/* the ember on the wick that may catch next — it stays lit while the
            shamash is carried, because it is the target */}
        {nextWick !== null && lightPhase && shamashLit && (
          <g className="hk-ember">
            <circle cx={CUP_X[nextWick]} cy={462} r={20} fill="url(#hk-lampGlow)" opacity=".8" />
            <circle cx={CUP_X[nextWick]} cy={462} r={12} fill="url(#hk-lampGlow)" />
            <circle cx={CUP_X[nextWick]} cy={462} r={4.5} fill="#ff9d2e" />
            <circle cx={CUP_X[nextWick]} cy={461} r={2} fill="#ffe8a8" />
          </g>
        )}

        {/* a ghost candle shakes off a cup that is not for tonight */}
        {reject && !burning && (
          <g key={`rej-${reject.id}`} className="hk-reject">
            {reject.cup === 8 ? (
              <rect x={SHAMASH_X - 9} y={348} width={18} height={112} rx={7} fill="rgba(255,255,255,.58)" stroke="rgba(0,0,0,.18)" strokeWidth={1.4} />
            ) : (
              <rect x={CUP_X[reject.cup] - 9} y={485} width={18} height={88} rx={7} fill="rgba(255,255,255,.58)" stroke="rgba(0,0,0,.18)" strokeWidth={1.4} />
            )}
          </g>
        )}

        {/* smoke where the shamash touched the wrong wick */}
        {puff && (
          <g key={`puff-${puff.id}`} className="hk-puff">
            <circle cx={CUP_X[puff.cup]} cy={468} r={10} fill="#c3c9d4" opacity=".55" />
            <circle cx={CUP_X[puff.cup]} cy={470} r={7} fill="#c3c9d4" opacity=".85" />
            <circle cx={CUP_X[puff.cup] - 8} cy={478} r={5} fill="#c3c9d4" opacity=".7" />
            <circle cx={CUP_X[puff.cup] + 8} cy={476} r={4} fill="#c3c9d4" opacity=".7" />
            <circle cx={CUP_X[puff.cup] + 2} cy={460} r={3.5} fill="#dde2ea" opacity=".6" />
          </g>
        )}

        {/* a whole candle, carried from the box or lifted off the menorah */}
        {dragCandle && (
          <g ref={dragCandleG} transform="translate(-9999 -9999)">
            <g className="hk-drag-lift" style={{ filter: 'drop-shadow(0 16px 12px rgba(0,0,0,.35))' }}>
              <ellipse cx={0} cy={48} rx={26} ry={7} fill="url(#hk-warmSpill)" opacity=".35" />
              <Candle x={0} baseY={44} h={88} color={dragCandle.color} burning={false} />
            </g>
          </g>
        )}

        {/* the match, carried to the shamash */}
        {dragMatch && (
          <g ref={dragMatchG} transform="translate(-9999 -9999)">
            <Match from={{ x: -60, y: 44 }} to={{ x: -5, y: 2 }} lit />
          </g>
        )}

        {/* the lit shamash itself, carried to each wick. It tips at an angle
            while lighting: the pivot is the flame, so the fire stays on the
            wick and the candle leans back toward the menorah. Once the last
            candle catches it is no longer in the child's hand. */}
        {dragShamash && !burning && (
          <g
            ref={dragShamashG}
            transform="translate(-9999 -9999)"
            style={{ filter: 'drop-shadow(0 16px 12px rgba(0,0,0,.35))' }}
          >
            <ellipse cx={0} cy={-65} rx={56} ry={56} fill="url(#hk-candleHalo)" opacity=".55" />
            <g ref={dragTiltG}>
              <Candle x={0} baseY={56} h={112} color={shamashColor ?? '#f5c542'} burning={false} />
              <Flame x={0} y={-65} delay={0} />
            </g>
          </g>
        )}
        {/* the shamash gliding home after the last candle caught: it keeps
            burning the whole way, and the seated one takes over on landing */}
        {returning && (
          <g
            style={{
              transform: `translate(${returning.dx}px, ${returning.dy}px)`,
              transition: returning.animating ? 'transform 400ms ease-out' : 'none',
              filter: 'drop-shadow(0 10px 8px rgba(0,0,0,.3))',
            }}
          >
            <Candle x={SHAMASH_X} baseY={460} h={112} color={shamashColor ?? '#f5c542'} burning={false} />
            <Flame x={SHAMASH_X} y={339} delay={0.05} />
          </g>
        )}
      </svg>

      {/* ---------------- drag zones (HTML, generous) ---------------- */}
      {candlePhase && (
        <>
          {/* candles in the box */}
          {CANDLE_COLORS.map((c, i) => (
            <div
              key={c.id}
              aria-label={c.label}
              onPointerDown={(e) => grabTrayCandle(e, c.hex)}
              className="hk-grab absolute touch-none rounded-xl"
              style={{ left: TRAY.x + i * 31, top: 626, width: 26, height: 82, cursor: 'grab' }}
            />
          ))}
          {/* candles already seated, ready to be lifted out again */}
          {CUP_X.map((x, i) =>
            branchColors[i] ? (
              <div
                key={i}
                aria-label={`Candle ${i + 1}`}
                onPointerDown={(e) => grabSeatedCandle(e, i)}
                className="hk-grab absolute touch-none rounded-lg"
                style={{ left: x - 30, top: 462, width: 60, height: 136, cursor: 'grab' }}
              />
            ) : null,
          )}
          {shamashColor && (
            <div
              aria-label="Shamash candle"
              onPointerDown={(e) => grabSeatedCandle(e, 8)}
              className="hk-grab absolute touch-none rounded-lg"
              style={{ left: SHAMASH_X - 44, top: 292, width: 88, height: 196, cursor: 'grab' }}
            />
          )}
        </>
      )}

      {/* the match */}
      {lightPhase && !shamashLit && (
        <div
          aria-label="Match"
          onPointerDown={grabMatch}
          className="hk-grab absolute touch-none rounded-full"
          style={{ left: 40, top: 610, width: 260, height: 135, cursor: 'grab' }}
        />
      )}

      {/* the lit shamash candle, once the match has done its job */}
      {lightPhase && shamashLit && nextWick !== null && (
        <div
          aria-label="Lit shamash candle"
          onPointerDown={grabShamash}
          className="hk-grab absolute touch-none rounded-lg"
          style={{ left: SHAMASH_X - 48, top: 288, width: 96, height: 200, cursor: 'grab' }}
        />
      )}
    </div>
  )
}

/** A wooden match: tapered stick with a grain highlight and a red head.
 *  `from` is the tail, `to` the head centre; `lit` adds the small flame. */
function Match({
  from,
  to,
  lit = false,
}: {
  from: { x: number; y: number }
  to: { x: number; y: number }
  lit?: boolean
}) {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const len = Math.hypot(dx, dy) || 1
  const ux = dx / len
  const uy = dy / len
  const px = -uy
  const py = ux
  const headBase = { x: to.x - ux * 7, y: to.y - uy * 7 }
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI
  const body = [
    `${from.x + px * 2.6},${from.y + py * 2.6}`,
    `${headBase.x + px * 2.2},${headBase.y + py * 2.2}`,
    `${headBase.x - px * 2.2},${headBase.y - py * 2.2}`,
    `${from.x - px * 2.6},${from.y - py * 2.6}`,
  ].join(' ')

  return (
    <g style={{ filter: 'drop-shadow(0 3px 3px rgba(0,0,0,.28))' }}>
      <polygon points={body} fill="url(#hk-matchWood)" stroke="#8d6238" strokeWidth={1.1} strokeLinejoin="round" />
      <line
        x1={from.x + px * 1.35}
        y1={from.y + py * 1.35}
        x2={headBase.x + px * 1.05}
        y2={headBase.y + py * 1.05}
        stroke="#fff0cf"
        strokeWidth={1.2}
        strokeLinecap="round"
        opacity=".7"
      />
      <line
        x1={from.x - px * 1.1}
        y1={from.y - py * 1.1}
        x2={headBase.x - px * 1.0}
        y2={headBase.y - py * 1.0}
        stroke="#8a5a2e"
        strokeWidth={1}
        strokeLinecap="round"
        opacity=".35"
      />
      <ellipse
        cx={to.x}
        cy={to.y}
        rx={7.4}
        ry={5.9}
        transform={`rotate(${angle.toFixed(1)} ${to.x} ${to.y})`}
        fill="#d9393a"
        stroke="#8f2228"
        strokeWidth={1.5}
      />
      <ellipse cx={to.x - 1.8} cy={to.y - 1.6} rx={2.5} ry={1.6} fill="#f68a77" opacity=".75" />
      {lit && <Flame x={to.x} y={to.y - 10} delay={0} />}
    </g>
  )
}
