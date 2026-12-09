import { memo } from 'react'
import { SurfaceDefs } from '../art/patterns'
import { ITEM_BY_ID } from '../game/items'
import {
  BALCONY,
  FAR,
  FLOOR,
  GROUND_Y,
  HOUSE,
  NEAR,
  PORCH_GROUND_SHADOW,
  PORCH_SOFFIT,
  ROOF_SECTIONS,
  STAGE,
  WALL_SLOTS,
  polyCenter,
  toPoints,
  type Poly,
} from '../game/layout'

interface Props {
  walls: (string | null)[]
  roof: (string | null)[]
  won: boolean
  porchFlash?: boolean
}

/** Which pattern to paint a wall with once it holds a material. */
const WALL_PATTERN: Record<string, string> = {
  'wood-panels': 'url(#wall-wood-panels)',
  stone: 'url(#wall-stone)',
  bricks: 'url(#wall-bricks)',
}

const ROOF_PATTERN: Record<string, string> = {
  palm: 'url(#roof-palm)',
  bamboo: 'url(#roof-bamboo)',
  pine: 'url(#roof-pine)',
  log: 'url(#roof-log)',
}

/** Keep dashed guides just inside the timber, not hidden underneath it. */
function insetPolygon(poly: Poly, scale: number) {
  const center = polyCenter(poly)
  return poly.map(([x, y]) => [center.x + (x - center.x) * scale, center.y + (y - center.y) * scale] as [number, number])
}

/** A dark edge and light core keep each guide readable on sky or foliage. */
function EmptyGuide({ poly, roof = false, hinted = false }: { poly: Poly; roof?: boolean; hinted?: boolean }) {
  const points = toPoints(insetPolygon(poly, roof ? 0.94 : 0.92))
  return (
    <g className={`slot-empty ${roof ? 'slot-empty--roof' : 'slot-empty--wall'} ${hinted ? 'slot-hint' : ''}`} strokeLinecap="round">
      {roof && <polygon points={points} fill="rgba(90,170,215,.16)" stroke="none" />}
      <polygon className="slot-empty__edge" points={points} fill="none" strokeWidth={roof ? 5.5 : 6.5} strokeDasharray="12 10" />
      <polygon className="slot-empty__core" points={points} fill="none" strokeWidth={roof ? 2.8 : 3.2} strokeDasharray="12 10" />
    </g>
  )
}

const SKY_STARS = [
  [80, 60],
  [200, 34],
  [330, 88],
  [470, 42],
  [610, 100],
  [730, 30],
  [860, 76],
  [1000, 40],
  [1130, 96],
  [150, 170],
  [430, 180],
  [680, 150],
]

const ROOF_STARS = [
  [300, 258],
  [370, 290],
  [440, 250],
  [500, 300],
  [560, 270],
  [620, 300],
  [660, 250],
  [720, 290],
]

const FESTOON_BULBS = [
  [374, 352],
  [410, 367],
  [448, 378],
  [486, 383],
  [524, 383],
  [562, 378],
  [600, 367],
  [636, 352],
]

export const SukkahScene = memo(function SukkahScene({ walls, roof, won, porchFlash = false }: Props) {
  const wallCount = walls.filter(Boolean).length
  const roofCount = roof.filter(Boolean).length
  const sceneLabel = won
    ? 'The finished sukkah glowing warmly at night'
    : `A backyard sukkah frame with ${wallCount} of ${WALL_SLOTS.length} walls and ${roofCount} of ${ROOF_SECTIONS.length} roof sections filled`

  return (
    <svg
      viewBox={`0 0 ${STAGE.w} ${STAGE.h}`}
      width={STAGE.w}
      height={STAGE.h}
      className="absolute inset-0"
      role="img"
      aria-label={sceneLabel}
    >
      <SurfaceDefs />
      <defs>
        <clipPath id="sukkah-floor-clip">
          <polygon points={toPoints(FLOOR)} />
        </clipPath>
        <mask id="schach-gaps" maskUnits="userSpaceOnUse" x="0" y="0" width={STAGE.w} height={STAGE.h}>
          <rect width={STAGE.w} height={STAGE.h} fill="white" />
          {ROOF_STARS.map(([x, y], i) => (
            <circle key={`gap-${i}`} cx={x} cy={y} r="4" fill="black" />
          ))}
        </mask>
      </defs>

      {/* ---------------- sky ---------------- */}
      <rect width={STAGE.w} height={STAGE.h} fill="url(#sky)" />
      {/* Subtle warm sunbeams angled toward the open-sky sukkah roof */}
      <g style={{ opacity: won ? 0 : 0.85, transition: 'opacity 1.2s ease' }}>
        <polygon points="120,112 245,215 495,215" fill="url(#sunBeam)" />
        <polygon points="120,112 520,215 760,215" fill="url(#sunBeam)" />
      </g>
      <circle cx="120" cy="112" r="60" fill="url(#sunGlow)" style={{ opacity: won ? 0 : 1, transition: 'opacity 1s ease' }} />
      <g fill="rgba(255,255,255,.78)" style={{ opacity: won ? 0 : 1, transition: 'opacity 1.2s ease' }}>
        <ellipse cx="330" cy="96" rx="60" ry="21" />
        <ellipse cx="366" cy="80" rx="36" ry="23" />
        <ellipse cx="640" cy="64" rx="50" ry="18" />
        <ellipse cx="668" cy="52" rx="28" ry="19" />
      </g>

      {/* ---------------- ground ---------------- */}
      <rect y={GROUND_Y} width={STAGE.w} height={STAGE.h - GROUND_Y} fill="url(#grass)" />
      <ellipse cx="240" cy="650" rx="310" ry="105" fill="url(#grassPatch)" />
      <ellipse cx="935" cy="705" rx="350" ry="120" fill="url(#grassPatch)" opacity=".65" />
      <rect y={GROUND_Y} width={STAGE.w} height="5" fill="rgba(255,255,255,.16)" />
      <g stroke="#356e35" strokeWidth="2.5" strokeLinecap="round" opacity=".34">
        <path d="M60,600 l4,-12 M68,600 l0,-14 M76,600 l-4,-12" />
        <path d="M178,724 l3,-10 M184,724 l-1,-12 M190,724 l5,-9" />
        <path d="M1050,700 l4,-12 M1058,700 l0,-14 M1066,700 l-4,-12" />
        <path d="M870,740 l4,-12 M878,740 l0,-14 M886,740 l-4,-12" />
        <path d="M1115,608 l3,-9 M1121,608 l-1,-11 M1127,608 l5,-8" />
      </g>

      {/* ---------------- back of the yard ----------------
          Empty walls show this, not raw sky. Seeing the hedge through the
          frame is what makes it read as an open-walled sukkah instead of a
          glass box; once the walls go up it disappears. */}
      <g>
        {/* A quiet mid-ground fence gives the open walls a yard behind them. */}
        <g opacity=".68" stroke="#71806b" strokeWidth="1.4">
          {Array.from({ length: 17 }, (_, i) => (
            <rect key={`fence-${i}`} x={-10 + i * 58} y={408 + (i % 2) * 4} width="50" height="152" rx="4" fill={i % 3 === 0 ? '#9aa88d' : '#8d9c82'} />
          ))}
          <rect x="0" y="448" width="956" height="10" fill="#7f9078" />
          <rect x="0" y="510" width="956" height="9" fill="#7f9078" />
        </g>

        {/* low hedge along the back fence */}
        <g>
          {Array.from({ length: 15 }, (_, i) => (
            <circle key={`h${i}`} cx={26 + i * 62} cy={505 + (i % 3) * 4} r={38 + (i % 2) * 5} fill="#4f8f49" />
          ))}
          <rect x="0" y="520" width="906" height={GROUND_Y - 520} fill="#478743" />
          {Array.from({ length: 15 }, (_, i) => (
            <circle key={`g${i}`} cx={14 + i * 62} cy={498 + (i % 3) * 4} r={19 + (i % 2) * 4} fill="#61a758" opacity=".75" />
          ))}
        </g>

        {/* Trees frame the yard and show through the empty walls, then vanish
            as the walls go up. The larger left canopy balances the house. */}
        <g>
          <rect x="120" y="390" width="22" height="170" rx="7" fill="#806143" />
          <path d="M131 438L88 388M131 428l47-52" stroke="#806143" strokeWidth="11" strokeLinecap="round" />
          <circle cx="130" cy="330" r="75" fill="#4b844d" />
          <circle cx="80" cy="360" r="55" fill="#538e52" />
          <circle cx="180" cy="370" r="65" fill="#538e52" />
          <circle cx="130" cy="285" r="55" fill="#639c5c" />
          <circle cx="195" cy="315" r="45" fill="#5a9154" />
          <circle cx="92" cy="307" r="38" fill="#6aA360" opacity=".72" />

          <rect x="292" y="440" width="15" height="120" rx="5" fill="#8a6039" />
          <path d="M299,466 L272,438 M299,466 L326,440" stroke="#8a6039" strokeWidth="8" strokeLinecap="round" />
          <circle cx="299" cy="390" r="52" fill="#4c8f47" />
          <circle cx="266" cy="410" r="34" fill="#559b4d" />
          <circle cx="334" cy="408" r="32" fill="#559b4d" />
          <circle cx="299" cy="362" r="31" fill="#65ab59" />

          <rect x="684" y="462" width="13" height="98" rx="4" fill="#8a6039" />
          <circle cx="690" cy="424" r="42" fill="#4c8f47" />
          <circle cx="662" cy="440" r="28" fill="#559b4d" />
          <circle cx="718" cy="438" r="26" fill="#559b4d" />
          <circle cx="690" cy="400" r="25" fill="#65ab59" />
        </g>
      </g>

      {/* ---------------- house ---------------- */}
      <polygon points="955,115 1102,34 1245,115" fill="#c96b4e" stroke="#9e4d34" strokeWidth="3" />
      <rect x={HOUSE.x} y={HOUSE.y} width={HOUSE.w} height={HOUSE.h} fill="url(#houseWall)" />
      <rect x={HOUSE.x} y={HOUSE.y} width="9" height={HOUSE.h} fill="rgba(0,0,0,.1)" />

      {/* Upper-floor French doors opening onto the balcony */}
      <g>
        <rect x={HOUSE.x + 24} y={BALCONY.y - 54} width="58" height="56" rx="3" fill="#8b5e34" />
        <rect x={HOUSE.x + 30} y={BALCONY.y - 48} width="21" height="46" rx="2" fill="#bfe8f8" />
        <rect x={HOUSE.x + 55} y={BALCONY.y - 48} width="21" height="46" rx="2" fill="#bfe8f8" />
        <rect
          x={HOUSE.x + 30}
          y={BALCONY.y - 48}
          width="46"
          height="46"
          rx="2"
          fill="#ffd27a"
          style={{ opacity: won ? 0.85 : 0, transition: 'opacity 1s ease' }}
        />
        <line x1={HOUSE.x + 53} y1={BALCONY.y - 50} x2={HOUSE.x + 53} y2={BALCONY.y} stroke="#6b4422" strokeWidth="3.5" />
      </g>

      {/* Downstairs window & front door */}
      <g>
        <rect x={HOUSE.x + 106} y={HOUSE.y + 135} width="76" height="74" rx="4" fill="#bfe8f8" stroke="#c9ae86" strokeWidth="6" />
        <rect
          x={HOUSE.x + 109}
          y={HOUSE.y + 138}
          width="70"
          height="68"
          rx="2"
          fill="#ffd27a"
          style={{ opacity: won ? 0.85 : 0, transition: 'opacity 1s ease' }}
        />
        <path
          d={`M${HOUSE.x + 144},${HOUSE.y + 135} V${HOUSE.y + 209} M${HOUSE.x + 106},${HOUSE.y + 172} H${HOUSE.x + 182}`}
          stroke="#c9ae86"
          strokeWidth="4.5"
        />
      </g>
      <rect x={HOUSE.x + 106} y={HOUSE.y + 286} width="76" height={HOUSE.h - 286} rx="4" fill="#a9713c" stroke="#7a4f25" strokeWidth="2.5" />
      <circle cx={HOUSE.x + 168} cy={HOUSE.y + 362} r="4.2" fill="#f6d97a" />

      {/* ---------------- porch shade & 3D balcony ---------------- */}
      {/* A tapered, feathered shadow, not a translucent wall or a fake slot. */}
      <polygon
        points={`${BALCONY.x},${BALCONY.y + BALCONY.h} ${HOUSE.x},${BALCONY.y + BALCONY.h} ${HOUSE.x},${GROUND_Y} ${BALCONY.x - 18},${GROUND_Y}`}
        fill="url(#porchShadeColumn)"
      />
      <polygon points={toPoints(PORCH_GROUND_SHADOW)} fill="#0c1f14" opacity=".28" />
      <ellipse
        cx={(BALCONY.x + HOUSE.x) / 2}
        cy={GROUND_Y + 3}
        rx={(HOUSE.x - BALCONY.x) * 0.48}
        ry="14"
        fill="#0c1f14"
        opacity=".14"
      />

      {/* 3. 3D underside soffit bevel & heavy carved brackets under the balcony slab */}
      <polygon
        points={toPoints(PORCH_SOFFIT)}
        fill="#59422c"
        stroke="#2e2116"
        strokeWidth="2.2"
      />
      {[795, 855, 915, 965].map((jx) => (
        <line
          key={jx}
          x1={jx}
          y1={BALCONY.y + BALCONY.h + 1}
          x2={jx + 8}
          y2={BALCONY.y + BALCONY.h + 11}
          stroke="#2e2116"
          strokeWidth="3.5"
        />
      ))}
      {/* Two curved timber corbel brackets bracing the balcony to the house */}
      <path
        d={`M${HOUSE.x},${BALCONY.y + BALCONY.h + 12} L${HOUSE.x - 95},${BALCONY.y + BALCONY.h + 12} Q${HOUSE.x - 24},${BALCONY.y + BALCONY.h + 26} ${HOUSE.x},${BALCONY.y + BALCONY.h + 76} Z`}
        fill="#8c6239"
        stroke="#4a321a"
        strokeWidth="2.5"
      />
      <path
        d={`M${BALCONY.x + 36},${BALCONY.y + BALCONY.h + 12} L${BALCONY.x + 74},${BALCONY.y + BALCONY.h + 12} L${BALCONY.x + 54},${BALCONY.y + BALCONY.h + 28} Z`}
        fill="#75502c"
        stroke="#4a321a"
        strokeWidth="2"
      />

      {/* 4. Porch deck slab & moulded fascia */}
      <rect
        x={BALCONY.x - 4}
        y={BALCONY.y}
        width={BALCONY.w + 4}
        height={BALCONY.h}
        rx="3"
        fill="#e8d5b5"
        stroke="#6e5233"
        strokeWidth="2.5"
      />
      <rect x={BALCONY.x - 4} y={BALCONY.y + BALCONY.h - 6} width={BALCONY.w + 4} height="6" fill="#c4a87e" />
      <rect x={BALCONY.x - 7} y={BALCONY.y - 5} width={BALCONY.w + 7} height="6" rx="3" fill="#f5e7cd" stroke="#6e5233" strokeWidth="2" />

      {/* 5. Balustrade railing, corner newel post with finial, and flower planter box */}
      <g>
        {Array.from({ length: 9 }, (_, i) => {
          const bx = BALCONY.x + 20 + i * 22
          return (
            <rect
              key={i}
              x={bx}
              y={BALCONY.y - 42}
              width="6"
              height="38"
              rx="2"
              fill="#d8c098"
              stroke="#6e5233"
              strokeWidth="1.8"
            />
          )
        })}
        <rect x={BALCONY.x + 2} y={BALCONY.y - 48} width={BALCONY.w - 2} height="8" rx="4" fill="#9c6b3b" stroke="#4a321a" strokeWidth="2.2" />
        <rect x={BALCONY.x - 4} y={BALCONY.y - 52} width="14" height="48" rx="2" fill="#e8d5b5" stroke="#6e5233" strokeWidth="2.2" />
        <circle cx={BALCONY.x + 3} cy={BALCONY.y - 58} r="6" fill="#c49358" stroke="#4a321a" strokeWidth="2.2" />

        {/* Terracotta flower box hanging on the porch railing */}
        <polygon
          points={`${BALCONY.x + 56},${BALCONY.y - 28} ${BALCONY.x + 148},${BALCONY.y - 28} ${BALCONY.x + 142},${BALCONY.y - 8} ${BALCONY.x + 62},${BALCONY.y - 8}`}
          fill="#c85a38"
          stroke="#5c2818"
          strokeWidth="2.2"
        />
        <rect x={BALCONY.x + 53} y={BALCONY.y - 32} width="98" height="6" rx="2" fill="#de6d49" stroke="#5c2818" strokeWidth="2" />
        {[68, 84, 102, 118, 134].map((fx, idx) => (
          <g key={fx}>
            <circle cx={BALCONY.x + fx} cy={BALCONY.y - 36} r="7.5" fill={idx % 2 ? '#3f9138' : '#57ad49'} />
            <circle
              cx={BALCONY.x + fx + (idx % 2 ? 2 : -2)}
              cy={BALCONY.y - 39}
              r="4"
              fill={idx % 2 ? '#e8a4a0' : '#f3d99a'}
            />
          </g>
        ))}
      </g>

      {/* ---------------- sukkah ---------------- */}
      {/* ground shadow sits on top of the backdrop so the sukkah is planted
          in the yard, not floating in front of it */}
      <ellipse cx={(NEAR.left + NEAR.right) / 2} cy={GROUND_Y + 2} rx="282" ry="20" fill="url(#contactShadow)" />
      <polygon points={toPoints(FLOOR)} fill="url(#floorShade)" />
      <g clipPath="url(#sukkah-floor-clip)" fill="none" stroke="#766345" strokeWidth="1.4" opacity=".24">
        {Array.from({ length: 9 }, (_, i) => {
          const t = i / 8
          const nearX = NEAR.left + (NEAR.right - NEAR.left) * t
          const farX = FAR.left + (FAR.right - FAR.left) * t
          return <line key={`board-${i}`} x1={nearX} y1={GROUND_Y} x2={farX} y2={FAR.bottom} />
        })}
        {[0.34, 0.68].map((depth) => {
          const left = NEAR.left + (FAR.left - NEAR.left) * depth
          const right = NEAR.right + (FAR.right - NEAR.right) * depth
          const y = GROUND_Y + (FAR.bottom - GROUND_Y) * depth
          return <path key={`joint-${depth}`} d={`M${left},${y}L${right},${y}`} />
        })}
      </g>
      <polygon points="250,558 760,558 770,568 240,568" fill="#c4a47a" stroke="#715538" strokeWidth="1.5" />
      <polygon points="240,568 770,568 770,576 240,576" fill="#82613f" stroke="#604428" strokeWidth="1.5" />
      <path d="M248 561H752" stroke="#ead3a6" strokeWidth="2" opacity=".7" />

      {/* back wall first, then the side walls that meet it */}
      {[
        { slot: WALL_SLOTS[1], index: 1 },
        { slot: WALL_SLOTS[0], index: 0 },
        { slot: WALL_SLOTS[2], index: 2 },
      ].map(({ slot, index }) => {
        const id = walls[index]
        const item = id ? ITEM_BY_ID[id] : null
        return (
          <g key={slot.id} className={item ? 'slot-filled' : undefined}>
            {item ? (
              <>
                <polygon points={toPoints(slot.polygon)} fill={WALL_PATTERN[item.id] ?? '#cfcfcf'} />
                <polygon points={toPoints(slot.polygon)} fill="url(#wallShade)" />
                <polygon
                  points={toPoints(slot.polygon)}
                  fill={index === 0 ? '#1a2a3a' : index === 1 ? '#dcebf2' : '#fff1cf'}
                  opacity={index === 0 ? 0.1 : index === 1 ? 0.05 : 0.06}
                />
                <polygon points={toPoints(slot.polygon)} fill="none" stroke="#3a2a1d" strokeWidth="2.5" />
              </>
            ) : (
              <EmptyGuide poly={slot.polygon} />
            )}
          </g>
        )
      })}

      {/* ceiling: schach sections. Empty ones show open sky, which is the point. */}
      {ROOF_SECTIONS.map((section, i) => {
        const id = roof[i]
        const item = id ? ITEM_BY_ID[id] : null
        return (
          <g key={section.id} className={item ? 'slot-filled' : undefined} mask={item ? 'url(#schach-gaps)' : undefined}>
            {item ? (
              <>
                <polygon points={toPoints(section.polygon)} fill={ROOF_PATTERN[item.id] ?? '#6f9647'} />
                <polygon points={toPoints(section.polygon)} fill="#0b1734" opacity=".18" />
                <polygon points={toPoints(section.polygon)} fill="none" stroke="#3a2a1d" strokeWidth="2" opacity=".5" />
              </>
            ) : (
              <EmptyGuide poly={section.polygon} roof hinted={porchFlash} />
            )}
          </g>
        )
      })}

      {/* A real timber frame anchors the dashed drop guides. It stays in front
          of the materials, so the building reads clearly at every stage. */}
      <g stroke="#604228" strokeWidth="1.8" strokeLinejoin="round">
        <rect x={FAR.left - 4} y={FAR.top - 3} width="8" height={FAR.bottom - FAR.top + 6} rx="2" fill="url(#frameWood)" />
        <rect x={FAR.right - 4} y={FAR.top - 3} width="8" height={FAR.bottom - FAR.top + 6} rx="2" fill="url(#frameWood)" />
        <rect x={NEAR.left - 6} y={NEAR.top - 5} width="12" height={NEAR.bottom - NEAR.top + 12} rx="2.5" fill="url(#frameWood)" />
        <rect x={NEAR.right - 6} y={NEAR.top - 5} width="12" height={NEAR.bottom - NEAR.top + 12} rx="2.5" fill="url(#frameWood)" />
        <polygon
          points={`${NEAR.left - 4},${NEAR.top - 4} ${FAR.left - 4},${FAR.top - 4} ${FAR.left + 4},${FAR.top + 4} ${NEAR.left + 4},${NEAR.top + 4}`}
          fill="url(#frameWood)"
        />
        <polygon
          points={`${NEAR.right - 4},${NEAR.top - 4} ${FAR.right - 4},${FAR.top - 4} ${FAR.right + 4},${FAR.top + 4} ${NEAR.right + 4},${NEAR.top + 4}`}
          fill="url(#frameWood)"
        />
        {ROOF_SECTIONS.slice(1).map((section) => {
          const [nearX, nearY] = section.polygon[0]
          const [farX, farY] = section.polygon[3]
          return (
            <polygon
              key={`beam-${section.id}`}
              points={`${nearX - 3.5},${nearY - 2} ${farX - 2.5},${farY - 2} ${farX + 2.5},${farY + 2} ${nearX + 3.5},${nearY + 2}`}
              fill="url(#frameWood)"
            />
          )
        })}
        <rect x={FAR.left - 3} y={FAR.top - 5} width={FAR.right - FAR.left + 6} height="10" rx="2" fill="url(#frameWood)" />
        <rect x={NEAR.left - 7} y={NEAR.top - 7} width={NEAR.right - NEAR.left + 14} height="14" rx="3" fill="url(#frameWood)" />
        <path
          d={`M${NEAR.left - 2},${NEAR.top - 3}H${NEAR.right + 2} M${NEAR.left - 2},${NEAR.top + 9}V${NEAR.bottom - 5} M${NEAR.right - 2},${NEAR.top + 9}V${NEAR.bottom - 5}`}
          stroke="#d2a66d"
          strokeWidth="2"
          opacity=".55"
          fill="none"
          strokeLinecap="round"
        />
      </g>

      {/* where the back wall meets the ceiling / floor */}
      <path d={`M${FAR.left},${FAR.top} H${FAR.right}`} stroke="rgba(0,0,0,.16)" strokeWidth="8" opacity=".5" />
      <polygon points={toPoints(FLOOR)} fill="none" stroke="rgba(58,42,29,.3)" strokeWidth="2" />

      {/* ---------------- night ---------------- */}
      <rect
        width={STAGE.w}
        height={STAGE.h}
        fill="#08152d"
        style={{ opacity: won ? 0.68 : 0, transition: 'opacity 1.4s ease' }}
      />

      {/* Warmth belongs inside the finished sukkah and spills through its open
          front. The remaining loose yard objects fade out in the DOM above. */}
      <g style={{ opacity: won ? 1 : 0, transition: 'opacity 1.4s ease' }} pointerEvents="none">
        <polygon points="270,550 740,550 910,742 100,742" fill="url(#lightSpill)" opacity=".65" filter="url(#softLight)" />
        <ellipse cx={(NEAR.left + NEAR.right) / 2} cy="450" rx="230" ry="140" fill="url(#warmGlow)" opacity=".5" />
        <ellipse cx={HOUSE.x + 144} cy={HOUSE.y + 172} rx="82" ry="74" fill="url(#warmGlow)" opacity=".25" />
        <path d="M374 350Q505 410 636 350" fill="none" stroke="#493a29" strokeWidth="2.5" strokeLinecap="round" />
        {FESTOON_BULBS.map(([x, y], i) => (
          <g key={`bulb-${i}`}>
            <line x1={x} y1={y} x2={x} y2={y + 8} stroke="#493a29" strokeWidth="2" />
            <circle cx={x} cy={y + 11} r="16" fill="url(#warmGlow)" opacity=".75" />
            <circle
              className={won ? 'sukkah-bulb' : undefined}
              cx={x}
              cy={y + 11}
              r="4.5"
              fill={i % 3 === 0 ? '#ffd090' : '#ffe7a3'}
              stroke="#b17a38"
              strokeWidth="1"
              style={{ animationDelay: `${i * 0.23}s` }}
            />
          </g>
        ))}
      </g>

      {/* the sun turns into a moon as the sukkah is finished */}
      <g style={{ opacity: won ? 1 : 0, transition: 'opacity 1.2s ease' }}>
        <circle cx="120" cy="112" r="34" fill="#fdf6d8" />
        <circle cx="107" cy="103" r="7" fill="#e6dcb2" opacity=".65" />
        <circle cx="133" cy="124" r="5" fill="#e6dcb2" opacity=".65" />
      </g>
      {SKY_STARS.map(([x, y], i) => (
        <circle
          key={`s${i}`}
          className={won ? 'star' : undefined}
          cx={x}
          cy={y}
          r={i % 3 === 0 ? 3 : 2}
          fill="#fffbe8"
          style={{ opacity: won ? 1 : 0, transition: 'opacity 1.2s ease', animationDelay: `${(i % 5) * 0.4}s` }}
        />
      ))}
      {ROOF_STARS.map(([x, y], i) => (
        <circle
          key={`r${i}`}
          className={won ? 'star' : undefined}
          cx={x}
          cy={y}
          r="2.5"
          fill="#fff3c4"
          style={{ opacity: won ? 0.9 : 0, transition: 'opacity 1.2s ease', animationDelay: `${0.7 + i * 0.3}s` }}
        />
      ))}
    </svg>
  )
})
