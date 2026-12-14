/**
 * The Shabbat runner's sunset neighbourhood, seen from the side.
 *
 * The boy is pinned near the left of the frame while the street and its homes
 * scroll past. The camera is a flat side view: a warm sky, a horizon of roofs,
 * a pavement at the boy's feet, and the shul waiting ahead. Track objects are
 * projected with a single linear rule, so one feature sits on each beat and
 * nothing doubles up. Everything is layered SVG so the scene stays crisp at
 * any card size. The game moves the scrolling layers imperatively through a
 * ref, so a 60fps run does not re-render this React tree on every frame.
 */

import {
  forwardRef,
  memo,
  useCallback,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type RefObject,
} from 'react'
import {
  PLAYER_GROUND_Y,
  RUNNER_X,
  SHABBAT_STAGE,
  VIEW_DISTANCE,
  jumpHeight,
  type ObstacleKind,
  type RewardKind,
  type RunnerState,
  type TrackObject,
} from './model'
import { BoyArt, ObstacleArt, RewardArt } from './ShabbatArt'

const W = SHABBAT_STAGE.w
const H = SHABBAT_STAGE.h
const GROUND = PLAYER_GROUND_Y
const BOY_SCALE = 1.1
const JUMP_PX = 255

/** One track unit is this many stage pixels on the scrolling street. */
const PX_PER_UNIT = 5.0
/** Objects stay in view a touch behind the runner and out to the right edge. */
const EDGE_PADDING_UNITS = 24
// Let wide objects scroll fully past x=0 before culling them behind the boy.
const AHEAD_MIN = -Math.ceil((RUNNER_X + 100) / PX_PER_UNIT)
const AHEAD_MAX = Math.min(VIEW_DISTANCE, Math.ceil((W - RUNNER_X) / PX_PER_UNIT) + EDGE_PADDING_UNITS)

const ANIM_CSS = `
.shb-scene .shb-reward-float {
  animation: shb-float 3.2s ease-in-out infinite;
  transform-box: fill-box;
  transform-origin: center;
}
@media (hover: hover) and (pointer: fine) {
  .shb-scene .shb-cloud { animation: shb-cloud 24s ease-in-out infinite alternate; }
  .shb-scene .shb-sun { animation: shb-sun 7s ease-in-out infinite; }
}
@keyframes shb-float { 0%,100% { transform: translateY(-2px); } 50% { transform: translateY(3px); } }
@keyframes shb-cloud { from { transform: translateX(-10px); } to { transform: translateX(16px); } }
@keyframes shb-sun { 0%,100% { opacity: .8; } 50% { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .shb-scene * { animation: none !important; } }
`

/** A preview is a still: freeze the boy's limb animation from the global sheet. */
const STATIC_CSS = `.shb-scene .sh-boy, .shb-scene .sh-boy * { animation: none !important; }`

export interface ShabbatSceneHandle {
  /** Move the scrolling layers and sprites without a React render. */
  update(state: RunnerState): void
}

interface ShabbatSceneProps {
  state: RunnerState
  preview?: boolean
  /** Low-power mode: skip decorative SVG animations and limb loops. */
  lite?: boolean
}

export const ShabbatScene = memo(
  forwardRef<ShabbatSceneHandle, ShabbatSceneProps>(function ShabbatScene(
    { state, preview = false, lite = false },
    ref,
  ) {
    const finished = state.finished
    const animate = !preview && !finished && !lite

    const bandRefs = useRef<(SVGGElement | null)[]>([null, null])
    const homesRef = useRef<SVGGElement | null>(null)
    const seamsRef = useRef<SVGGElement | null>(null)
    const dashesRef = useRef<SVGGElement | null>(null)
    const shulRef = useRef<SVGGElement | null>(null)
    const boyRef = useRef<SVGGElement | null>(null)
    const boyShadowRef = useRef<SVGEllipseElement | null>(null)
    const objectRefs = useRef(new Map<number, SVGGElement>())
    const objectVisibility = useRef(new Map<number, boolean>())
    const lastState = useRef<RunnerState | null>(null)
    const lastJump = useRef<number | null>(null)
    const lastShulProgress = useRef<number | null>(null)

    const applyState = useCallback(
      (next: RunnerState) => {
        if (preview) return
        lastState.current = next

        const distance = next.distance
        bandRefs.current.forEach((node, index) => {
          if (!node) return
          const band = SKYLINE_BANDS[index]
          const shift = wrap(distance * band.rate, band.tile)
          node.setAttribute('transform', `translate(${-shift} 0)`)
        })

        if (homesRef.current) {
          homesRef.current.setAttribute('transform', `translate(${-wrap(distance * 2.3, HOME_TILE)} 0)`)
        }
        if (seamsRef.current) {
          seamsRef.current.setAttribute('transform', `translate(${-wrap(distance * PX_PER_UNIT, 76)} 0)`)
        }
        if (dashesRef.current) {
          dashesRef.current.setAttribute('transform', `translate(${-wrap(distance * PX_PER_UNIT, 148)} 0)`)
        }
        if (shulRef.current) {
          // The horizon shul stops growing at 1500 units; skip identical writes.
          const progress = Math.min(1, Math.max(0, distance / 1500))
          if (lastShulProgress.current !== progress) {
            lastShulProgress.current = progress
            shulRef.current.setAttribute(
              'transform',
              `translate(${872 - progress * 96} 486) scale(${0.34 + progress * 0.09})`,
            )
          }
        }

        for (const object of next.objects) {
          const node = objectRefs.current.get(object.id)
          if (!node) continue
          const ahead = object.distance - distance
          const isVisible =
            object.status !== 'collected' && ahead >= AHEAD_MIN && ahead <= AHEAD_MAX
          // Only touch the DOM when visibility flips: writing style on every
          // object each frame forces Safari to recalc the whole SVG.
          if (objectVisibility.current.get(object.id) !== isVisible) {
            node.style.display = isVisible ? '' : 'none'
            objectVisibility.current.set(object.id, isVisible)
          }
          if (isVisible) {
            node.setAttribute('transform', `translate(${RUNNER_X + ahead * PX_PER_UNIT} 0)`)
          }
        }

        const jump = next.finished ? 0 : jumpHeight(next)
        // Grounded frames all share jump 0; the boy and his shadow only move
        // while airborne, so skip the four identical attribute writes.
        if (lastJump.current !== jump) {
          lastJump.current = jump
          const feetY = GROUND - jump * JUMP_PX
          boyRef.current?.setAttribute(
            'transform',
            `translate(${RUNNER_X} ${feetY}) scale(${BOY_SCALE})`,
          )
          if (boyShadowRef.current) {
            boyShadowRef.current.setAttribute('rx', String(66 - jump * 12))
            boyShadowRef.current.setAttribute('ry', String(7 - jump * 2))
            boyShadowRef.current.setAttribute('opacity', String(0.86 - jump * 0.52))
          }
        }
      },
      [preview],
    )

    useImperativeHandle(ref, () => ({ update: applyState }), [applyState])

    // A pose/collection re-render uses the React state captured when that
    // update was scheduled. By commit time the game may already be a frame or
    // two ahead, so restore the newest transforms before the browser paints.
    useLayoutEffect(() => {
      // React may have just rewritten style/transform from its committed state;
      // forget what we wrote so the latest imperative state wins the repaint.
      objectVisibility.current.clear()
      lastJump.current = null
      lastShulProgress.current = null
      if (lastState.current) applyState(lastState.current)
    })

    return (
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        height="100%"
        preserveAspectRatio="xMidYMid meet"
        className={`shb-scene block h-full w-full ${lite ? 'shb-scene--lite' : ''}`}
        aria-hidden="true"
        role="presentation"
        focusable="false"
      >
        <defs>
          <linearGradient id="shb-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2c2557" />
            <stop offset="30%" stopColor="#6b4374" />
            <stop offset="56%" stopColor="#b85f78" />
            <stop offset="79%" stopColor="#ef8a6e" />
            <stop offset="100%" stopColor="#ffc57e" />
          </linearGradient>
          <radialGradient id="shb-horizonGlow" cx="50%" cy="82%" r="62%">
            <stop offset="0%" stopColor="#ffe0a0" stopOpacity="0.82" />
            <stop offset="46%" stopColor="#ffb774" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#ffae72" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="shb-sunCore">
            <stop offset="0%" stopColor="#fff6d2" />
            <stop offset="45%" stopColor="#ffd06f" />
            <stop offset="100%" stopColor="#f79a54" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="shb-sunGlow">
            <stop offset="0%" stopColor="#ffd784" stopOpacity="0.68" />
            <stop offset="100%" stopColor="#ffbe7d" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="shb-ground" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#c99d72" />
            <stop offset="100%" stopColor="#8a6b52" />
          </linearGradient>
          <linearGradient id="shb-sidewalk" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e8c398" />
            <stop offset="60%" stopColor="#d3a172" />
            <stop offset="100%" stopColor="#bb855d" />
          </linearGradient>
          <linearGradient id="shb-road" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#84625f" />
            <stop offset="50%" stopColor="#684c54" />
            <stop offset="100%" stopColor="#4d3846" />
          </linearGradient>
          <linearGradient id="shb-ledge" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e2b585" />
            <stop offset="55%" stopColor="#c08a5d" />
            <stop offset="100%" stopColor="#9a6644" />
          </linearGradient>
          <linearGradient id="shb-stone" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f5d9b0" />
            <stop offset="55%" stopColor="#d8ad7f" />
            <stop offset="100%" stopColor="#b9825d" />
          </linearGradient>
          <linearGradient id="shb-dome" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e7b06b" />
            <stop offset="55%" stopColor="#b8734f" />
            <stop offset="100%" stopColor="#8b4f42" />
          </linearGradient>
          <linearGradient id="shb-interior" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fff3c9" />
            <stop offset="45%" stopColor="#ffd17b" />
            <stop offset="100%" stopColor="#d98a4c" />
          </linearGradient>
          <linearGradient id="shb-doorLight" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffdf9b" stopOpacity="0.84" />
            <stop offset="100%" stopColor="#ffc574" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="shb-shulGlow">
            <stop offset="0%" stopColor="#ffe2a3" stopOpacity="0.66" />
            <stop offset="55%" stopColor="#ffc274" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#ffc274" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="shb-window">
            <stop offset="0%" stopColor="#fff0b4" />
            <stop offset="60%" stopColor="#ffc66d" />
            <stop offset="100%" stopColor="#d98745" />
          </radialGradient>
          <radialGradient id="shb-lampGlow">
            <stop offset="0%" stopColor="#ffe8a8" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#ffd074" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="shb-finaleGlow" cx="50%" cy="52%" r="58%">
            <stop offset="0%" stopColor="#ffd98e" stopOpacity="0.5" />
            <stop offset="55%" stopColor="#ffb768" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#ffb768" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="shb-vignette" cx="50%" cy="54%" r="74%">
            <stop offset="54%" stopColor="#2b1730" stopOpacity="0" />
            <stop offset="100%" stopColor="#241226" stopOpacity="0.34" />
          </radialGradient>
        </defs>

        {animate && <style>{ANIM_CSS}</style>}
        {preview && <style>{STATIC_CSS}</style>}

        <Sky animate={animate} />
        <FarSkyline
          distance={state.distance}
          bandRefs={bandRefs}
        />

        {!finished && (
          <>
            <DistantShul distance={state.distance} groupRef={shulRef} />
            <ScrollingHomes distance={state.distance} groupRef={homesRef} />
          </>
        )}

        <Ground distance={state.distance} seamsRef={seamsRef} dashesRef={dashesRef} />

        {finished ? (
          <Finale collected={state.collected} />
        ) : (
          <>
            <g>
              {state.objects.map((object) => {
                const ahead = object.distance - state.distance
                const visible =
                  object.status !== 'collected' && ahead >= AHEAD_MIN && ahead <= AHEAD_MAX
                return (
                  <TrackObjectView
                    key={object.id}
                    object={object}
                    x={RUNNER_X + ahead * PX_PER_UNIT}
                    animate={animate}
                    visible={visible}
                    register={(node) => {
                      if (node) objectRefs.current.set(object.id, node)
                      else objectRefs.current.delete(object.id)
                    }}
                  />
                )
              })}
            </g>
            <Boy state={state} bodyRef={boyRef} shadowRef={boyShadowRef} />
          </>
        )}

        <rect
          x={0}
          y={0}
          width={W}
          height={H}
          fill="url(#shb-vignette)"
          opacity={finished ? 0.5 : 0.78}
          pointerEvents="none"
        />
      </svg>
    )
  }),
)

// ------------------------------------------------------------- visible track

// ---------------------------------------------------------------- sky + land

const Sky = memo(function Sky({ animate }: { animate: boolean }) {
  return (
    <g>
      <rect x={0} y={0} width={W} height={H} fill="url(#shb-sky)" />
      <ellipse cx={620} cy={474} rx={840} ry={310} fill="url(#shb-horizonGlow)" />
      <circle className={animate ? 'shb-sun' : undefined} cx={932} cy={300} r={150} fill="url(#shb-sunGlow)" />
      <circle className={animate ? 'shb-sun' : undefined} cx={932} cy={300} r={62} fill="url(#shb-sunCore)" />
      <g className={animate ? 'shb-cloud' : undefined} fill="#ffcdb3" opacity="0.3">
        <ellipse cx={214} cy={172} rx={118} ry={22} />
        <ellipse cx={282} cy={162} rx={62} ry={26} />
        <ellipse cx={152} cy={162} rx={48} ry={18} />
      </g>
      <g className={animate ? 'shb-cloud' : undefined} fill="#f7b4ae" opacity="0.22">
        <ellipse cx={728} cy={126} rx={142} ry={20} />
        <ellipse cx={800} cy={116} rx={58} ry={22} />
        <ellipse cx={662} cy={118} rx={46} ry={16} />
      </g>
      <g className={animate ? 'shb-cloud' : undefined} fill="#ffd8b8" opacity="0.16">
        <ellipse cx={1062} cy={210} rx={112} ry={16} />
        <ellipse cx={1122} cy={202} rx={54} ry={18} />
      </g>
    </g>
  )
})

const SKYLINE: { x: number; w: number; h: number; roof: number }[] = [
  { x: 10, w: 64, h: 40, roof: 0 },
  { x: 82, w: 50, h: 28, roof: 12 },
  { x: 140, w: 78, h: 52, roof: 16 },
  { x: 228, w: 44, h: 24, roof: 0 },
  { x: 280, w: 66, h: 36, roof: 10 },
  { x: 354, w: 52, h: 64, roof: 0 },
  { x: 414, w: 70, h: 44, roof: 14 },
  { x: 492, w: 58, h: 30, roof: 0 },
]

const SkylineTile = memo(function SkylineTile({
  base,
  fill,
  opacity,
  scaleY,
  warm = false,
}: {
  base: number
  fill: string
  opacity: number
  scaleY: number
  warm?: boolean
}) {
  return (
    <g fill={fill} opacity={opacity}>
      {SKYLINE.map((building, index) => {
        const h = building.h * scaleY
        const y = base - h
        const roof = building.roof * scaleY
        return (
          <g key={index}>
            <rect x={building.x} y={y} width={building.w} height={h} />
            {roof > 0 && (
              <polygon points={`${building.x},${y} ${building.x + building.w / 2},${y - roof} ${building.x + building.w},${y}`} />
            )}
            {warm && h > 30 && (
              <rect
                x={building.x + building.w * 0.42}
                y={y + h * 0.34}
                width={3}
                height={4}
                fill="#ffd689"
                opacity={0.7}
              />
            )}
          </g>
        )
      })}
    </g>
  )
})

const SKYLINE_BANDS = [
  { rate: 0.5, tile: 640, base: 452, fill: '#7a5678', opacity: 0.32, scaleY: 0.8, warm: false },
  { rate: 1.05, tile: 560, base: 480, fill: '#5c3f5f', opacity: 0.44, scaleY: 1, warm: true },
] as const

function SkylineBand({
  distance,
  register,
  rate,
  tile,
  base,
  fill,
  opacity,
  scaleY,
  warm = false,
}: {
  distance: number
  register: (node: SVGGElement | null) => void
  rate: number
  tile: number
  base: number
  fill: string
  opacity: number
  scaleY: number
  warm?: boolean
}) {
  const shift = wrap(distance * rate, tile)
  const copies = Math.ceil((W + tile) / tile)
  return (
    <g ref={register} transform={`translate(${-shift} 0)`}>
      {Array.from({ length: copies }, (_, copy) => (
        <g key={copy} transform={`translate(${copy * tile} 0)`}>
          <SkylineTile base={base} fill={fill} opacity={opacity} scaleY={scaleY} warm={warm} />
        </g>
      ))}
    </g>
  )
}

function FarSkyline({
  distance,
  bandRefs,
}: {
  distance: number
  bandRefs: RefObject<(SVGGElement | null)[]>
}) {
  return (
    <g>
      {SKYLINE_BANDS.map((band, index) => (
        <SkylineBand
          key={band.tile}
          distance={distance}
          register={(node) => {
            bandRefs.current[index] = node
          }}
          rate={band.rate}
          tile={band.tile}
          base={band.base}
          fill={band.fill}
          opacity={band.opacity}
          scaleY={band.scaleY}
          warm={band.warm}
        />
      ))}
    </g>
  )
}

// ---------------------------------------------------------------- neighbours

const HOUSE_TONES = [
  { wall: '#e8b67f', lower: '#c58c5f', roof: '#8f4a3d', trim: '#f8ddad', door: '#6b3d2c' },
  { wall: '#ebc9a1', lower: '#c99e73', roof: '#596780', trim: '#fff0ce', door: '#724331' },
  { wall: '#dda88a', lower: '#b97c64', roof: '#774636', trim: '#f7d9bb', door: '#5e3528' },
  { wall: '#d8b48a', lower: '#b4895e', roof: '#4f6b64', trim: '#f9e1b8', door: '#68402f' },
]

const TREE_TONES = [
  ['#4d764d', '#6a9458', '#86ae68'],
  ['#55794a', '#719656', '#97b970'],
  ['#486f55', '#638b61', '#83a86f'],
]

type HomeItem =
  | { kind: 'house'; x: number; scale: number; tone: number; side: -1 | 1; flat?: boolean }
  | { kind: 'tree'; x: number; scale: number; variant: number }
  | { kind: 'lamp'; x: number; scale: number }

const HOME_TILE = 780
const HOME_BASE = 616

const HOME_ITEMS: HomeItem[] = [
  { kind: 'house', x: 52, scale: 0.82, tone: 0, side: 1 },
  { kind: 'tree', x: 242, scale: 0.95, variant: 0 },
  { kind: 'house', x: 424, scale: 0.74, tone: 1, side: -1, flat: true },
  { kind: 'tree', x: 608, scale: 0.8, variant: 2 },
  { kind: 'lamp', x: 700, scale: 0.62 },
]

const HomeTile = memo(function HomeTile() {
  return (
    <g>
      {HOME_ITEMS.map((item, index) => {
        if (item.kind === 'house') {
          return (
            <House
              key={index}
              x={item.x}
              y={HOME_BASE}
              scale={item.scale}
              tone={item.tone}
              side={item.side}
              flat={item.flat}
            />
          )
        }
        if (item.kind === 'tree') {
          return <Tree key={index} x={item.x} y={HOME_BASE + 2} scale={item.scale} variant={item.variant} />
        }
        return <Lamp key={index} x={item.x} y={HOME_BASE} scale={item.scale} />
      })}
    </g>
  )
})

function ScrollingHomes({
  distance,
  groupRef,
}: {
  distance: number
  groupRef: RefObject<SVGGElement | null>
}) {
  const shift = wrap(distance * 2.3, HOME_TILE)
  return (
    <g ref={groupRef} transform={`translate(${-shift} 0)`}>
      {[0, 1, 2].map((copy) => (
        <g key={copy} transform={`translate(${copy * HOME_TILE} 0)`}>
          <HomeTile />
        </g>
      ))}
    </g>
  )
}

function House({
  x,
  y,
  scale,
  tone,
  side,
  flat = false,
}: {
  x: number
  y: number
  scale: number
  tone: number
  side: -1 | 1
  flat?: boolean
}) {
  const c = HOUSE_TONES[tone % HOUSE_TONES.length]
  const doorX = side === -1 ? 38 : -38
  const windows = [-68, 24]
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <ellipse cx={0} cy={2} rx={126} ry={14} fill="rgba(48,26,28,.24)" />
      {flat ? (
        <>
          <rect x={-112} y={-158} width={224} height={158} fill={c.wall} />
          <rect x={-116} y={-174} width={232} height={20} rx={3} fill={c.roof} />
          <rect x={-116} y={-174} width={232} height={5} fill="#fff" opacity="0.16" />
          <rect x={-14} y={-192} width={28} height={22} fill={c.roof} opacity="0.9" />
        </>
      ) : (
        <>
          <rect x={-110} y={-150} width={220} height={150} fill={c.wall} />
          <polygon points="-126,-150 0,-220 126,-150" fill={c.roof} stroke="#4c2d28" strokeWidth={2} />
          <polygon points="-126,-150 -106,-150 0,-200 106,-150 126,-150 0,-220" fill="#fff" opacity="0.09" />
          <rect x={-14} y={-192} width={28} height={24} fill={c.roof} opacity="0.92" />
        </>
      )}
      <rect x={-110} y={-54} width={220} height={54} fill={c.lower} opacity="0.55" />
      <rect x={-110} y={-150} width={18} height={150} fill="#3a2228" opacity="0.14" />
      <rect x={92} y={-150} width={18} height={150} fill="#ffe2aa" opacity="0.09" />

      {windows.map((wx) => (
        <g key={wx} transform={`translate(${wx} -120)`}>
          <rect x={-3} y={-3} width={42} height={50} rx={3} fill={c.trim} opacity="0.9" />
          <rect width={36} height={44} rx={2} fill="#3a2c3e" />
          <rect x={3} y={3} width={30} height={38} rx={1.5} fill="url(#shb-window)" />
          <line x1={18} y1={3} x2={18} y2={41} stroke="#5c3a2e" strokeWidth={2} />
          <line x1={3} y1={22} x2={33} y2={22} stroke="#5c3a2e" strokeWidth={2} />
        </g>
      ))}

      <rect x={-84} y={-42} width={34} height={42} rx={2} fill="#4a2d22" opacity="0.8" />
      <rect x={doorX - 20} y={-70} width={40} height={70} rx={2} fill={c.trim} />
      <rect x={doorX - 16} y={-66} width={32} height={66} rx={2} fill={c.door} />
      <rect x={doorX - 16} y={-66} width={32} height={5} fill="#c18c5c" opacity="0.6" />
      <circle cx={doorX + (side === -1 ? 9 : -9)} cy={-34} r={2.4} fill="#f3cc84" />
      <rect
        x={doorX + (side === -1 ? 21 : -24)}
        y={-55}
        width={3}
        height={14}
        rx={1.5}
        fill="#f3cc84"
        transform={`rotate(${side === -1 ? 10 : -10} ${doorX} -48)`}
      />
      <rect x={-40} y={-2} width={80} height={5} rx={2} fill="#e6bc8c" opacity="0.65" />
    </g>
  )
}

function Tree({ x, y, scale, variant }: { x: number; y: number; scale: number; variant: number }) {
  const tones = TREE_TONES[variant % TREE_TONES.length]
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <ellipse cx={0} cy={2} rx={42} ry={9} fill="rgba(45,30,28,.22)" />
      <path d="M0,-58 L-2,-96 L-24,-116 M0,-78 L22,-98" stroke="#6f452d" strokeWidth={9} strokeLinecap="round" fill="none" />
      <rect x={-7} y={-72} width={14} height={72} rx={5} fill="#7a4a2f" />
      <rect x={-3} y={-68} width={4} height={62} rx={2} fill="#a9764d" opacity="0.65" />
      <g fill={tones[0]}>
        <circle cx={-20} cy={-92} r={34} />
        <circle cx={19} cy={-105} r={31} />
        <circle cx={0} cy={-130} r={32} />
        <circle cx={-2} cy={-84} r={36} />
      </g>
      <g fill={tones[1]} opacity="0.9">
        <circle cx={-24} cy={-104} r={22} />
        <circle cx={10} cy={-122} r={24} />
        <circle cx={14} cy={-88} r={22} />
      </g>
      <g fill={tones[2]} opacity="0.72">
        <circle cx={-12} cy={-132} r={15} />
        <circle cx={22} cy={-110} r={13} />
      </g>
      <g fill="#ffd38f" opacity="0.2">
        <circle cx={-26} cy={-118} r={14} />
        <circle cx={26} cy={-118} r={11} />
      </g>
    </g>
  )
}

function Lamp({ x, y, scale }: { x: number; y: number; scale: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <ellipse cx={0} cy={2} rx={22} ry={6} fill="rgba(42,28,32,.24)" />
      <rect x={-3} y={-152} width={6} height={152} rx={3} fill="#3b3047" />
      <rect x={-1.2} y={-146} width={2.4} height={138} fill="#7a6b8c" opacity="0.5" />
      <rect x={-12} y={-166} width={24} height={5} rx={2} fill="#3b3047" />
      <path d="M-10,-160 L10,-160 L7,-140 L-7,-140 Z" fill="#3b3047" />
      <rect x={-6} y={-160} width={12} height={17} rx={2} fill="#ffe3a1" />
      <circle cx={0} cy={-152} r={6} fill="#fff5c9" />
      <circle cx={0} cy={-152} r={36} fill="url(#shb-lampGlow)" />
      <ellipse cx={0} cy={0} rx={30} ry={7} fill="url(#shb-lampGlow)" opacity="0.42" />
    </g>
  )
}

// --------------------------------------------------------------------- street

function Ground({
  distance,
  seamsRef,
  dashesRef,
}: {
  distance: number
  seamsRef: RefObject<SVGGElement | null>
  dashesRef: RefObject<SVGGElement | null>
}) {
  const seamShift = wrap(distance * PX_PER_UNIT, 76)
  const seams = Array.from({ length: 19 }, (_, i) => i * 76 - 76)
  const dashShift = wrap(distance * PX_PER_UNIT, 148)
  const dashes = Array.from({ length: 11 }, (_, i) => i * 148 - 148)

  return (
    <g>
      <rect x={0} y={GROUND} width={W} height={H - GROUND} fill="url(#shb-ground)" />
      <rect x={0} y={GROUND} width={W} height={46} fill="url(#shb-sidewalk)" />
      <rect x={0} y={GROUND} width={W} height={4} fill="#ffe0b0" opacity="0.5" />
      <g ref={seamsRef} transform={`translate(${-seamShift} 0)`} stroke="#a97857" strokeWidth={1.4} opacity="0.26">
        {seams.map((x) => (
          <line key={x} x1={x} y1={GROUND + 4} x2={x} y2={GROUND + 44} />
        ))}
      </g>
      <rect x={0} y={GROUND + 46} width={W} height={7} fill="#e6bc8c" />
      <rect x={0} y={GROUND + 53} width={W} height={H - GROUND - 53} fill="url(#shb-road)" />
      <line x1={0} y1={GROUND + 53} x2={W} y2={GROUND + 53} stroke="#5c4048" strokeWidth={2} opacity="0.5" />
      <g ref={dashesRef} transform={`translate(${-dashShift} 0)`} fill="#f4dfba" opacity="0.15">
        {dashes.map((x) => (
          <rect key={x} x={x} y={GROUND + 92} width={54} height={5} rx={2.5} />
        ))}
      </g>
    </g>
  )
}

function wrap(value: number, span: number) {
  return ((value % span) + span) % span
}

// ----------------------------------------------------------------------- shul

function StarOfDavid({ cx, cy, r, fill }: { cx: number; cy: number; r: number; fill: string }) {
  return (
    <g transform={`translate(${cx} ${cy})`} fill={fill}>
      <polygon points={`0,${-r} ${r * 0.866},${r * 0.5} ${-r * 0.866},${r * 0.5}`} />
      <polygon points={`0,${r} ${r * 0.866},${-r * 0.5} ${-r * 0.866},${-r * 0.5}`} />
    </g>
  )
}

function ArchWindow({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const r = w / 2
  return (
    <g>
      <path d={`M${x},${y + h} L${x},${y + r} A${r},${r} 0 0 1 ${x + w},${y + r} L${x + w},${y + h} Z`} fill="#5a382c" />
      <path
        d={`M${x + 3},${y + h} L${x + 3},${y + r} A${r - 3},${r - 3} 0 0 1 ${x + w - 3},${y + r} L${x + w - 3},${y + h} Z`}
        fill="url(#shb-window)"
      />
      <line x1={x + w / 2} y1={y + 4} x2={x + w / 2} y2={y + h} stroke="#5a382c" strokeWidth={2} />
      <line x1={x + 3} y1={y + h * 0.62} x2={x + w - 3} y2={y + h * 0.62} stroke="#5a382c" strokeWidth={2} />
    </g>
  )
}

const Shul = memo(function Shul({
  x,
  y,
  scale,
  open = false,
}: {
  x: number
  y: number
  scale: number
  open?: boolean
}) {
  const door = 'M-46,0 L-46,-104 A46,46 0 0 1 46,-104 L46,0 Z'
  const frame = 'M-52,0 L-52,-108 A52,52 0 0 1 52,-108 L52,0 Z'
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <ellipse cx={0} cy={-122} rx={194} ry={154} fill="url(#shb-shulGlow)" opacity={open ? 1 : 0.5} />
      {open && <path d="M-44,0 L44,0 L214,196 L-214,196 Z" fill="url(#shb-doorLight)" opacity="0.52" />}
      <ellipse cx={0} cy={3} rx={148} ry={12} fill="rgba(40,24,26,.3)" />

      <rect x={-138} y={-12} width={276} height={12} rx={2} fill="#a87a55" />
      <rect x={-128} y={-22} width={256} height={10} rx={2} fill="#c99a6c" />
      <rect x={-116} y={-30} width={232} height={8} rx={2} fill="#e0b381" />

      <path d="M-104,-30 L-104,-166 L104,-166 L104,-30 Z" fill="url(#shb-stone)" stroke="#7a513d" strokeWidth={2.5} />
      <rect x={-140} y={-196} width={40} height={168} fill="url(#shb-stone)" stroke="#7a513d" strokeWidth={2.5} />
      <rect x={100} y={-196} width={40} height={168} fill="url(#shb-stone)" stroke="#7a513d" strokeWidth={2.5} />
      <path d="M-140,-196 Q-120,-240 -100,-196 Z" fill="url(#shb-dome)" stroke="#694237" strokeWidth={2.5} />
      <path d="M100,-196 Q120,-240 140,-196 Z" fill="url(#shb-dome)" stroke="#694237" strokeWidth={2.5} />
      <circle cx={-120} cy={-244} r={3.5} fill="#f7d27e" />
      <circle cx={120} cy={-244} r={3.5} fill="#f7d27e" />

      <path d="M-78,-166 C-78,-222 -42,-247 0,-247 C42,-247 78,-222 78,-166 Z" fill="url(#shb-dome)" stroke="#694237" strokeWidth={2.5} />
      <path d="M-60,-174 C-58,-214 -30,-233 0,-235" fill="none" stroke="#ffe0a8" strokeWidth={4} opacity="0.28" strokeLinecap="round" />
      <rect x={-84} y={-176} width={168} height={14} rx={4} fill="url(#shb-stone)" stroke="#7a513d" strokeWidth={2} />
      <circle cx={0} cy={-251} r={5} fill="#f7d27e" />
      <StarOfDavid cx={0} cy={-210} r={17} fill="#ffdf9b" />

      <g stroke="#8d6047" strokeWidth={1.2} opacity="0.24">
        <line x1={-104} y1={-122} x2={104} y2={-122} />
        <line x1={-104} y1={-78} x2={104} y2={-78} />
        <line x1={-140} y1={-128} x2={-100} y2={-128} />
        <line x1={100} y1={-128} x2={140} y2={-128} />
      </g>

      <path d={frame} fill="#7a513d" />
      <path d={door} fill={open ? 'url(#shb-interior)' : '#5d372b'} />
      {open ? (
        <>
          <rect x={-26} y={-86} width={52} height={62} rx={3} fill="#7d3f2c" />
          <path d="M-26,-86 Q0,-100 26,-86 L26,-24 L-26,-24 Z" fill="#b75c40" />
          <path d="M-20,-80 Q0,-91 20,-80 L20,-27 L-20,-27 Z" fill="#d98c55" />
          <rect x={-13} y={-78} width={10} height={50} rx={2} fill="#f0cf92" />
          <rect x={3} y={-78} width={10} height={50} rx={2} fill="#f0cf92" />
          <rect x={-14} y={-82} width={12} height={6} rx={2} fill="#8f5a33" />
          <rect x={2} y={-82} width={12} height={6} rx={2} fill="#8f5a33" />
          <circle cx={0} cy={-96} r={4} fill="#fff0b0" />
          <ellipse cx={0} cy={-96} rx={12} ry={10} fill="url(#shb-lampGlow)" opacity="0.7" />
          <path d="M-52,0 L-52,-108 L-83,-100 L-83,-7 Z" fill="#925735" stroke="#5e3528" strokeWidth={2} />
          <path d="M52,0 L52,-108 L83,-100 L83,-7 Z" fill="#925735" stroke="#5e3528" strokeWidth={2} />
          <path d="M-52,-108 L-83,-100 M-52,-54 L-83,-47 M52,-108 L83,-100 M52,-54 L83,-47" stroke="#5e3528" strokeWidth={2} opacity="0.7" />
          <circle cx={-70} cy={-54} r={2.6} fill="#f3cc84" />
          <circle cx={70} cy={-54} r={2.6} fill="#f3cc84" />
        </>
      ) : (
        <>
          <line x1={0} y1={-146} x2={0} y2={0} stroke="#3e251e" strokeWidth={2.5} />
          <path d="M-42,-130 A42,42 0 0 1 42,-130" fill="none" stroke="#8b5b3a" strokeWidth={3} opacity="0.55" />
          <circle cx={-13} cy={-42} r={2.6} fill="#f3cc84" />
          <circle cx={13} cy={-42} r={2.6} fill="#f3cc84" />
          <StarOfDavid cx={0} cy={-118} r={8} fill="#efc987" />
        </>
      )}

      <ArchWindow x={-86} y={-134} w={26} h={56} />
      <ArchWindow x={60} y={-134} w={26} h={56} />
      <ArchWindow x={-131} y={-162} w={16} h={34} />
      <ArchWindow x={115} y={-162} w={16} h={34} />
      <rect x={-111} y={-78} width={14} height={48} fill="#5a382c" opacity="0.7" />
      <rect x={97} y={-78} width={14} height={48} fill="#5a382c" opacity="0.7" />
    </g>
  )
})

/** A small shul on the horizon that grows a little as the run goes on. */
function DistantShul({
  distance,
  groupRef,
}: {
  distance: number
  groupRef: RefObject<SVGGElement | null>
}) {
  // Smooth motion every frame: the transform sits on a plain <g> so the
  // memoized Shul subtree is reconciled once and then left alone.
  const progress = Math.min(1, Math.max(0, distance / 1500))
  const x = 872 - progress * 96
  const scale = 0.34 + progress * 0.09
  return (
    <g ref={groupRef} transform={`translate(${x} 486) scale(${scale})`}>
      <Shul x={0} y={0} scale={1} />
    </g>
  )
}

// ------------------------------------------------------------------- objects

function TrackObjectView({
  object,
  x,
  animate,
  visible,
  register,
}: {
  object: TrackObject
  x: number
  animate: boolean
  visible: boolean
  register: (node: SVGGElement | null) => void
}) {
  if (object.type === 'reward') {
    const high = object.elevation === 'high'
    // High rewards clear the standing silhouette and meet the jumping head/hand.
    const centerY = GROUND - (high ? 235 : 45)
    return (
      <g
        ref={register}
        data-track-id={object.id}
        transform={`translate(${x} 0)`}
        style={visible ? undefined : { display: 'none' }}
      >
        <g transform={`translate(0 ${centerY}) scale(${high ? 0.75 : 0.65})`}>
          <g className={animate ? 'shb-reward-float' : undefined}>
            <RewardArt kind={object.kind as RewardKind} />
          </g>
        </g>
      </g>
    )
  }

  const car = object.kind === 'car'
  const raised = object.elevation === 'high' && !car
  const scale = car ? 0.95 : raised ? 0.85 : 0.62
  const base = raised ? GROUND - 45 : GROUND

  return (
    <g
      ref={register}
      data-track-id={object.id}
      transform={`translate(${x} 0)`}
      style={visible ? undefined : { display: 'none' }}
    >
      {raised && <RaisedPlatform top={base} />}
      <g transform={`translate(0 ${base}) scale(${scale})`}>
        <ObstacleArt kind={object.kind as ObstacleKind} />
      </g>
    </g>
  )
}

/** A simple ledge that holds a raised obstacle above the pavement. */
function RaisedPlatform({ top }: { top: number }) {
  return (
    <g>
      <ellipse cx={0} cy={GROUND + 4} rx={52} ry={8} fill="rgba(47,26,20,.2)" />
      <rect
        x={-44}
        y={top}
        width={88}
        height={GROUND - top + 4}
        rx={5}
        fill="url(#shb-ledge)"
        stroke="#7a513d"
        strokeWidth={2}
      />
      <rect x={-44} y={top} width={88} height={9} rx={4} fill="#ecc79c" opacity="0.85" />
      <rect x={-44} y={top + 9} width={88} height={4} fill="#000" opacity="0.06" />
    </g>
  )
}

// ----------------------------------------------------------------------- boy

function Boy({
  state,
  bodyRef,
  shadowRef,
}: {
  state: RunnerState
  bodyRef: RefObject<SVGGElement | null>
  shadowRef: RefObject<SVGEllipseElement | null>
}) {
  const jump = state.finished ? 0 : jumpHeight(state)
  const jumping = !state.finished && state.jumpTime >= 0
  const stumbling = !state.finished && state.stumbleTime > 0
  const running = !state.finished && !jumping && !stumbling
  const feetY = GROUND - jump * JUMP_PX

  return (
    <g>
      <ellipse
        ref={shadowRef}
        cx={RUNNER_X}
        cy={GROUND + 2}
        rx={66 - jump * 12}
        ry={7 - jump * 2}
        fill="rgba(42,24,28,.3)"
        opacity={0.86 - jump * 0.52}
      />
      <g ref={bodyRef} transform={`translate(${RUNNER_X} ${feetY}) scale(${BOY_SCALE})`}>
        <BoyArt running={running} jumping={jumping} stumbling={stumbling} celebrating={state.finished} />
      </g>
    </g>
  )
}

// -------------------------------------------------------------------- finale

function Finale({ collected }: { collected: RewardKind[] }) {
  const items = collected.slice(0, 4)
  const n = items.length
  const spacing = 140

  return (
    <g className="sh-finale">
      <rect x={0} y={0} width={W} height={H} fill="#3a2036" opacity="0.18" />
      <ellipse cx={600} cy={400} rx={700} ry={430} fill="url(#shb-finaleGlow)" />
      <ellipse cx={600} cy={GROUND + 6} rx={330} ry={54} fill="url(#shb-doorLight)" opacity="0.45" />
      <Shul x={600} y={GROUND} scale={1.55} open />

      {n > 0 && (
        <g>
          {items.map((kind, index) => {
            const offset = index - (n - 1) / 2
            const rx = 600 + offset * spacing
            const ry = 300 + Math.abs(offset) * 20
            return (
              <g key={`${kind}-${index}`} transform={`translate(${rx} ${ry}) scale(0.82)`}>
                <RewardArt kind={kind} />
              </g>
            )
          })}
        </g>
      )}

      <ellipse cx={600} cy={GROUND + 2} rx={44} ry={7} fill="rgba(42,24,28,.3)" />
      <g transform={`translate(600 ${GROUND}) scale(${BOY_SCALE})`}>
        <BoyArt running={false} jumping={false} stumbling={false} celebrating />
      </g>
    </g>
  )
}
