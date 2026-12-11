/**
 * The Shabbat runner's hand-drawn cast, in the same warm storybook register
 * as the other games.
 *
 * Three drawings, each in its own local coordinate space:
 *  - BoyArt, a right-facing runner in profile, feet on y=0.
 *  - ObstacleArt, grounded at y=0, for the four distractions in the road.
 *  - RewardArt, centred on the origin, for the four Shabbat treasures.
 *
 * The boy exposes stable limb and pose class names so the game stylesheet can
 * animate him; nothing here depends on a stylesheet to draw correctly.
 */

import { memo, type SVGProps } from 'react'
import type { ObstacleKind, RewardKind } from './model'

const INK = '#3b2517'
const SKIN = '#e8b088'
const SKIN_SHADE = '#cf8f63'
const HAIR = '#4b3324'
const SHIRT = '#f7f5ef'
const SHIRT_SHADE = '#d8d2c4'
const TROUSERS = '#2f2c29'
const TROUSERS_SHADE = '#201e1c'
const KIPPAH = '#3f5d8c'
const CREAM = '#f6e6c4'
const SHOE = '#6b4126'
const SHOE_FAR = '#523320'
const SOLE = '#3a2819'

const ink = {
  stroke: INK,
  strokeLinejoin: 'round' as const,
  strokeLinecap: 'round' as const,
}

type ClassName = string | false | null | undefined

function cx(...parts: ClassName[]) {
  return parts.filter(Boolean).join(' ')
}

let artSerial = 0

/** A fresh prefix per mounted item, so repeated art never shares gradient ids. */
function artId(kind: string) {
  artSerial += 1
  return `sh-${kind}-${artSerial}`
}

/* ------------------------------------------------------------------ boy -- */

export interface BoyArtProps extends SVGProps<SVGGElement> {
  running?: boolean
  jumping?: boolean
  stumbling?: boolean
  celebrating?: boolean
}

function Leg({
  side,
  x,
  angle,
  knee,
  crouch,
}: {
  side: 'left' | 'right'
  x: number
  angle: number
  knee: number
  crouch: number
}) {
  const far = side === 'left'
  const cloth = far ? TROUSERS_SHADE : TROUSERS
  const seam = far ? '#57534e' : '#6b6560'
  return (
    <g transform={`translate(${x} ${-72 + crouch})`}>
      <g className={`sh-boy__leg-${side}`} transform={`rotate(${angle})`}>
        {/* keeps the CSS fill-box pivot on the hip while the toe reaches forward */}
        <rect x={-52} y={-7} width={104} height={0.01} fill="none" />
        {/* trouser thigh, cut in profile */}
        <path
          d="M-7.2,0 C-9.4,9 -9.3,21 -6.4,32.5 L5.4,32.5 C7.6,21 7.8,9 6.2,0 Z"
          fill={cloth}
          {...ink}
          strokeWidth={2.3}
        />
        <path
          d="M-4.4,3 C-5.8,11 -5.8,21 -4.2,29"
          stroke={seam}
          strokeWidth={2}
          opacity={0.5}
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M-6.4,31.5 C-3.2,33.4 2.4,33.6 5.4,31.5"
          stroke={TROUSERS_SHADE}
          strokeWidth={2.1}
          fill="none"
          strokeLinecap="round"
          opacity={0.85}
        />
        <g transform={`translate(0 34) rotate(${knee})`}>
          {/* trouser shin */}
          <path
            d="M-5.8,0 C-7.2,7 -7,15 -5.4,24 L5.8,24 C7.2,15 7.4,7 6.2,0 Z"
            fill={cloth}
            {...ink}
            strokeWidth={2.3}
          />
          <path
            d="M-3.6,2 C-4.8,8 -4.8,15 -3.6,21"
            stroke={seam}
            strokeWidth={1.8}
            opacity={0.5}
            fill="none"
            strokeLinecap="round"
          />
          <path d="M-5.4,22.5 C-2.4,24.2 2.6,24.2 5.8,22.5" stroke={TROUSERS_SHADE} strokeWidth={1.9} fill="none" strokeLinecap="round" opacity={0.7} />
          {/* trainer in profile, toe pointing right; the sole lands on y=0 */}
          <g transform="translate(0 4)">
            <path
              d="M-6.8,17 C-10,18.8 -11.4,22.4 -10.6,26.4 C-9.8,30.2 -3.6,32.2 4.6,32.2 L14.2,32.2 C19.6,32.2 22,30.4 22,27.2 C22,24.3 18.8,22.7 14.4,21.9 L7.2,20.6 C4.2,20 2.2,18.5 1.2,16.4 Z"
              fill={far ? SHOE_FAR : SHOE}
              {...ink}
              strokeWidth={2.3}
            />
            <path
              d="M-10.7,26.4 C-3.4,30.2 10.4,30.2 21.8,26.8 C21.4,31.4 15.2,34 6.6,34 C-1.6,34 -9.2,31.4 -10.7,26.4 Z"
              fill={SOLE}
            />
            <path
              d="M-9.4,27.7 C-2.8,31 10.6,30.8 21,27.8"
              stroke={far ? '#8a6448' : '#c59a70'}
              strokeWidth={1.5}
              fill="none"
              strokeLinecap="round"
              opacity={0.7}
            />
            <path
              d="M0.8,19.6 C6.6,20.6 12.8,22 17.6,24.2"
              stroke="#9a6a42"
              strokeWidth={1.8}
              fill="none"
              strokeLinecap="round"
              opacity={far ? 0.4 : 0.65}
            />
            {!far && (
              <>
                <path
                  d="M3.6,21.4 L8.8,20.2 M8,24.2 L12.8,22.9"
                  stroke="#e0c29a"
                  strokeWidth={1.3}
                  fill="none"
                  strokeLinecap="round"
                  opacity={0.55}
                />
                <path
                  d="M-7.8,24.8 C-3.6,26.2 -3.2,26.4 0.4,26.7"
                  stroke="#e0c29a"
                  strokeWidth={1.2}
                  fill="none"
                  strokeLinecap="round"
                  opacity={0.32}
                />
              </>
            )}
          </g>
        </g>
      </g>
    </g>
  )
}

function Arm({
  side,
  x,
  angle,
  elbow = 0,
}: {
  side: 'left' | 'right'
  x: number
  angle: number
  elbow?: number
}) {
  const far = side === 'left'
  const sleeve = 'M0,-1 C1.2,5 1.8,13 1.6,21'
  const forearm = 'M1.6,21 C1.8,26 1.7,31 1.5,35'
  const sleeveFill = far ? SHIRT_SHADE : SHIRT
  return (
    <g transform={`translate(${x} -121)`}>
      <g className={`sh-boy__arm-${side}`} transform={`rotate(${angle})`}>
        {/* keeps the CSS fill-box pivot on the shoulder */}
        <rect x={-30} y={0} width={60} height={0.01} fill="none" />
        <path d={sleeve} stroke={INK} strokeWidth={12.8} strokeLinecap="round" fill="none" />
        <path d={sleeve} stroke={sleeveFill} strokeWidth={10.8} strokeLinecap="round" fill="none" />
        <path
          d="M-2.4,1 C-1,7 -0.6,14 -0.8,19.5"
          stroke={far ? '#e6e1d5' : '#ffffff'}
          strokeWidth={1.8}
          fill="none"
          strokeLinecap="round"
          opacity={0.45}
        />
        {/* the shoulder patch hides the sleeve cap and stitches it to the shirt */}
        <circle cx={0} cy={0} r={7} fill={sleeveFill} />
        <path
          d="M-6.1,2.8 C-3,6.4 2.8,6.4 6,2.8"
          stroke={SHIRT_SHADE}
          strokeWidth={1.5}
          fill="none"
          strokeLinecap="round"
          opacity={0.55}
        />
        <path
          d="M-3.8,19.4 C-1,21 3.8,21.4 6.4,20"
          stroke={far ? '#bdb6a7' : SHIRT_SHADE}
          strokeWidth={2}
          fill="none"
          strokeLinecap="round"
          opacity={0.55}
        />
        <g transform={`rotate(${elbow} 1.6 21)`}>
          <path d={forearm} stroke={INK} strokeWidth={9} strokeLinecap="round" fill="none" />
          <path
            d={forearm}
            stroke={far ? '#d69a6f' : SKIN}
            strokeWidth={7.2}
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M-0.6,23 C-0.4,27 -0.4,31 -0.5,33.6"
            stroke={SKIN_SHADE}
            strokeWidth={1.4}
            fill="none"
            strokeLinecap="round"
            opacity={0.4}
          />
          <circle
            cx={1.5}
            cy={38.2}
            r={4.9}
            fill={far ? '#d69a6f' : SKIN}
            {...ink}
            strokeWidth={2.2}
          />
          <path
            d="M3.8,35.6 C5.6,35.4 6.7,36.6 6.4,38 C6.1,39.2 4.8,39.4 3.6,38.8"
            fill={far ? '#d69a6f' : SKIN}
            {...ink}
            strokeWidth={1.7}
          />
          <path
            d="M0.2,37.2 C1.2,36.2 2.8,36.2 3.9,37.1"
            stroke={SKIN_SHADE}
            strokeWidth={1.3}
            fill="none"
            strokeLinecap="round"
            opacity={0.7}
          />
        </g>
      </g>
    </g>
  )
}

export const BoyArt = memo(function BoyArt({
  running = false,
  jumping = false,
  stumbling = false,
  celebrating = false,
  className,
  children,
  ...rest
}: BoyArtProps) {
  let lean = 0
  let legLeft = -2
  let legRight = 3
  let kneeLeft = 4
  let kneeRight = 0
  let armLeft = 8
  let armRight = -7
  let elbowLeft = 18
  let elbowRight = -16
  let crouch = 0

  if (celebrating) {
    legLeft = 14
    legRight = -10
    kneeLeft = 2
    kneeRight = 5
    armLeft = 150
    armRight = -150
    elbowLeft = 0
    elbowRight = 0
    lean = -3
    crouch = 1
  } else if (stumbling) {
    legLeft = 26
    legRight = -24
    kneeLeft = 18
    kneeRight = 16
    armLeft = 62
    armRight = -72
    elbowLeft = 22
    elbowRight = -28
    lean = 15
    crouch = 3
  } else if (jumping) {
    legLeft = -12
    legRight = -48
    kneeLeft = 95
    kneeRight = 100
    armLeft = 58
    armRight = -55
    elbowLeft = 18
    elbowRight = -30
    lean = 6
  } else if (running) {
    legLeft = 20
    legRight = -19
    kneeLeft = 52
    kneeRight = 8
    armLeft = 34
    armRight = -18
    elbowLeft = 58
    elbowRight = -78
    lean = 8
    crouch = 2
  }

  return (
    <g
      {...rest}
      className={cx(
        'sh-boy',
        running && 'sh-boy--running',
        jumping && 'sh-boy--jumping',
        stumbling && 'sh-boy--stumbling',
        celebrating && 'sh-boy--celebrating',
        className,
      )}
    >
      <Leg side="left" x={-5} angle={legLeft} knee={kneeLeft} crouch={crouch} />
      <Leg side="right" x={4} angle={legRight} knee={kneeRight} crouch={crouch} />

      <g transform={`translate(0 ${crouch}) rotate(${lean} 0 -72)`}>
        {/* far arm, swinging behind the body */}
        <Arm side="left" x={-7} angle={armLeft} elbow={elbowLeft} />

        {/* shirt, seen in profile: a broad chest and a tapered hem */}
        <path
          d="M-2.5,-132.5 C1,-134.5 7,-133.8 10.4,-130 C13.6,-126.4 15,-119.5 15.2,-111.5 C15.4,-101 14.3,-90 12.7,-80 C12,-75 10.8,-72.3 8,-71.4 C3,-70 -4,-70 -8.6,-71.4 C-11.6,-72.4 -12.9,-76 -13.5,-82 C-14.5,-92.5 -14.2,-104.5 -12.7,-114.5 C-11.7,-121.5 -9.3,-128.5 -5.8,-131.8 C-4.6,-132.8 -3.5,-133 -2.5,-132.5 Z"
          fill={SHIRT}
          {...ink}
          strokeWidth={2.5}
        />
        <path
          d="M-12.6,-117 C-13.6,-104 -13.8,-91 -12.5,-80 C-12.1,-76 -11.3,-73.3 -9.8,-72 L-8.6,-71.4 C-11.6,-72.4 -12.9,-76 -13.5,-82 C-14.5,-92.5 -14.2,-104.5 -12.7,-114.5 Z"
          fill="#000"
          opacity={0.08}
        />
        <path
          d="M11.6,-127 C13.8,-121 14.6,-112 14.6,-103"
          stroke="#ffffff"
          strokeWidth={1.8}
          fill="none"
          strokeLinecap="round"
          opacity={0.6}
        />
        <path
          d="M7.6,-118 C6.4,-110 5.8,-102 6,-94"
          stroke={SHIRT_SHADE}
          strokeWidth={1.6}
          fill="none"
          strokeLinecap="round"
          opacity={0.3}
        />
        <path
          d="M-9.8,-77 C-4,-74.4 3.2,-74.2 10,-76.4"
          stroke={SHIRT_SHADE}
          strokeWidth={1.7}
          fill="none"
          strokeLinecap="round"
          opacity={0.35}
        />
        <path
          d="M-8.6,-71.4 C-3,-70 4,-70 8,-71.4"
          stroke="#ffffff"
          strokeWidth={1.3}
          fill="none"
          strokeLinecap="round"
          opacity={0.4}
        />

        {/* near arm, in front of the shirt */}
        <Arm side="right" x={7} angle={armRight} elbow={elbowRight} />

        {/* neck, rising out of the collar */}
        <path
          d="M-0.9,-138.4 C-0.2,-134.2 0.4,-130.2 0.8,-126.2 L7.2,-126.2 C7.6,-130.2 7.5,-134.6 7.1,-138.6 Z"
          fill={SKIN}
          {...ink}
          strokeWidth={2.1}
        />
        <path
          d="M1.3,-135.8 C1.9,-132.6 2.1,-129.4 2,-126.8"
          stroke={SKIN_SHADE}
          strokeWidth={1.4}
          fill="none"
          strokeLinecap="round"
          opacity={0.5}
        />

        {/* collar, resting over the shoulder seam */}
        <path
          d="M-5.4,-126.4 C-1.8,-128.2 3.2,-127.6 7.4,-124.6 L10.8,-121.2 C5.8,-118.8 0.4,-119.6 -3.2,-122.8 Z"
          fill={CREAM}
          {...ink}
          strokeWidth={1.6}
        />
        <path
          d="M9.8,-121.8 L12.4,-118.6 L8.8,-119.2 Z"
          fill={CREAM}
          {...ink}
          strokeWidth={1.4}
        />
        <path
          d="M-4.8,-122.4 C0,-120.4 5.6,-119.8 10.2,-121.8"
          stroke="#d9c39a"
          strokeWidth={1.2}
          fill="none"
          strokeLinecap="round"
          opacity={0.7}
        />

        {/* tzitzit at the front and back corners of the hem */}
        {[
          { x: 8.8, out: 1 },
          { x: -9, out: -1 },
        ].map(({ x, out }) => (
          <g key={x}>
            <path
              d={`M${x - 2.3},-74.2 L${x + 2.2},-74.2 L${x + 1.9},-70.6 L${x - 1.9},-70.6 Z`}
              fill={CREAM}
              {...ink}
              strokeWidth={1.2}
            />
            <circle cx={x} cy={-70.8} r={1.25} fill={CREAM} stroke={INK} strokeWidth={0.7} />
            {[0, 1, 2, 3].map((i) => {
              const sx = x - 1.35 + i * 0.9
              const sway = out * (1.1 + i * 0.5)
              const end = -57.5 - (i % 2) * 1.6
              return (
                <g key={i}>
                  <path
                    d={`M${sx},-70.4 C${sx + sway * 0.25},-66.8 ${sx + sway * 0.7},-62.4 ${sx + sway},${end}`}
                    stroke="#b89a6d"
                    strokeWidth={2.1}
                    fill="none"
                    strokeLinecap="round"
                    opacity={0.35}
                  />
                  <path
                    d={`M${sx},-70.4 C${sx + sway * 0.25},-66.8 ${sx + sway * 0.7},-62.4 ${sx + sway},${end}`}
                    stroke={CREAM}
                    strokeWidth={1.2}
                    fill="none"
                    strokeLinecap="round"
                  />
                  <circle cx={sx + sway} cy={end} r={0.85} fill={CREAM} stroke="#b89a6d" strokeWidth={0.5} />
                </g>
              )
            })}
          </g>
        ))}

        {/* head in right-facing profile */}
        <path
          d="M-9.2,-154.5 C-9.6,-161.6 -3.6,-167.4 3.4,-167.2 C10.2,-167 14.8,-162.2 15.8,-155.4 C16.2,-152.2 15.6,-149.4 14.2,-147.6 C17.6,-145.8 21.4,-143.7 21.2,-141.1 C21,-138.8 18.9,-138 16.5,-138.5 C16.2,-137 16.8,-135.6 16.2,-134.2 C15.6,-132.6 13.9,-132 12.3,-132.5 C11,-130.7 8.2,-130 6,-131.2 C3,-129.9 0.2,-131.4 -1.1,-133.8 C-3.8,-134.8 -6.2,-137.2 -7.6,-140.2 C-9.2,-144.8 -9.8,-150.3 -9.2,-154.5 Z"
          fill={SKIN}
          {...ink}
          strokeWidth={2.4}
        />
        <path
          d="M15.8,-147.2 C16.8,-145 17.5,-143.1 17.7,-141.1"
          stroke={SKIN_SHADE}
          strokeWidth={1.2}
          fill="none"
          strokeLinecap="round"
          opacity={0.35}
        />
        <path
          d="M17.2,-139.8 C18.4,-139.4 19.8,-139.8 20.6,-140.6"
          stroke={SKIN_SHADE}
          strokeWidth={1.1}
          fill="none"
          strokeLinecap="round"
          opacity={0.75}
        />
        <ellipse cx={10.8} cy={-141.4} rx={2.6} ry={1.4} fill={SKIN_SHADE} opacity={0.28} />
        <path
          d="M12.2,-136.2 C13.6,-135.2 15.2,-135.3 16.1,-136"
          stroke={INK}
          strokeWidth={1.4}
          fill="none"
          strokeLinecap="round"
        />

        {/* hair, swept back from the forehead */}
        <path
          d="M13.9,-159 C12.8,-164.2 8.2,-167.6 1.6,-167.8 C-4.8,-168 -10.2,-164.2 -11.4,-158 C-12.2,-153.6 -12.1,-149.2 -11,-145.2 C-10.4,-143 -9.4,-140.9 -8.1,-139.3 C-7,-138 -5.4,-137.5 -4.5,-138.7 C-3.7,-140 -4.8,-141.2 -5.5,-143 C-6.7,-145.6 -7.1,-148.2 -6.3,-150.8 C-5.2,-154 -2.6,-156.3 0.9,-157.3 C5.1,-158.5 9.8,-158.3 13.9,-159 Z"
          fill={HAIR}
          {...ink}
          strokeWidth={2.1}
        />
        <path
          d="M-8.9,-156.5 C-6.2,-160.2 -2.4,-162.2 2.2,-162.6"
          stroke="#6b4a33"
          strokeWidth={1.8}
          fill="none"
          strokeLinecap="round"
          opacity={0.7}
        />
        <path
          d="M-8.2,-146.8 C-7.4,-149.2 -6.2,-151.2 -4.8,-152.8"
          stroke="#6b4a33"
          strokeWidth={1.5}
          fill="none"
          strokeLinecap="round"
          opacity={0.55}
        />
        {/* ear, sitting in front of the hair */}
        <path
          d="M-5.3,-148.2 C-3.4,-149.5 -0.9,-148.6 -0.3,-146.2 C0.3,-143.8 -1,-141.4 -3.2,-141.1 C-5,-140.9 -6.1,-142.2 -5.9,-144 C-5.7,-145.4 -5.7,-146.8 -5.3,-148.2 Z"
          fill={SKIN}
          {...ink}
          strokeWidth={2.1}
        />
        <path
          d="M-4.4,-146.8 C-3.2,-147.2 -2.4,-146.3 -2.5,-145 C-2.6,-143.8 -3.6,-143.2 -4.6,-143.6"
          stroke={SKIN_SHADE}
          strokeWidth={1.3}
          fill="none"
          strokeLinecap="round"
          opacity={0.8}
        />

        {/* eye, brow and a small smile */}
        <ellipse cx={9.6} cy={-150.8} rx={2.3} ry={2.5} fill="#fff8ec" {...ink} strokeWidth={1.4} />
        <circle cx={10.1} cy={-150.6} r={1.15} fill={INK} />
        <circle cx={9.7} cy={-151.2} r={0.4} fill={CREAM} />
        <path
          d="M7.2,-151.4 C8.4,-153.1 11.1,-153.3 12.4,-151.6"
          stroke={INK}
          strokeWidth={1.05}
          fill="none"
          strokeLinecap="round"
          opacity={0.7}
        />
        <path
          d="M6.6,-155.2 C8.6,-156.6 11.6,-156.4 13.4,-154.8"
          stroke={HAIR}
          strokeWidth={1.9}
          fill="none"
          strokeLinecap="round"
        />

        {/* kippah, resting on the crown */}
        <path
          d="M-8.2,-160.6 C-8.6,-166.8 -1.8,-170 4.8,-169.7 C10,-169.4 12.9,-166.4 11.5,-162.7 C10.4,-159.9 6.2,-159 1.4,-159 C-2.8,-159 -6.8,-159.2 -8.2,-160.6 Z"
          fill={KIPPAH}
          {...ink}
          strokeWidth={2.2}
        />
        <path
          d="M-8.2,-160.4 C-3.2,-158.4 4.8,-158.8 10.8,-161.8"
          stroke="#2b3f63"
          strokeWidth={1.7}
          fill="none"
          strokeLinecap="round"
          opacity={0.9}
        />
        <path
          d="M-5.6,-164.8 C-2.6,-167.2 1.6,-168 5.6,-167.4"
          stroke="#7d9cc9"
          strokeWidth={1.8}
          fill="none"
          strokeLinecap="round"
          opacity={0.5}
        />
        {[
          [-3, -164.5],
          [0.5, -166.2],
          [4.5, -165.4],
        ].map(([dx, dy]) => (
          <circle key={`${dx}-${dy}`} cx={dx} cy={dy} r={0.85} fill={CREAM} opacity={0.6} />
        ))}
      </g>

      {children}
    </g>
  )
})

/* ------------------------------------------------------------- obstacles -- */

export interface ObstacleArtProps extends SVGProps<SVGGElement> {
  kind: ObstacleKind
}

export const ObstacleArt = memo(function ObstacleArt({ kind, className, children, ...rest }: ObstacleArtProps) {
  const gid = artId(`obstacle-${kind}`)
  return (
    <g {...rest} className={cx('sh-obstacle', `sh-obstacle--${kind}`, className)}>
      {kind === 'phone' && <PhoneArt gid={gid} />}
      {kind === 'wallet' && <WalletArt gid={gid} />}
      {kind === 'laptop' && <LaptopArt gid={gid} />}
      {kind === 'car' && <CarArt gid={gid} />}
      {children}
    </g>
  )
})

function PhoneArt({ gid }: { gid: string }) {
  return (
    <>
      <ellipse cx={0} cy={6} rx={32} ry={5} fill="rgba(0,0,0,.22)" />
      <g transform="rotate(-6 0 -45)">
        <defs>
          <linearGradient id={`${gid}-body`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#5b6d78" />
            <stop offset="45%" stopColor="#35454f" />
            <stop offset="100%" stopColor="#202a31" />
          </linearGradient>
          <radialGradient id={`${gid}-lens`} cx="38%" cy="34%" r="70%">
            <stop offset="0%" stopColor="#a9c0cc" />
            <stop offset="55%" stopColor="#465a66" />
            <stop offset="100%" stopColor="#1a242a" />
          </radialGradient>
        </defs>
        <rect
          x={-26}
          y={-94}
          width={52}
          height={94}
          rx={10}
          fill={`url(#${gid}-body)`}
          {...ink}
          strokeWidth={2.6}
        />
        <rect
          x={-21.5}
          y={-89}
          width={43}
          height={84}
          rx={7}
          fill="none"
          stroke="#141d23"
          strokeWidth={1.6}
          opacity={0.85}
        />
        <path d="M-20,-1 L-4,-88 L8,-88 L-8,-1 Z" fill="#fff" opacity={0.055} />
        {/* camera island, so the back clearly reads as a phone */}
        <rect x={-17} y={-85} width={27} height={27} rx={7} fill="#26333b" {...ink} strokeWidth={2} />
        <circle cx={-10.5} cy={-75.5} r={5.4} fill="#0f1519" {...ink} strokeWidth={1.6} />
        <circle cx={-10.5} cy={-75.5} r={2.7} fill={`url(#${gid}-lens)`} />
        <circle cx={-1} cy={-75.5} r={4.3} fill="#0f1519" {...ink} strokeWidth={1.5} />
        <circle cx={-1} cy={-75.5} r={2.1} fill={`url(#${gid}-lens)`} />
        <circle cx={6.5} cy={-78} r={1.7} fill="#d9c28c" opacity={0.85} />
        <rect x={26} y={-72} width={3.2} height={13} rx={1.6} fill="#1d272d" {...ink} strokeWidth={1.3} />
        <path
          d="M-14,-13 C-8,-15 8,-15 14,-13"
          stroke="#7b909b"
          strokeWidth={1.4}
          opacity={0.35}
          fill="none"
          strokeLinecap="round"
        />
        <path d="M-6,-8 C-2,-9 2,-9 6,-8" stroke="#0f1519" strokeWidth={1.5} opacity={0.4} fill="none" strokeLinecap="round" />
      </g>
    </>
  )
}

function WalletArt({ gid }: { gid: string }) {
  return (
    <>
      <ellipse cx={0} cy={5} rx={41} ry={5.5} fill="rgba(0,0,0,.22)" />
      <g transform="translate(0 4) rotate(-4 0 -25)">
        <defs>
          <linearGradient id={`${gid}-leather`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#a06b3f" />
            <stop offset="48%" stopColor="#82532f" />
            <stop offset="100%" stopColor="#5d3a20" />
          </linearGradient>
        </defs>
        <rect
          x={-38}
          y={-52}
          width={76}
          height={46}
          rx={9}
          fill={`url(#${gid}-leather)`}
          {...ink}
          strokeWidth={2.6}
        />
        <path d="M0,-50 V-8" stroke="#4a2c18" strokeWidth={2.2} opacity={0.75} />
        <path d="M-31,-50 C-16,-55 16,-55 31,-50" stroke="#c08a56" strokeWidth={1.8} opacity={0.45} fill="none" />
        <rect
          x={-32.5}
          y={-46.5}
          width={65}
          height={35}
          rx={5.5}
          fill="none"
          stroke="#efd3a2"
          strokeWidth={1.6}
          strokeDasharray="4 4"
          opacity={0.7}
        />
        <path d="M-35,-10 C-20,-6 20,-6 35,-10" stroke="#3f2715" strokeWidth={2.6} opacity={0.4} fill="none" />
        <g transform="translate(22 -39) rotate(6)">
          <rect x={-10} y={-5} width={20} height={10} rx={3} fill="#57351d" {...ink} strokeWidth={1.9} />
          <circle cx={1} cy={0} r={2.5} fill="#e8c47a" {...ink} strokeWidth={1.2} />
        </g>
        <path d="M-22,-38 C-18,-40 -13,-40 -10,-38" stroke="#c08a56" strokeWidth={1.5} opacity={0.35} fill="none" strokeLinecap="round" />
        <path d="M-25,-20 L-18,-24" stroke="#4a2c18" strokeWidth={1.4} opacity={0.4} strokeLinecap="round" />
      </g>
    </>
  )
}

function LaptopArt({ gid }: { gid: string }) {
  return (
    <>
      <ellipse cx={0} cy={4} rx={50} ry={6} fill="rgba(0,0,0,.22)" />
      <defs>
        <linearGradient id={`${gid}-lid`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#60717c" />
          <stop offset="55%" stopColor="#3f4d56" />
          <stop offset="100%" stopColor="#2b363d" />
        </linearGradient>
        <linearGradient id={`${gid}-deck`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#9aa4ab" />
          <stop offset="100%" stopColor="#6f7a82" />
        </linearGradient>
      </defs>

      {/* the lid, leaning away, with its outer back toward us */}
      <path
        d="M-36,-28 L-30,-85 C-30,-88 -27,-89 0,-89 C27,-89 30,-88 30,-85 L36,-28 Z"
        fill={`url(#${gid}-lid)`}
        {...ink}
        strokeWidth={2.6}
      />
      <path d="M-31,-34 L-26,-82 H26 L31,-34 Z" fill="none" stroke="#2b353c" strokeWidth={1.8} opacity={0.8} />
      <path d="M-23,-80 L-11,-80 L1,-36 L-15,-36 Z" fill="#fff" opacity={0.05} />
      <circle cx={0} cy={-58} r={4.6} fill="none" stroke="#8494a0" strokeWidth={1.5} opacity={0.55} />
      <circle cx={0} cy={-58} r={1.4} fill="#8494a0" opacity={0.5} />

      {/* hinges */}
      <rect x={-31} y={-32} width={13} height={5} rx={2.5} fill="#39444b" stroke={INK} strokeWidth={1.4} />
      <rect x={18} y={-32} width={13} height={5} rx={2.5} fill="#39444b" stroke={INK} strokeWidth={1.4} />

      {/* base: the keyboard deck is just visible from above */}
      <path d="M-52,-8 H52 L47,0 H-47 Z" fill="#4b565e" {...ink} strokeWidth={2.2} />
      <path d="M-46,-8 L-36,-28 H36 L46,-8 Z" fill={`url(#${gid}-deck)`} {...ink} strokeWidth={2.4} />
      <path d="M-38,-10 L-31.5,-25 H31.5 L38,-10 Z" fill="#454f57" stroke="#2f383e" strokeWidth={1.4} />
      {Array.from({ length: 4 }, (_, row) => {
        const y = -14 - row * 2.5
        const half = 33.5 - row * 1.8
        return Array.from({ length: 9 }, (_, i) => {
          const x = -half + (i * 2 * half) / 8
          return (
            <line
              key={`${row}-${i}`}
              x1={x - 1.7}
              y1={y}
              x2={x + 1.7}
              y2={y}
              stroke="#aab4bb"
              strokeWidth={1.5}
              strokeLinecap="round"
              opacity={0.9}
            />
          )
        })
      })}
      <path d="M-11,-9.4 L11,-9.4 L8,-12.6 L-8,-12.6 Z" fill="#5a646c" stroke="#333c42" strokeWidth={1.2} />
      <path d="M-50,-7.5 H50" stroke="#d3d9dd" strokeWidth={1.4} opacity={0.4} />
    </>
  )
}

function CarArt({ gid }: { gid: string }) {
  return (
    <>
      <ellipse cx={0} cy={8} rx={95} ry={8} fill="rgba(0,0,0,.24)" />
      <defs>
        <linearGradient id={`${gid}-body`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8aa9b9" />
          <stop offset="45%" stopColor="#5f8296" />
          <stop offset="100%" stopColor="#3f6073" />
        </linearGradient>
        <linearGradient id={`${gid}-glass`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#435b69" />
          <stop offset="55%" stopColor="#2b3f4b" />
          <stop offset="100%" stopColor="#23343e" />
        </linearGradient>
        <linearGradient id={`${gid}-tail`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ff9a78" />
          <stop offset="55%" stopColor="#e85b48" />
          <stop offset="100%" stopColor="#b62e2c" />
        </linearGradient>
      </defs>

      {/* tyres, just peeking below the bumper */}
      {[-62, 62].map((x) => (
        <g key={x}>
          <rect x={x - 14} y={-27} width={28} height={27} rx={9} fill="#263238" stroke={INK} strokeWidth={2.2} />
          <rect x={x - 8.5} y={-20} width={17} height={14} rx={5} fill="#5c676f" stroke="#2e373d" strokeWidth={1.4} />
        </g>
      ))}

      {/* rear body */}
      <path
        d="M-80,-22 C-82,-46 -72,-64 -56,-68 L-42,-94 C-36,-104 -20,-106 0,-106 C20,-106 36,-104 42,-94 L56,-68 C72,-64 82,-46 80,-22 C80,-12 72,-8 62,-8 H-62 C-72,-8 -80,-12 -80,-22 Z"
        fill={`url(#${gid}-body)`}
        {...ink}
        strokeWidth={2.8}
      />
      <path
        d="M-56,-68 C-30,-73 30,-73 56,-68"
        stroke="#a9c2cf"
        strokeWidth={2.4}
        fill="none"
        opacity={0.55}
        strokeLinecap="round"
      />

      {/* rear window */}
      <path
        d="M-33,-93 C-27,-100 -14,-102 0,-102 C14,-102 27,-100 33,-93 L38,-72 H-38 Z"
        fill={`url(#${gid}-glass)`}
        {...ink}
        strokeWidth={2.4}
      />
      <path d="M-25,-96 L-13,-96 L-2,-76 L-19,-76 Z" fill="#cfe3ec" opacity={0.14} />
      <path d="M10,-99 L16,-99 L26,-78 L18,-78 Z" fill="#cfe3ec" opacity={0.08} />

      {/* trunk seam and handle */}
      <path d="M-60,-47 C-30,-51 30,-51 60,-47" stroke="#2f4b5b" strokeWidth={2.1} fill="none" opacity={0.7} />
      <rect x={-11} y={-41} width={22} height={4} rx={2} fill="#2f4b5b" opacity={0.8} />
      <path d="M-63,-30 C-31,-33 31,-33 63,-30" stroke="#7f9dac" strokeWidth={1.6} fill="none" opacity={0.4} />

      {/* tail lights */}
      {[-70, 46].map((x) => (
        <g key={x}>
          <rect x={x} y={-55} width={24} height={17} rx={5} fill={`url(#${gid}-tail)`} {...ink} strokeWidth={2.2} />
          <rect x={x + 4} y={-50} width={16} height={4.5} rx={2.2} fill="#ffd3b8" opacity={0.75} />
        </g>
      ))}

      {/* bumper, blank plate, exhaust */}
      <rect x={-65} y={-16} width={130} height={9} rx={4.5} fill="#3f4d56" {...ink} strokeWidth={2} />
      <rect x={-16} y={-31} width={32} height={13} rx={3} fill="#e8e0c8" {...ink} strokeWidth={1.8} />
      <circle cx={-11} cy={-24.5} r={1.1} fill="#7a6a4e" />
      <circle cx={11} cy={-24.5} r={1.1} fill="#7a6a4e" />
      <rect x={-76} y={-5} width={13} height={5} rx={2.5} fill="#6b7378" {...ink} strokeWidth={1.5} />
      <path d="M-68,-4 C-42,-1 42,-1 68,-4" stroke="#2f4b5b" strokeWidth={1.6} fill="none" opacity={0.35} />
    </>
  )
}

/* --------------------------------------------------------------- rewards -- */

export interface RewardArtProps extends SVGProps<SVGGElement> {
  kind: RewardKind
}

export const RewardArt = memo(function RewardArt({ kind, className, children, ...rest }: RewardArtProps) {
  const gid = artId(`reward-${kind}`)
  return (
    <g {...rest} className={cx('sh-reward', `sh-reward--${kind}`, className)}>
      {kind === 'siddur' && <SiddurArt gid={gid} />}
      {kind === 'candles' && <CandlesArt gid={gid} />}
      {kind === 'challah' && <ChallahArt gid={gid} />}
      {kind === 'kiddush' && <KiddushArt gid={gid} />}
      {children}
    </g>
  )
})

function SiddurArt({ gid }: { gid: string }) {
  return (
    <>
      <defs>
        <linearGradient id={`${gid}-cover`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#5175ba" />
          <stop offset="48%" stopColor="#33508f" />
          <stop offset="100%" stopColor="#1e3061" />
        </linearGradient>
        <linearGradient id={`${gid}-pages`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fbf1d8" />
          <stop offset="100%" stopColor="#e6d3aa" />
        </linearGradient>
      </defs>
      <ellipse cx={5} cy={49} rx={30} ry={4.5} fill="rgba(0,0,0,.16)" />
      <g transform="rotate(-6)">
        {/* page block, peeking out on the right and bottom */}
        <rect
          x={-30}
          y={-38}
          width={68}
          height={84}
          rx={5}
          fill={`url(#${gid}-pages)`}
          {...ink}
          strokeWidth={2.2}
        />
        {[29, 32, 35].map((x) => (
          <path key={x} d={`M${x},-33 V40`} stroke="#c9b58b" strokeWidth={1.1} opacity={0.8} />
        ))}
        <path d="M-26,43 H34" stroke="#c9b58b" strokeWidth={1.1} opacity={0.75} />

        {/* cover */}
        <rect
          x={-38}
          y={-46}
          width={64}
          height={86}
          rx={7}
          fill={`url(#${gid}-cover)`}
          {...ink}
          strokeWidth={2.6}
        />
        <rect x={-38} y={-46} width={10} height={86} rx={5} fill="#1c2c58" stroke={INK} strokeWidth={2.2} />
        <path d="M-38,-31 H-28 M-38,29 H-28" stroke="#e7c86a" strokeWidth={3} strokeLinecap="round" />
        <rect
          x={-24}
          y={-37}
          width={44}
          height={68}
          rx={3}
          fill="none"
          stroke="#e7c86a"
          strokeWidth={2.1}
          opacity={0.9}
        />
        {[
          'M0,-18 L-15.6,9 H15.6 Z',
          'M0,14 L-15.6,-11 H15.6 Z',
        ].map((d) => (
          <path key={d} d={d} fill="#f3d98a" fillOpacity={0.14} stroke="#eccb72" strokeWidth={2.2} strokeLinejoin="round" />
        ))}
        <circle cx={0} cy={-2} r={1.4} fill="#f3d98a" opacity={0.8} />
        {/* a soft highlight along the spine */}
        <path d="M-26,-40 L-26,34" stroke="#8fa9d8" strokeWidth={1.8} opacity={0.35} strokeLinecap="round" />
        {/* ribbon marker */}
        <path d="M10,40 L20,40 L19,55 L15,51 L11,55 Z" fill="#8f3b3b" {...ink} strokeWidth={1.9} />
      </g>
    </>
  )
}

function CandlesArt({ gid }: { gid: string }) {
  const xs = [-18, 18]
  return (
    <>
      <defs>
        <linearGradient id={`${gid}-brass`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffe08a" />
          <stop offset="45%" stopColor="#d9a441" />
          <stop offset="100%" stopColor="#9a6520" />
        </linearGradient>
        <linearGradient id={`${gid}-wax`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#fffaf0" />
          <stop offset="55%" stopColor="#f6ecd6" />
          <stop offset="100%" stopColor="#dfcfae" />
        </linearGradient>
        <radialGradient id={`${gid}-flame`} cx="50%" cy="70%" r="60%">
          <stop offset="0%" stopColor="#fff8d0" />
          <stop offset="45%" stopColor="#ffd25c" />
          <stop offset="100%" stopColor="#f2751c" />
        </radialGradient>
        <radialGradient id={`${gid}-flameGlow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffe6a0" stopOpacity={0.9} />
          <stop offset="55%" stopColor="#ffd05c" stopOpacity={0.35} />
          <stop offset="100%" stopColor="#ffb62e" stopOpacity={0} />
        </radialGradient>
      </defs>

      <ellipse cx={0} cy={47} rx={31} ry={4.5} fill="rgba(0,0,0,.16)" />

      {xs.map((x, i) => (
        <g key={x}>
          {/* foot, stem, knop, tray */}
          <path
            d={`M${x - 14},43 C${x - 14},38 ${x - 7},35 ${x},35 C${x + 7},35 ${x + 14},38 ${x + 14},43 C${x + 14},45.5 ${x + 8},47 ${x},47 C${x - 8},47 ${x - 14},45.5 ${x - 14},43 Z`}
            fill={`url(#${gid}-brass)`}
            {...ink}
            strokeWidth={2.2}
          />
          <ellipse cx={x} cy={35.5} rx={7} ry={2.2} fill="#b5842c" opacity={0.7} />
          <rect x={x - 2.7} y={18} width={5.4} height={18} rx={2.4} fill={`url(#${gid}-brass)`} {...ink} strokeWidth={1.8} />
          <ellipse cx={x} cy={27} rx={6} ry={3.4} fill={`url(#${gid}-brass)`} {...ink} strokeWidth={1.8} />
          <ellipse cx={x} cy={14} rx={10} ry={3.4} fill={`url(#${gid}-brass)`} {...ink} strokeWidth={2} />
          <path
            d={`M${x - 7},14 L${x + 7},14 L${x + 5},5 L${x - 5},5 Z`}
            fill={`url(#${gid}-brass)`}
            {...ink}
            strokeWidth={2}
          />
          <ellipse cx={x} cy={5} rx={5.2} ry={1.8} fill="#8a5a1e" opacity={0.8} />

          {/* candle */}
          <rect x={x - 6} y={-30 + i} width={12} height={35 - i} rx={3.5} fill={`url(#${gid}-wax)`} {...ink} strokeWidth={2} />
          <ellipse cx={x} cy={-30 + i} rx={6} ry={2.2} fill="#fffaf0" {...ink} strokeWidth={1.6} />
          <path
            d={`M${x + 2},${-26 + i} C${x + 5},${-22 + i} ${x + 4},${-17 + i} ${x + 2},${-15 + i}`}
            stroke="#e8d9b8"
            strokeWidth={2}
            fill="none"
            strokeLinecap="round"
          />
          <line x1={x} y1={-30 + i} x2={x} y2={-34 + i} stroke="#3a2a1d" strokeWidth={2.4} strokeLinecap="round" />

          {/* flame */}
          <circle cx={x} cy={-39 + i} r={15} fill={`url(#${gid}-flameGlow)`} />
          <path
            d={`M${x},${-52 + i} C${x + 7},${-44 + i} ${x + 5.5},${-34 + i} ${x},${-26 + i} C${x - 5.5},${-34 + i} ${x - 7},${-44 + i} ${x},${-52 + i} Z`}
            fill={`url(#${gid}-flame)`}
          />
          <path
            d={`M${x},${-44 + i} C${x + 3.6},${-39 + i} ${x + 2.8},${-33 + i} ${x},${-28 + i} C${x - 2.8},${-33 + i} ${x - 3.6},${-39 + i} ${x},${-44 + i} Z`}
            fill="#fff6c8"
          />
        </g>
      ))}
    </>
  )
}

function ChallahArt({ gid }: { gid: string }) {
  const braid = [
    { x: -32, y: 7, r: 21 },
    { x: -20, y: 2, r: -19 },
    { x: -7, y: 8, r: 22 },
    { x: 7, y: 2, r: -19 },
    { x: 20, y: 8, r: 22 },
    { x: 32, y: 2, r: -19 },
  ]
  const seeds = [
    [-28, 1],
    [-22, 11],
    [-15, -3],
    [-9, 9],
    [-2, -1],
    [5, 11],
    [11, -2],
    [18, 10],
    [25, 0],
    [32, 9],
    [-34, 13],
    [34, 14],
    [0, 13],
    [-13, 14],
  ]
  return (
    <>
      <defs>
        <linearGradient id={`${gid}-board`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#c88c4f" />
          <stop offset="100%" stopColor="#8f5a2c" />
        </linearGradient>
        <linearGradient id={`${gid}-loaf`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f2c47b" />
          <stop offset="55%" stopColor="#dfa252" />
          <stop offset="100%" stopColor="#bd7e34" />
        </linearGradient>
      </defs>
      <ellipse cx={0} cy={35} rx={50} ry={8} fill="rgba(0,0,0,.16)" />

      {/* a soft cloth under the board */}
      <path
        d="M-48,23 C-54,33 -43,46 -29,43 H29 C43,46 54,33 48,23 C37,33 -37,33 -48,23 Z"
        fill="#f2e3c4"
        {...ink}
        strokeWidth={2.2}
      />
      <path d="M-34,30 C-26,34 -18,35 -10,34" stroke="#d9c49a" strokeWidth={1.6} fill="none" strokeLinecap="round" />

      {/* wooden board */}
      <ellipse cx={0} cy={31} rx={50} ry={12.5} fill={`url(#${gid}-board)`} {...ink} strokeWidth={2.4} />
      <ellipse cx={0} cy={29.5} rx={44} ry={9} fill="none" stroke="#6d411f" strokeWidth={1.4} opacity={0.4} />
      <ellipse cx={-20} cy={29} rx={16} ry={2.6} fill="#e0b27e" opacity={0.3} />

      {/* braided loaf */}
      <ellipse cx={0} cy={10} rx={43} ry={22} fill={`url(#${gid}-loaf)`} {...ink} strokeWidth={2.6} />
      {braid.map((lobe) => (
        <g key={`${lobe.x}-${lobe.r}`}>
          <ellipse
            cx={lobe.x}
            cy={lobe.y}
            rx={11}
            ry={16}
            fill={`url(#${gid}-loaf)`}
            stroke={INK}
            strokeWidth={2.1}
            transform={`rotate(${lobe.r} ${lobe.x} ${lobe.y})`}
          />
          <path
            d={`M${lobe.x - 5},${lobe.y - 8} C${lobe.x - 8},${lobe.y - 2} ${lobe.x - 7},${lobe.y + 4} ${lobe.x - 4},${lobe.y + 9}`}
            stroke="#f6d9a4"
            strokeWidth={2.2}
            fill="none"
            strokeLinecap="round"
            opacity={0.6}
          />
        </g>
      ))}
      {seeds.map(([x, y], i) => (
        <ellipse
          key={i}
          cx={x}
          cy={y}
          rx={1.6}
          ry={1.1}
          fill="#f7e6bf"
          stroke="#b98a4a"
          strokeWidth={0.5}
          transform={`rotate(${(i * 37) % 60 - 30} ${x} ${y})`}
        />
      ))}
    </>
  )
}

function KiddushArt({ gid }: { gid: string }) {
  return (
    <>
      <defs>
        <linearGradient id={`${gid}-silver`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#c9c2b0" />
          <stop offset="22%" stopColor="#f4f1e6" />
          <stop offset="58%" stopColor="#ddd7c6" />
          <stop offset="100%" stopColor="#a49d8a" />
        </linearGradient>
        <linearGradient id={`${gid}-gold`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffe08a" />
          <stop offset="55%" stopColor="#d9a441" />
          <stop offset="100%" stopColor="#a9701f" />
        </linearGradient>
      </defs>
      <ellipse cx={0} cy={40} rx={25} ry={4.5} fill="rgba(0,0,0,.16)" />

      {/* foot and stem */}
      <path
        d="M-23,36 C-23,31 -12,28 0,28 C12,28 23,31 23,36 C23,39 12,41 0,41 C-12,41 -23,39 -23,36 Z"
        fill={`url(#${gid}-silver)`}
        {...ink}
        strokeWidth={2.3}
      />
      <ellipse cx={0} cy={29} rx={15} ry={3.4} fill="none" stroke="#857d69" strokeWidth={1.4} opacity={0.7} />
      <path d="M-4.5,28 L-3.5,14 H3.5 L4.5,28 Z" fill={`url(#${gid}-silver)`} {...ink} strokeWidth={2.1} />
      <ellipse cx={0} cy={18} rx={7} ry={4} fill={`url(#${gid}-gold)`} {...ink} strokeWidth={2} />

      {/* bowl */}
      <path
        d="M-19,-27 C-21,-18 -18,-8 -9,-3 L-6,-2 L-6,14 H6 L6,-2 L9,-3 C18,-8 21,-18 19,-27 Z"
        fill={`url(#${gid}-silver)`}
        {...ink}
        strokeWidth={2.4}
      />
      <path
        d="M-14,-22 C-15.5,-15 -13.5,-8 -7,-4"
        stroke="#fffdf4"
        strokeWidth={2.6}
        fill="none"
        strokeLinecap="round"
        opacity={0.65}
      />
      <path d="M-17.5,-20 C-10,-17 10,-17 17.5,-20" stroke="#857d69" strokeWidth={1.6} fill="none" opacity={0.7} />
      <path d="M-9.5,-7 C-4,-5 4,-5 9.5,-7" stroke="#857d69" strokeWidth={1.6} fill="none" opacity={0.6} />

      {/* wine and rim */}
      <ellipse cx={0} cy={-28} rx={19} ry={5.6} fill={`url(#${gid}-gold)`} {...ink} strokeWidth={2.2} />
      <ellipse cx={0} cy={-28} rx={14.5} ry={3.8} fill="#6d2438" />
      <ellipse cx={-3} cy={-29} rx={6} ry={1.5} fill="#a84a60" opacity={0.7} />

      {/* engraved grapes and vine */}
      <path
        d="M-8,-16 C-4,-19 4,-19 8,-16"
        stroke="#8a6322"
        strokeWidth={1.5}
        fill="none"
        strokeLinecap="round"
        opacity={0.75}
      />
      {[
        [-3, -12],
        [2, -13],
        [-5, -9],
        [0, -9],
        [5, -10],
        [-2, -6],
        [3, -6],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={1.7} fill="#9a742e" opacity={0.75} />
      ))}
      <path d="M8,-17 C11,-19 13,-23 12,-26" stroke="#8a6322" strokeWidth={1.4} fill="none" strokeLinecap="round" opacity={0.7} />
      <path d="M12,-25 C14,-27 17,-26 17,-24 C15,-22 13,-23 12,-25 Z" fill="#9a742e" opacity={0.65} />

      {/* beaded rim glints */}
      {[-13, -8, 8, 13].map((x) => (
        <circle key={x} cx={x} cy={-29.5} r={0.9} fill="#fff7d6" opacity={0.8} />
      ))}
    </>
  )
}
