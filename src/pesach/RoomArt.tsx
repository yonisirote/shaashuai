/**
 * The ten rooms of the search, drawn at night. Every room shares the same
 * one-point-perspective shell and differs in palette and furniture. The things
 * a child can move are NOT drawn here: covers and foods are separate layers so
 * a spot's hit area and its art can never drift apart.
 */

import { memo } from 'react'
import { CarRoom } from './CarRoom'
import { BACK_WALL, GROUND_Y, STAGE, type RoomDef, type RoomId } from './layout'

const WINDOWS: Partial<Record<RoomId, { x: number; y: number; w: number; h: number; curtains?: boolean }>> = {
  living: { x: 760, y: 122, w: 148, h: 168, curtains: true },
  kitchen: { x: 606, y: 120, w: 172, h: 158 },
  dining: { x: 760, y: 116, w: 168, h: 158, curtains: true },
  bedroom: { x: 652, y: 124, w: 176, h: 170, curtains: true },
  playroom: { x: 516, y: 116, w: 186, h: 158 },
  laundry: { x: 758, y: 116, w: 162, h: 128 },
  storage: { x: 892, y: 118, w: 118, h: 108 },
}

/** The room is hundreds of nodes but only changes when the room does: opening
 *  a cover must not rebuild it. The room objects come from the constant
 *  ROOMS table, so the prop identity is stable. */
export const RoomArt = memo(function RoomArt({ room }: { room: RoomDef }) {
  if (room.id === 'car') return <CarRoom />

  const p = room.palette
  const window = WINDOWS[room.id]

  return (
    <svg viewBox={`0 0 ${STAGE.w} ${STAGE.h}`} width={STAGE.w} height={STAGE.h} className="absolute inset-0">
      <defs>
        <linearGradient id={`ps-wall-${room.id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={p.wallTop} />
          <stop offset="100%" stopColor={p.wallBottom} />
        </linearGradient>
        <linearGradient id={`ps-side-${room.id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={p.sideTop} />
          <stop offset="100%" stopColor={p.sideBottom} />
        </linearGradient>
        <linearGradient id={`ps-floor-${room.id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={p.floorTop} />
          <stop offset="100%" stopColor={p.floorBottom} />
        </linearGradient>
        <pattern id={`ps-stripe-${room.id}`} width="38" height="38" patternUnits="userSpaceOnUse">
          <rect width="38" height="38" fill="none" />
          <path d="M0,0 V38" stroke="#ffffff" strokeWidth="2" opacity=".045" />
          <path d="M19,0 V38" stroke="#000000" strokeWidth="2" opacity=".05" />
        </pattern>
        <linearGradient id="ps-night-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0a1430" />
          <stop offset="62%" stopColor="#1d2b50" />
          <stop offset="100%" stopColor="#3a4160" />
        </linearGradient>
        <radialGradient id="ps-moon-glow">
          <stop offset="0%" stopColor="#bfd4ff" stopOpacity=".3" />
          <stop offset="100%" stopColor="#bfd4ff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ps-lamp-glow">
          <stop offset="0%" stopColor="#ffd48a" stopOpacity=".38" />
          <stop offset="100%" stopColor="#ffd48a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ps-contact">
          <stop offset="0%" stopColor="#050308" stopOpacity=".62" />
          <stop offset="52%" stopColor="#050308" stopOpacity=".3" />
          <stop offset="100%" stopColor="#050308" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ps-room-ambient">
          <stop offset="0%" stopColor="#a8b8d8" stopOpacity=".16" />
          <stop offset="55%" stopColor="#7f8db5" stopOpacity=".06" />
          <stop offset="100%" stopColor="#4c4a6a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ps-wall-shade" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#000" stopOpacity=".3" />
          <stop offset="18%" stopColor="#000" stopOpacity="0" />
          <stop offset="82%" stopColor="#000" stopOpacity="0" />
          <stop offset="100%" stopColor="#000" stopOpacity=".34" />
        </linearGradient>
      </defs>

      {/* ---------------- shell ---------------- */}
      <rect width={STAGE.w} height={STAGE.h} fill="#08060c" />
      <rect x={0} y={0} width={STAGE.w} height={72} fill={p.ceiling} />
      <path d={`M0,28 L${BACK_WALL.left},72 L${BACK_WALL.left},${GROUND_Y} L0,${GROUND_Y + 54} Z`} fill={`url(#ps-side-${room.id})`} />
      <path d={`M${STAGE.w},28 L${BACK_WALL.right},72 L${BACK_WALL.right},${GROUND_Y} L${STAGE.w},${GROUND_Y + 54} Z`} fill={`url(#ps-side-${room.id})`} />
      <rect x={BACK_WALL.left} y={BACK_WALL.top} width={BACK_WALL.right - BACK_WALL.left} height={GROUND_Y - BACK_WALL.top} fill={`url(#ps-wall-${room.id})`} />
      <rect x={BACK_WALL.left} y={BACK_WALL.top} width={BACK_WALL.right - BACK_WALL.left} height={GROUND_Y - BACK_WALL.top} fill={`url(#ps-stripe-${room.id})`} />
      <rect x={BACK_WALL.left} y={BACK_WALL.top} width={BACK_WALL.right - BACK_WALL.left} height={GROUND_Y - BACK_WALL.top} fill="url(#ps-wall-shade)" opacity=".55" />
      <rect x={0} y={GROUND_Y} width={STAGE.w} height={STAGE.h - GROUND_Y} fill={`url(#ps-floor-${room.id})`} />
      <FloorBoards y={GROUND_Y} />
      <path d={`M0,${GROUND_Y + 54} H${STAGE.w}`} stroke="#000" strokeWidth={3} opacity=".25" />
      <g stroke="#000000" opacity=".28">
        <path d={`M${BACK_WALL.left},${GROUND_Y} L${BACK_WALL.left - 120},${STAGE.h}`} strokeWidth={2} />
        <path d={`M420,${GROUND_Y} L360,${STAGE.h}`} strokeWidth={2} />
        <path d={`M600,${GROUND_Y} L600,${STAGE.h}`} strokeWidth={2} />
        <path d={`M780,${GROUND_Y} L840,${STAGE.h}`} strokeWidth={2} />
        <path d={`M${BACK_WALL.right},${GROUND_Y} L${BACK_WALL.right + 120},${STAGE.h}`} strokeWidth={2} />
        <path d={`M${BACK_WALL.left},${GROUND_Y} H${BACK_WALL.right}`} strokeWidth={3} />
        <path d={`M120,650 H1080`} strokeWidth={2} />
        <path d={`M40,710 H1160`} strokeWidth={2} />
      </g>
      <rect x={BACK_WALL.left} y={GROUND_Y - 12} width={BACK_WALL.right - BACK_WALL.left} height={12} fill={p.trim} />
      <rect x={BACK_WALL.left} y={GROUND_Y - 12} width={BACK_WALL.right - BACK_WALL.left} height={2.5} fill="#ffffff" opacity=".14" />
      <rect x={BACK_WALL.left} y={GROUND_Y - 1} width={BACK_WALL.right - BACK_WALL.left} height={5} fill="#000" opacity=".25" />
      <rect x={BACK_WALL.left} y={BACK_WALL.top} width={BACK_WALL.right - BACK_WALL.left} height={7} fill={p.trim} opacity=".7" />
      <path d={`M${BACK_WALL.left},72 H${BACK_WALL.right}`} stroke="rgba(0,0,0,.25)" strokeWidth={4} />
      <path d={`M${BACK_WALL.left},80 H${BACK_WALL.right}`} stroke="rgba(255,255,255,.07)" strokeWidth={2} />
      {/* the faintest moon-wash: enough to read the shell, never enough to search by */}
      <rect x={BACK_WALL.left} y={BACK_WALL.top} width={BACK_WALL.right - BACK_WALL.left} height={GROUND_Y - BACK_WALL.top} fill="url(#ps-room-ambient)" opacity=".5" />

      {window && <NightWindow {...window} accent={p.accent} />}

      {room.id === 'living' && <Living />}
      {room.id === 'kitchen' && <Kitchen />}
      {room.id === 'dining' && <Dining />}
      {room.id === 'bedroom' && <Bedroom />}
      {room.id === 'playroom' && <Playroom />}
      {room.id === 'laundry' && <Laundry />}
      {room.id === 'hallway' && <Hallway />}
      {room.id === 'storage' && <Storage />}
      {room.id === 'garage' && <Garage />}
    </svg>
  )
})

// ---------------------------------------------------------------- shared

function NightWindow({
  x,
  y,
  w,
  h,
  accent,
  curtains = false,
}: {
  x: number
  y: number
  w: number
  h: number
  accent: string
  curtains?: boolean
}) {
  const moonX = x + w * 0.7
  const moonY = y + h * 0.3
  const moonR = Math.min(w, h) * 0.1

  return (
    <g>
      <ellipse cx={x + w / 2} cy={GROUND_Y + 22} rx={w * 0.82} ry={44} fill="url(#ps-moon-glow)" />
      <rect x={x - 12} y={y - 12} width={w + 24} height={h + 24} rx={5} fill="#241b1a" />
      <rect x={x} y={y} width={w} height={h} fill="url(#ps-night-sky)" />
      <circle cx={moonX} cy={moonY} r={moonR} fill="#e9edd9" />
      <circle cx={moonX - moonR * 0.35} cy={moonY - moonR * 0.25} r={moonR * 0.72} fill="#dfe5cf" opacity=".6" />
      {[
        [0.16, 0.2],
        [0.32, 0.68],
        [0.82, 0.72],
        [0.5, 0.16],
        [0.88, 0.28],
      ].map(([sx, sy], i) => (
        <circle key={i} cx={x + w * sx} cy={y + h * sy} r={i === 3 ? 1.8 : 1.3} fill="#f3efd8" opacity={0.45 + (i % 3) * 0.18} />
      ))}
      <rect x={x + w / 2 - 2.5} y={y} width={5} height={h} fill="#241b1a" />
      <rect x={x} y={y + h * 0.48} width={w} height={5} fill="#241b1a" />
      <rect x={x - 14} y={y + h} width={w + 28} height={12} rx={4} fill="#5b4030" />
      <rect x={x - 14} y={y + h} width={w + 28} height={4} rx={2} fill="#8a6a4c" opacity=".7" />
      {curtains && (
        <g>
          <path d={`M${x - 20},${y - 20} Q${x + 6},${y + h * 0.35} ${x - 6},${y + h + 10} L${x - 34},${y + h + 10} L${x - 34},${y - 20} Z`} fill={accent} opacity=".55" />
          <path d={`M${x + w + 20},${y - 20} Q${x + w - 6},${y + h * 0.35} ${x + w + 6},${y + h + 10} L${x + w + 34},${y + h + 10} L${x + w + 34},${y - 20} Z`} fill={accent} opacity=".55" />
          <path d={`M${x - 34},${y - 20} H${x + w + 34}`} stroke="#4a352a" strokeWidth={5} />
        </g>
      )}
    </g>
  )
}

function FloorTiles({ y, color }: { y: number; color: string }) {
  return (
    <g stroke={color} strokeWidth={1.6} opacity=".35">
      {[0, 1, 2, 3].map((i) => (
        <path key={`h${i}`} d={`M0,${y + i * 54} H${STAGE.w}`} />
      ))}
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
        <path key={`v${i}`} d={`M${i * 150 - 100},${y} L${i * 150 - 220},${STAGE.h}`} />
      ))}
    </g>
  )
}

/** Cross-boards on the floor: their spacing grows toward the viewer. */
function FloorBoards({ y }: { y: number }) {
  const rows = [0.08, 0.2, 0.36, 0.56, 0.8]
  return (
    <g opacity=".22" stroke="#140d08" strokeWidth={1.6}>
      {rows.map((t, i) => (
        <path key={i} d={`M0,${y + (STAGE.h - y) * t} H${STAGE.w}`} opacity={0.5 + i * 0.08} />
      ))}
      {Array.from({ length: 14 }).map((_, i) => {
        const x = 30 + i * 92
        return <path key={`g${i}`} d={`M${x},${y} Q${x - 14},${y + 110} ${x - 30},${STAGE.h}`} stroke="#f0d3a8" strokeWidth=".8" opacity=".12" />
      })}
    </g>
  )
}

function Contact({ cx, cy, rx, ry = 13, opacity = 0.5 }: { cx: number; cy: number; rx: number; ry?: number; opacity?: number }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="url(#ps-contact)" opacity={opacity} />
}

// ---------------------------------------------------------------- rooms

function Living() {
  return (
    <g>
      {/* rug */}
      <ellipse cx={610} cy={712} rx={338} ry={70} fill="#3f1f1d" opacity=".55" />
      <ellipse cx={610} cy={704} rx={332} ry={74} fill="#6e3532" />
      <ellipse cx={610} cy={704} rx={332} ry={74} fill="none" stroke="#4a2321" strokeWidth={5} />
      <ellipse cx={610} cy={704} rx={300} ry={64} fill="none" stroke="#9c6b3e" strokeWidth={2} opacity=".7" />
      <ellipse cx={610} cy={704} rx={264} ry={54} fill="none" stroke="#c9a05a" strokeWidth={5} opacity=".65" />
      <path d="M470,704 Q610,668 750,704" fill="none" stroke="#d9b26a" strokeWidth={2.5} opacity=".35" />
      {Array.from({ length: 13 }).map((_, i) => (
        <path key={i} d={`M${444 + i * 26},${765 + Math.sin(i) * 3} l-5,10`} stroke="#d9b26a" strokeWidth={2} opacity=".38" />
      ))}

      {/* television on its cabinet */}
      <g>
        <Contact cx={240} cy={566} rx={112} ry={16} />
        <rect x={172} y={292} width={136} height={118} rx={7} fill="#171a1e" stroke="#0c0e10" strokeWidth={4} />
        <rect x={180} y={300} width={120} height={102} rx={4} fill="#263141" />
        <path d="M188,318 Q220,302 270,306" stroke="#4a627d" strokeWidth={3} opacity=".5" fill="none" />
        <rect x={230} y={410} width={20} height={18} fill="#0c0e10" />
        <rect x={152} y={428} width={186} height={132} rx={8} fill="#6b4426" stroke="#3d2515" strokeWidth={3} />
        <rect x={160} y={436} width={170} height={116} rx={4} fill="#7f512d" />
        <path d="M160,446 H330" stroke="#a9793f" strokeWidth={1.8} opacity=".5" />
        <path d="M160,548 H330" stroke="#4a2d18" strokeWidth={3} />
        <rect x={170} y={554} width={14} height={18} rx={3} fill="#4a2d18" />
        <rect x={306} y={554} width={14} height={18} rx={3} fill="#4a2d18" />
        <rect x={168} y={442} width={20} height={22} rx={3} fill="#c9a05a" opacity=".45" />
        <path d="M168,520 Q210,512 255,516" stroke="#a9793f" strokeWidth={1.6} fill="none" opacity=".35" />
      </g>

      {/* couch */}
      <g>
        <Contact cx={548} cy={578} rx={330} ry={24} opacity={0.6} />
        <path d="M246,560 Q240,386 278,368 L810,368 Q850,386 844,560 Q844,574 826,574 L264,574 Q246,574 246,560 Z" fill="#6e3532" stroke="#4a2422" strokeWidth={4} />
        <path d="M270,398 Q270,380 294,378 H520 Q540,380 540,398 V518 Q540,528 528,528 H282 Q270,528 270,518 Z" fill="#8a4642" stroke="#5c2a27" strokeWidth={3} />
        <path d="M560,398 Q560,380 584,378 H804 Q824,386 824,404 V518 Q824,528 812,528 H572 Q560,528 560,518 Z" fill="#87413d" stroke="#5c2a27" strokeWidth={3} />
        <path d="M288,398 Q330,390 384,391 M576,398 Q640,389 700,391" fill="none" stroke="#b8645e" strokeWidth={2.6} opacity=".45" />
        <path d="M288,514 Q392,520 524,514 M576,514 Q700,520 806,514" fill="none" stroke="#5c2a27" strokeWidth={3} opacity=".7" />
        <path d="M214,574 Q208,432 242,420 Q268,412 286,432 L286,574 Z" fill="#7c3b37" stroke="#4a2422" strokeWidth={4} />
        <path d="M842,574 Q850,432 816,420 Q790,412 772,432 L772,574 Z" fill="#7c3b37" stroke="#4a2422" strokeWidth={4} />
        <path d="M224,446 Q222,504 224,562" stroke="#a8524c" strokeWidth={3.2} opacity=".55" fill="none" />
        <path d="M832,446 Q834,504 832,562" stroke="#a8524c" strokeWidth={3.2} opacity=".55" fill="none" />
        <path d="M250,574 Q250,550 274,548 L800,548 Q840,550 840,574 L840,584 Q840,600 820,600 L270,600 Q250,600 250,584 Z" fill="#5c2a27" />
        <path d="M264,562 Q548,572 828,562" fill="none" stroke="#8a4642" strokeWidth={2.6} opacity=".65" />
        <rect x={284} y={596} width={24} height={28} rx={5} fill="#3d2515" />
        <rect x={788} y={596} width={24} height={28} rx={5} fill="#3d2515" />
        <circle cx={272} cy={568} r={9} fill="#4a2422" />
        <circle cx={828} cy={568} r={9} fill="#4a2422" />
      </g>

      {/* coffee table */}
      <g>
        <Contact cx={614} cy={724} rx={224} ry={18} opacity={0.55} />
        <rect x={398} y={590} width={432} height={42} rx={9} fill="#7f512d" stroke="#4a2d18" strokeWidth={3} />
        <rect x={398} y={590} width={432} height={34} rx={9} fill="#8f5d34" />
        <path d="M416,600 Q500,594 580,596 M640,596 Q720,592 806,599" stroke="#b98b52" strokeWidth={2} fill="none" opacity=".5" />
        <path d="M398,628 H830" stroke="#4a2d18" strokeWidth={2.4} opacity=".8" />
        <rect x={420} y={630} width={388} height={58} fill="#6b4426" />
        <path d="M520,630 V688 M720,630 V688" stroke="#4f321b" strokeWidth={2.4} />
        <rect x={430} y={688} width={20} height={36} fill="#4a2d18" />
        <rect x={778} y={688} width={20} height={36} fill="#4a2d18" />
        <rect x={462} y={702} width={306} height={12} rx={4} fill="#5a381f" />
        <path d="M470,706 Q560,700 650,702" stroke="#a9793f" strokeWidth={1.6} fill="none" opacity=".35" />
      </g>

      {/* armchair */}
      <g>
        <Contact cx={990} cy={636} rx={120} ry={18} opacity={0.55} />
        <path d="M898,558 Q892,454 934,446 H1058 Q1096,456 1092,558 Q1092,570 1076,570 H914 Q898,570 898,558 Z" fill="#7c3b37" stroke="#4a2422" strokeWidth={4} />
        <path d="M914,474 Q914,458 936,458 H1052 Q1074,462 1074,478 V552 Q1074,560 1064,560 H924 Q914,560 914,550 Z" fill="#8a4642" />
        <path d="M930,478 Q976,470 1012,472" stroke="#b8645e" strokeWidth={2.2} fill="none" opacity=".5" />
        <path d="M884,554 Q880,494 900,488 Q916,484 924,500 L924,554 Z" fill="#6e3532" stroke="#4a2422" strokeWidth={3.5} />
        <path d="M1064,554 Q1068,494 1048,488 Q1032,484 1024,500 L1024,554 Z" fill="#6e3532" stroke="#4a2422" strokeWidth={3.5} />
        <rect x={912} y={554} width={156} height={62} rx={12} fill="#6e3532" stroke="#4a2422" strokeWidth={3} />
        <rect x={924} y={618} width={18} height={22} rx={3} fill="#3d2515" />
        <rect x={1048} y={618} width={18} height={22} rx={3} fill="#3d2515" />
      </g>

      {/* plant */}
      <g>
        <Contact cx={1128} cy={514} rx={42} ry={9} />
        <path d="M1112,500 C1104,466 1118,448 1128,430 C1130,454 1126,472 1122,500 Z" fill="#3f7a3a" />
        <path d="M1134,500 C1138,464 1154,446 1160,426 C1160,454 1150,480 1146,500 Z" fill="#4f8f49" />
        <path d="M1124,500 C1116,474 1101,464 1094,456 C1102,470 1110,484 1114,500 Z" fill="#61a758" />
        <ellipse cx={1128} cy={502} rx={38} ry={14} fill="#5f3a1e" opacity=".6" />
        <path d="M1094,490 H1162 L1154,522 Q1128,530 1102,522 Z" fill="#8a5a2c" stroke="#4a2d18" strokeWidth={3} />
        <rect x={1090} y={486} width={76} height={16} rx={6} fill="#a9713c" stroke="#4a2d18" strokeWidth={2.5} />
        <path d="M1104,510 Q1128,518 1152,510" fill="none" stroke="#6b4426" strokeWidth={2} />
      </g>

      {/* picture above the couch */}
      <g>
        <rect x={330} y={178} width={112} height={82} rx={4} fill="#4a2d18" />
        <rect x={337} y={185} width={98} height={68} fill="#1d2b50" />
        <circle cx={410} cy={202} r={9} fill="#e9edd9" />
        <path d="M337,253 L372,218 L398,246 L420,226 L435,253 Z" fill="#3a4160" />
        <path d="M337,253 H435" stroke="#6b4426" strokeWidth={2} />
      </g>

      {/* floor lamp, unlit, behind the armchair */}
      <g>
        <Contact cx={1094} cy={504} rx={28} ry={6} opacity={0.6} />
        <rect x={1092} y={310} width={4} height={190} fill="#3d3a36" />
        <path d="M1072,310 L1116,310 L1108,274 L1080,274 Z" fill="#8f6a3f" />
        <path d="M1082,278 L1090,306" stroke="#c9a05a" strokeWidth={2} opacity=".3" />
      </g>
    </g>
  )
}

function Kitchen() {
  return (
    <g>
      <FloorTiles y={566} color="#2a2019" />

      {/* tiled backsplash */}
      <g stroke="#33413a" strokeWidth={1.4}>
        {Array.from({ length: 4 }).map((_, r) =>
          Array.from({ length: 12 }).map((_, c) => (
            <rect
              key={`${r}-${c}`}
              x={175 + c * 72 + (r % 2) * 36}
              y={358 + r * 24}
              width={70}
              height={22}
              fill={c % 3 === 1 && r % 2 === 0 ? '#42534a' : '#3d4c43'}
            />
          )),
        )}
      </g>
      <path d="M164,452 H1040" stroke="#2d372f" strokeWidth={4} opacity=".8" />

      {/* upper cabinet */}
      <g>
        <Contact cx={290} cy={360} rx={128} ry={8} opacity={0.35} />
        <rect x={170} y={180} width={240} height={174} rx={6} fill="#6d4a2a" stroke="#3d2515" strokeWidth={3} />
        <rect x={178} y={188} width={224} height={158} rx={3} fill="#805632" />
        <path d="M300,188 V346" stroke="#5b3a1e" strokeWidth={3} />
        <rect x={186} y={196} width={104} height={142} rx={2} fill="#8b5d36" stroke="#5b3a1e" strokeWidth={1.6} />
        <rect x={310} y={196} width={84} height={142} rx={2} fill="#8b5d36" stroke="#5b3a1e" strokeWidth={1.6} />
        <path d="M194,204 Q232,198 278,200 M318,204 Q350,198 386,201" stroke="#a9793f" strokeWidth={2} fill="none" opacity=".5" />
        <circle cx={286} cy={270} r={4} fill="#c9a05a" />
        <circle cx={314} cy={270} r={4} fill="#c9a05a" />
        <rect x={170} y={174} width={240} height={9} rx={3} fill="#5b3a1e" />
        <path d="M170,354 H410" stroke="#4f321b" strokeWidth={3} />
      </g>

      {/* range hood */}
      <g>
        <path d="M432,282 H568 L556,330 H444 Z" fill="#5d6468" stroke="#2f3437" strokeWidth={3} />
        <rect x={492} y={250} width={16} height={34} fill="#5d6468" stroke="#2f3437" strokeWidth={2} />
        <path d="M448,320 H552" stroke="#8fa4ad" strokeWidth={2} opacity=".5" />
      </g>

      {/* counter run */}
      <g>
        <Contact cx={600} cy={566} rx={450} ry={12} opacity={0.4} />
        <rect x={150} y={452} width={900} height={22} rx={4} fill="#8a6a45" stroke="#4a2d18" strokeWidth={3} />
        <rect x={150} y={452} width={900} height={8} rx={4} fill="#b08a5a" opacity=".65" />
        <rect x={150} y={474} width={900} height={86} fill="#6d4a2a" />
        <path d="M252,474 V548 M360,474 V548 M612,474 V548 M742,474 V548 M850,474 V548 M950,474 V548" stroke="#4f321b" strokeWidth={3} />
        <rect x={166} y={482} width={78} height={58} rx={2} fill="#7d5330" stroke="#4f321b" strokeWidth={1.4} />
        <rect x={266} y={482} width={84} height={58} rx={2} fill="#7d5330" stroke="#4f321b" strokeWidth={1.4} />
        <rect x={624} y={486} width={108} height={54} rx={2} fill="#7d5330" stroke="#4f321b" strokeWidth={1.4} />
        <rect x={858} y={482} width={84} height={58} rx={2} fill="#7d5330" stroke="#4f321b" strokeWidth={1.4} />
        <path d="M172,516 H238 M272,516 H338 M632,514 H718 M864,514 H936" stroke="#4a2d18" strokeWidth={2.4} opacity=".8" />
        <rect x={150} y={548} width={900} height={12} fill="#3d2515" />
        <rect x={150} y={548} width={900} height={2} fill="#000" opacity=".3" />
      </g>

      {/* sink */}
      <g>
        <rect x={618} y={448} width={148} height={84} rx={8} fill="#8fa4ad" stroke="#4f5f66" strokeWidth={3} />
        <rect x={628} y={458} width={128} height={64} rx={6} fill="#546d79" />
        <ellipse cx={692} cy={490} rx={54} ry={24} fill="#2d3f49" />
        <path d="M692,448 Q692,410 724,410 Q752,410 752,438" fill="none" stroke="#a9b6bc" strokeWidth={7} strokeLinecap="round" />
        <circle cx={752} cy={442} r={5} fill="#d7e2e7" />
        <path d="M636,466 Q654,458 676,460" stroke="#9fb6c4" strokeWidth={2} fill="none" opacity=".6" />
      </g>

      {/* stove + oven body */}
      <g>
        <Contact cx={500} cy={566} rx={100} ry={10} opacity={0.4} />
        <rect x={418} y={452} width={164} height={108} rx={5} fill="#5d6468" stroke="#2f3437" strokeWidth={3} />
        <rect x={428} y={462} width={144} height={18} rx={4} fill="#2f3437" />
        {[446, 490, 534].map((cx, i) => (
          <circle key={i} cx={cx} cy={471} r={7} fill="#1d2225" stroke="#8fa4ad" strokeWidth={2} />
        ))}
        <path d="M446,471 H534" stroke="#8fa4ad" strokeWidth={2} opacity=".4" />
        <path d="M530,471 Q560,471 560,500 L560,552" fill="none" stroke="#8fa4ad" strokeWidth={3} opacity=".45" />
        <path d="M418,548 H582" stroke="#2f3437" strokeWidth={4} />
        {/* kettle */}
        <g>
          <ellipse cx={462} cy={434} rx={26} ry={18} fill="#a9b6bc" stroke="#3d4a50" strokeWidth={2.5} />
          <path d="M438,432 Q426,420 444,414" fill="none" stroke="#3d4a50" strokeWidth={5} />
          <path d="M486,430 Q500,428 498,414 Q494,404 484,408" fill="none" stroke="#3d4a50" strokeWidth={4} />
          <path d="M448,418 Q462,408 476,418" fill="none" stroke="#d7e2e7" strokeWidth={3} />
        </g>
      </g>

      {/* refrigerator body */}
      <g>
        <Contact cx={936} cy={564} rx={104} ry={15} opacity={0.55} />
        <rect x={850} y={280} width={170} height={280} rx={7} fill="#a9b6bc" stroke="#4f5f66" strokeWidth={3} />
        <rect x={858} y={288} width={154} height={264} rx={4} fill="#c4d3da" />
        <path d="M858,376 H1012" stroke="#8fa4ad" strokeWidth={2.6} />
        <rect x={862} y={292} width={146} height={80} rx={3} fill="#d7e2e7" />
        <path d="M858,380 H1012" stroke="#ffffff" strokeWidth={2} opacity=".6" />
        <path d="M1016,290 V558" stroke="#6d7d85" strokeWidth={4} />
        <path d="M1018,376 H1024 V500 H1018" fill="none" stroke="#e7eef1" strokeWidth={3} opacity=".7" />
      </g>

      {/* island */}
      <g>
        <Contact cx={610} cy={714} rx={248} ry={18} opacity={0.55} />
        <rect x={380} y={590} width={460} height={32} rx={8} fill="#8a6a45" stroke="#4a2d18" strokeWidth={3} />
        <rect x={380} y={590} width={460} height={10} rx={6} fill="#b08a5a" opacity=".6" />
        <rect x={394} y={622} width={432} height={76} fill="#6d4a2a" />
        <path d="M470,622 V698 M700,622 V698" stroke="#4f321b" strokeWidth={3} />
        <rect x={414} y={632} width={42} height={54} rx={2} fill="#7d5330" stroke="#4f321b" strokeWidth={1.4} />
        <rect x={730} y={632} width={76} height={54} rx={2} fill="#7d5330" stroke="#4f321b" strokeWidth={1.4} />
        <rect x={394} y={698} width={432} height={12} fill="#3d2515" />
        <path d="M410,604 Q500,598 600,600" stroke="#c39a62" strokeWidth={2.4} fill="none" opacity=".55" />
      </g>

      {/* hanging pots */}
      <g stroke="#3d4a50" strokeWidth={3} fill="none">
        <path d="M830,180 V240 M870,180 V258 M910,180 V232" />
        <path d="M812,242 Q830,258 848,242" fill="#8fa4ad" stroke="#3d4a50" strokeWidth={2.5} />
        <path d="M852,260 Q870,276 888,260" fill="#a9b6bc" stroke="#3d4a50" strokeWidth={2.5} />
        <path d="M894,234 Q910,250 926,234" fill="#8fa4ad" stroke="#3d4a50" strokeWidth={2.5} />
      </g>
    </g>
  )
}

function Dining() {
  return (
    <g>
      <Contact cx={600} cy={720} rx={300} ry={26} opacity={0.32} />
      {/* chandelier, unlit */}
      <g>
        <line x1={600} y1={72} x2={600} y2={150} stroke="#3a2a1d" strokeWidth={3} />
        <path d="M548,150 H652 L630,180 H570 Z" fill="#6b4a2a" stroke="#3a2a1d" strokeWidth={2.5} />
        <ellipse cx={600} cy={206} rx={76} ry={18} fill="none" stroke="#8a6a45" strokeWidth={3} />
        {[540, 580, 620, 660].map((x) => (
          <g key={x}>
            <rect x={x - 3} y={184} width={6} height={20} rx={2} fill="#d9c2a6" />
            <ellipse cx={x} cy={180} rx={3} ry={6} fill="#f4e6c4" opacity=".5" />
          </g>
        ))}
      </g>

      {/* china cabinet */}
      <g>
        <Contact cx={210} cy={564} rx={100} ry={14} opacity={0.5} />
        <rect x={120} y={260} width={180} height={300} rx={5} fill="#6b4426" stroke="#3d2515" strokeWidth={3} />
        <rect x={128} y={268} width={164} height={284} rx={3} fill="#805632" />
        <path d="M128,352 H292 M128,448 H292" stroke="#4f321b" strokeWidth={3} />
        <rect x={142} y={282} width={136} height={54} rx={2} fill="#3a2a1d" />
        <rect x={142} y={370} width={136} height={62} rx={2} fill="#3a2a1d" />
        <path d="M146,282 Q210,296 274,282" fill="none" stroke="#b98b52" strokeWidth={2} opacity=".5" />
        <circle cx={206} cy={538} r={4} fill="#c9a05a" />
        <circle cx={216} cy={538} r={4} fill="#c9a05a" />
      </g>

      {/* sideboard */}
      <g>
        <Contact cx={988} cy={566} rx={106} ry={12} opacity={0.5} />
        <rect x={896} y={420} width={190} height={140} rx={6} fill="#6b4426" stroke="#3d2515" strokeWidth={3} />
        <rect x={905} y={430} width={172} height={122} rx={3} fill="#805632" />
        <path d="M905,480 H1077" stroke="#4f321b" strokeWidth={3} />
        <rect x={918} y={438} width={42} height={26} rx={3} fill="#c9a05a" opacity=".4" />
        <path d="M918,560 H1077" stroke="#4a2d18" strokeWidth={2} />
        <rect x={914} y={560} width={16} height={18} fill="#4a2d18" />
        <rect x={1050} y={560} width={16} height={18} fill="#4a2d18" />
      </g>

      {/* far chairs peeking above the table */}
      <g>
        <rect x={402} y={378} width={78} height={90} rx={14} fill="#5d3a24" stroke="#3d2515" strokeWidth={3} />
        <rect x={414} y={392} width={54} height={60} rx={8} fill="#7a4e2d" />
        <rect x={720} y={378} width={78} height={90} rx={14} fill="#5d3a24" stroke="#3d2515" strokeWidth={3} />
        <rect x={732} y={392} width={54} height={60} rx={8} fill="#7a4e2d" />
      </g>

      {/* table + cloth */}
      <g>
        <rect x={252} y={460} width={696} height={42} rx={7} fill="#6b4426" stroke="#3d2515" strokeWidth={4} />
        <rect x={268} y={502} width={664} height={98} fill="#d9c2a6" />
        <path d="M268,502 Q600,520 932,502" fill="none" stroke="#c4a47e" strokeWidth={4} />
        <path d="M320,506 V596 M430,510 V600 M600,512 V600 M770,510 V600 M880,506 V596" stroke="#c9ad88" strokeWidth={2} opacity=".6" />
        <path d="M276,590 Q600,606 924,590" fill="none" stroke="#b99a72" strokeWidth={3} />
        <rect x={300} y={600} width={24} height={64} fill="#5d3a24" />
        <rect x={876} y={600} width={24} height={64} fill="#5d3a24" />
      </g>

      {/* near chairs */}
      <g>
        <rect x={300} y={586} width={104} height={24} rx={5} fill="#5d3a24" stroke="#3d2515" strokeWidth={3} />
        <rect x={310} y={610} width={16} height={98} fill="#4a2d18" />
        <rect x={378} y={610} width={16} height={98} fill="#4a2d18" />
        <rect x={288} y={544} width={24} height={80} rx={8} fill="#6b4426" />
        <rect x={392} y={544} width={24} height={80} rx={8} fill="#6b4426" />
        <rect x={316} y={560} width={72} height={30} rx={8} fill="#7a4e2d" />
      </g>
      <g>
        <rect x={796} y={586} width={104} height={24} rx={5} fill="#5d3a24" stroke="#3d2515" strokeWidth={3} />
        <rect x={806} y={610} width={16} height={98} fill="#4a2d18" />
        <rect x={874} y={610} width={16} height={98} fill="#4a2d18" />
        <rect x={784} y={544} width={24} height={80} rx={8} fill="#6b4426" />
        <rect x={888} y={544} width={24} height={80} rx={8} fill="#6b4426" />
        <rect x={812} y={560} width={72} height={30} rx={8} fill="#7a4e2d" />
      </g>

      {/* wall sconce on the free stretch of wall */}
      <g>
        <rect x={346} y={252} width={28} height={10} rx={4} fill="#8a6a45" />
        <path d="M350,262 L344,282 L376,282 L370,262 Z" fill="#6b4a2a" />
        <ellipse cx={360} cy={272} rx={14} ry={6} fill="#c9a05a" opacity=".3" />
      </g>
    </g>
  )
}

function Bedroom() {
  return (
    <g>
      {/* rug under the foot of the bed */}
      <ellipse cx={820} cy={708} rx={258} ry={54} fill="#2f2742" opacity=".7" />
      <ellipse cx={820} cy={704} rx={250} ry={52} fill="#4a3d5e" opacity=".85" />
      <ellipse cx={820} cy={704} rx={250} ry={52} fill="none" stroke="#2f2742" strokeWidth={4} />
      <ellipse cx={820} cy={704} rx={200} ry={38} fill="none" stroke="#6e5d86" strokeWidth={2} opacity=".5" />

      {/* wardrobe */}
      <g>
        <Contact cx={230} cy={566} rx={118} ry={16} opacity={0.55} />
        <rect x={120} y={168} width={220} height={392} rx={6} fill="#5f4227" stroke="#352213" strokeWidth={4} />
        <rect x={130} y={178} width={200} height={372} rx={3} fill="#775231" />
        <path d="M230,178 V550" stroke="#4a301a" strokeWidth={4} />
        <rect x={140} y={188} width={82} height={352} rx={2} fill="#805a35" stroke="#4a301a" strokeWidth={1.6} />
        <rect x={238} y={188} width={82} height={352} rx={2} fill="#7b5532" stroke="#4a301a" strokeWidth={1.6} />
        <path d="M148,196 Q178,192 212,194 M246,196 Q278,192 312,194" stroke="#9a6b3f" strokeWidth={2.2} fill="none" opacity=".45" />
        <rect x={120} y={552} width={220} height={14} rx={3} fill="#4a301a" />
        <rect x={112} y={162} width={236} height={10} rx={3} fill="#4a301a" />
        <circle cx={218} cy={364} r={4} fill="#c9a05a" />
        <circle cx={242} cy={364} r={4} fill="#c9a05a" />
      </g>

      {/* bed */}
      <g>
        <Contact cx={790} cy={582} rx={278} ry={22} opacity={0.6} />
        <rect x={468} y={300} width={112} height={262} rx={18} fill="#5f4227" stroke="#352213" strokeWidth={4} />
        <rect x={482} y={318} width={84} height={226} rx={14} fill="#775231" />
        <path d="M494,336 Q520,330 552,333 M494,468 Q520,462 552,465" stroke="#9a6b3f" strokeWidth={2} fill="none" opacity=".4" />
        <rect x={536} y={446} width={500} height={132} rx={18} fill="#3f3552" stroke="#2a2338" strokeWidth={4} />
        <rect x={542} y={426} width={488} height={126} rx={16} fill="#d9d0c0" stroke="#a99e8c" strokeWidth={3} />
        <path d="M560,448 Q800,432 1010,448" fill="none" stroke="#f2ebdf" strokeWidth={4} opacity=".75" />
        <path d="M552,540 Q790,530 1022,540" fill="none" stroke="#c5baa7" strokeWidth={2.4} opacity=".6" />
        <path d="M536,558 H1036" stroke="#2a2338" strokeWidth={5} />
        <rect x={552} y={556} width={468} height={22} rx={4} fill="#4a3d5e" />
        <path d="M690,574 Q812,562 936,574" fill="none" stroke="#433654" strokeWidth={4} opacity=".6" />
        <rect x={568} y={578} width={22} height={34} rx={3} fill="#3d2515" />
        <rect x={986} y={578} width={22} height={34} rx={3} fill="#3d2515" />
        {/* second pillow, behind the movable one */}
        <rect x={690} y={414} width={104} height={62} rx={18} fill="#e6ddcf" stroke="#b4a894" strokeWidth={2.6} />
        <path d="M702,430 Q742,422 780,430" fill="none" stroke="#fbf6ea" strokeWidth={3} opacity=".8" />
        <path d="M708,462 Q742,468 776,462" fill="none" stroke="#b4a894" strokeWidth={2} opacity=".55" />
      </g>

      {/* nightstand */}
      <g>
        <Contact cx={420} cy={596} rx={72} ry={10} opacity={0.55} />
        <rect x={360} y={500} width={120} height={90} rx={5} fill="#5f4227" stroke="#352213" strokeWidth={3} />
        <rect x={368} y={508} width={104} height={74} rx={3} fill="#775231" />
        <rect x={378} y={534} width={84} height={42} rx={2} fill="#805a35" stroke="#4a301a" strokeWidth={1.4} />
        <rect x={360} y={500} width={120} height={12} rx={3} fill="#8a5f36" />
        <path d="M370,504 H470" stroke="#a9793f" strokeWidth={1.6} opacity=".5" />
        <rect x={368} y={586} width={16} height={16} fill="#3d2515" />
        <rect x={456} y={586} width={16} height={16} fill="#3d2515" />
        <circle cx={420} cy={552} r={4} fill="#c9a05a" />
        <rect x={382} y={474} width={30} height={22} rx={2} fill="#7a4e2d" transform="rotate(-4 397 485)" />
        <rect x={418} y={470} width={36} height={24} rx={2} fill="#8a5f36" transform="rotate(3 436 482)" />
      </g>

      {/* picture above the nightstand */}
      <g>
        <rect x={368} y={300} width={80} height={66} rx={4} fill="#352213" />
        <rect x={374} y={306} width={68} height={54} fill="#1d2b50" />
        <circle cx={426} cy={320} r={7} fill="#e9edd9" />
        <path d="M374,360 L396,332 L412,348 L426,330 L442,360 Z" fill="#3a4160" />
      </g>

      {/* slipper-side floor lamp */}
      <g>
        <Contact cx={1138} cy={514} rx={30} ry={6} opacity={0.55} />
        <rect x={1136} y={360} width={4} height={150} fill="#3d3a36" />
        <path d="M1114,360 L1160,360 L1152,322 L1122,322 Z" fill="#8a6b8f" />
        <path d="M1126,328 L1134,354" stroke="#c9a05a" strokeWidth={2} opacity=".25" />
      </g>

      {/* soft rug under the slippers */}
      <g>
        <ellipse cx={1056} cy={706} rx={118} ry={26} fill="#3a3249" opacity=".55" />
        <ellipse cx={1056} cy={704} rx={112} ry={23} fill="#524563" opacity=".6" />
        <ellipse cx={1056} cy={704} rx={92} ry={16} fill="none" stroke="#7b6a91" strokeWidth={1.6} opacity=".4" />
      </g>
    </g>
  )
}

function Playroom() {
  return (
    <g>
      {/* pennant banner */}
      <g>
        <path d="M180,98 Q600,150 1020,98" fill="none" stroke="#3a2a1d" strokeWidth={2.4} />
        {Array.from({ length: 12 }).map((_, i) => {
          const t = i / 11
          const x = 180 + t * 840
          const y = 98 + Math.sin(t * Math.PI) * 42
          return <path key={i} d={`M${x - 16},${y} L${x + 16},${y} L${x},${y + 34} Z`} fill={['#e0a54b', '#c9543f', '#4f8f49', '#4a7de0', '#9a5fd0'][i % 5]} opacity=".9" />
        })}
      </g>

      {/* drawings on the wall */}
      <g>
        {[
          { x: 700, y: 312, rot: -4 },
          { x: 794, y: 300, rot: 3 },
          { x: 888, y: 316, rot: -2 },
        ].map((d, i) => (
          <g key={i} transform={`rotate(${d.rot} ${d.x + 34} ${d.y + 40})`}>
            <rect x={d.x} y={d.y} width={68} height={80} fill="#f2ebdf" opacity=".8" />
            <rect x={d.x + 5} y={d.y + 5} width={58} height={70} fill="none" stroke="#b8a58c" strokeWidth={1.4} opacity=".6" />
            <path d={`M${d.x + 10},${d.y + 62} L${d.x + 26},${d.y + 34} L${d.x + 38},${d.y + 50} L${d.x + 48},${d.y + 28} L${d.x + 58},${d.y + 62} Z`} fill={['#4f8f49', '#c9543f', '#4a7de0'][i]} opacity=".7" />
            <circle cx={d.x + 54} cy={d.y + 18} r={5} fill="#e0a54b" opacity=".8" />
          </g>
        ))}
      </g>

      {/* shelf with toy bins */}
      <g>
        <Contact cx={936} cy={472} rx={118} ry={10} opacity={0.4} />
        <rect x={820} y={200} width={230} height={270} rx={5} fill="#3d4a50" stroke="#233036" strokeWidth={3} />
        <rect x={828} y={208} width={214} height={254} fill="#33434a" />
        <path d="M828,260 H1042 M828,340 H1042 M828,420 H1042" stroke="#6d858f" strokeWidth={4} />
        <rect x={844} y={222} width={42} height={34} rx={4} fill="#c9543f" opacity=".8" />
        <rect x={892} y={228} width={36} height={28} rx={4} fill="#e0a54b" opacity=".8" />
        <rect x={940} y={224} width={48} height={32} rx={4} fill="#4f8f49" opacity=".8" />
        <rect x={842} y={276} width={54} height={58} rx={4} fill="#4a7de0" opacity=".7" />
        <rect x={908} y={282} width={44} height={52} rx={4} fill="#9a5fd0" opacity=".7" />
        <rect x={846} y={350} width={50} height={62} rx={4} fill="#e0a54b" opacity=".55" />
        <rect x={912} y={352} width={46} height={58} rx={4} fill="#4f8f49" opacity=".55" />
        <path d="M836,430 H1034" stroke="#233036" strokeWidth={3} />
      </g>

      {/* toy chest lower body */}
      <g>
        <Contact cx={286} cy={630} rx={122} ry={16} opacity={0.55} />
        <path d="M182,540 Q286,528 392,540 L386,620 Q286,634 188,620 Z" fill="#7a4a24" stroke="#3d2515" strokeWidth={3} />
        <path d="M194,552 Q286,542 380,552" fill="none" stroke="#b98247" strokeWidth={2} opacity=".45" />
        <rect x={196} y={620} width={18} height={14} rx={3} fill="#3d2515" />
        <rect x={358} y={620} width={18} height={14} rx={3} fill="#3d2515" />
      </g>

      {/* play table */}
      <g>
        <Contact cx={575} cy={666} rx={152} ry={14} opacity={0.55} />
        <rect x={430} y={540} width={290} height={30} rx={8} fill="#8a5f36" stroke="#4a301a" strokeWidth={3} />
        <rect x={430} y={540} width={290} height={9} rx={6} fill="#b98b52" opacity=".55" />
        <rect x={442} y={570} width={266} height={14} fill="#6b4426" />
        <rect x={454} y={584} width={18} height={74} rx={3} fill="#5f4227" />
        <rect x={678} y={584} width={18} height={74} rx={3} fill="#5f4227" />
        <rect x={466} y={596} width={212} height={12} rx={4} fill="#4a301a" />
        <path d="M450,548 Q520,542 590,544" stroke="#c39a62" strokeWidth={2.2} fill="none" opacity=".5" />
      </g>

      {/* beanbag base */}
      <g>
        <Contact cx={846} cy={658} rx={112} ry={22} opacity={0.6} />
        <ellipse cx={846} cy={646} rx={102} ry={54} fill="#2d2540" opacity=".75" />
        <ellipse cx={846} cy={640} rx={96} ry={44} fill="#3f3552" opacity=".9" />
        <path d="M770,648 Q846,676 922,648" fill="none" stroke="#2a2338" strokeWidth={4} opacity=".8" />
      </g>

      {/* blocks and a ball on the floor */}
      <g>
        <ellipse cx={730} cy={730} rx={54} ry={10} fill="url(#ps-contact)" opacity=".55" />
        <rect x={704} y={694} width={26} height={26} rx={4} fill="#e0a54b" stroke="#8a6520" strokeWidth={2} transform="rotate(-10 717 707)" />
        <rect x={734} y={708} width={22} height={22} rx={4} fill="#4a7de0" stroke="#2f4f9a" strokeWidth={2} />
        <circle cx={770} cy={710} r={12} fill="#c9543f" stroke="#7a2a22" strokeWidth={2} />
        <path d="M762,706 Q770,712 778,708" fill="none" stroke="#f0a090" strokeWidth={2} />
      </g>

      {/* baseboard shelf shadow */}
      <rect x={640} y={724} width={184} height={8} rx={4} fill="#0a0c0e" opacity=".25" />
    </g>
  )
}

function Laundry() {
  return (
    <g>
      {/* tiled upper wall */}
      <g fill="#445760" stroke="#384b54" strokeWidth={2} opacity=".65">
        {Array.from({ length: 5 }).map((_, r) =>
          Array.from({ length: 13 }).map((_, c) => (
            <rect key={`${r}-${c}`} x={155 + c * 70 + (r % 2) * 35} y={214 + r * 24} width={68} height={22} />
          )),
        )}
      </g>

      {/* pipes */}
      <g stroke="#6d858f" strokeWidth={6} fill="none" opacity=".5">
        <path d="M1000,64 V240 Q1000,260 980,260 M940,64 V220" />
        <path d="M220,64 V160 Q220,180 240,180" />
      </g>

      {/* washer and dryer bodies */}
      {[320, 568].map((cx, i) => (
        <g key={cx}>
          <Contact cx={cx} cy={566} rx={104} ry={12} opacity={0.5} />
          <rect x={cx - 100} y={360} width={200} height={200} rx={10} fill="#a9b6bc" stroke="#4f5f66" strokeWidth={3} />
          <rect x={cx - 92} y={368} width={184} height={184} rx={7} fill="#c9d3d8" />
          <rect x={cx - 74} y={374} width={148} height={26} rx={4} fill="#8fa4ad" />
          {[cx - 48, cx - 28].map((kx) => (
            <circle key={kx} cx={kx} cy={387} r={5} fill={i ? '#6d858f' : '#8fa4ad'} stroke="#4f5f66" strokeWidth={2} />
          ))}
          <rect x={cx + 34} y={380} width={34} height={10} rx={3} fill="#3a4a52" />
          <circle cx={cx} cy={475} r={76} fill="#8fa4ad" />
          <circle cx={cx} cy={475} r={70} fill="#a9b6bc" />
          <rect x={cx - 16} y={558} width={32} height={8} rx={3} fill="#4f5f66" />
        </g>
      ))}

      {/* shelf */}
      <g>
        <Contact cx={970} cy={434} rx={104} ry={10} opacity={0.4} />
        <rect x={880} y={280} width={180} height={150} rx={4} fill="#4f3d2c" stroke="#2e2218" strokeWidth={3} />
        <rect x={888} y={288} width={164} height={134} fill="#5f4a35" />
        <path d="M888,340 H1052 M888,396 H1052" stroke="#7a5f43" strokeWidth={3} />
        <rect x={900} y={300} width={36} height={30} rx={3} fill="#c9a05a" opacity=".6" />
        <rect x={944} y={304} width={26} height={26} rx={3} fill="#7fb3b8" opacity=".7" />
        <rect x={896} y={352} width={48} height={34} rx={3} fill="#c9d3d8" opacity=".5" />
        <rect x={956} y={356} width={38} height={30} rx={3} fill="#c9543f" opacity=".6" />
      </g>

      {/* ironing board against the right wall */}
      <g opacity=".85">
        <path d="M1088,430 L1128,430 L1128,600 L1092,600 Z" fill="#8fa4ad" transform="rotate(6 1108 515)" />
        <path d="M1090,560 L1140,560" stroke="#4f5f66" strokeWidth={5} />
      </g>

      {/* bucket */}
      <g>
        <Contact cx={717} cy={694} rx={40} ry={8} opacity={0.5} />
        <path d="M690,610 L744,610 L736,690 L698,690 Z" fill="#7fb3b8" stroke="#3f686d" strokeWidth={3} />
        <path d="M694,626 H740" stroke="#a9d3d7" strokeWidth={2.4} />
        <path d="M710,594 Q718,580 726,594" fill="none" stroke="#3f686d" strokeWidth={3} />
      </g>
    </g>
  )
}

function Hallway() {
  return (
    <g>
      {/* runner rug */}
      <path d="M430,704 L770,704 L810,754 L390,754 Z" fill="#6e3532" />
      <path d="M450,714 L750,714 L780,744 L420,744 Z" fill="none" stroke="#c9a05a" strokeWidth={3} opacity=".6" />

      {/* front door */}
      <g>
        <rect x={420} y={158} width={190} height={410} rx={6} fill="#4a301a" stroke="#2a1a0d" strokeWidth={4} />
        <rect x={431} y={169} width={168} height={388} rx={3} fill="#8a5f36" />
        <rect x={446} y={188} width={138} height={126} rx={4} fill="#1d2b50" stroke="#4a301a" strokeWidth={3} />
        <circle cx={532} cy={214} r={9} fill="#e9edd9" opacity=".75" />
        <path d="M446,298 L490,255 L520,280 L546,244 L584,298 Z" fill="#2a3a5c" />
        <path d="M431,330 H599" stroke="#6b4426" strokeWidth={3} />
        <rect x={450} y={356} width={130} height={88} rx={3} fill="#7a4e2d" />
        <rect x={460} y={368} width={110} height={64} rx={2} fill="#97633a" opacity=".7" />
        <rect x={450} y={468} width={130} height={64} rx={3} fill="#7a4e2d" />
        <rect x={460} y={480} width={110} height={40} rx={2} fill="#97633a" opacity=".7" />
        <circle cx={578} cy={352} r={7} fill="#c9a05a" />
        <rect x={600} y={430} width={20} height={8} rx={3} fill="#4a301a" />
        <rect x={410} y={560} width={210} height={14} rx={4} fill="#5f4227" />
      </g>

      {/* coat hooks + rail */}
      <g>
        <rect x={722} y={296} width={196} height={12} rx={4} fill="#6b4426" />
        {[748, 806, 864, 912].map((x) => (
          <g key={x}>
            <path d={`M${x},308 V326`} stroke="#3d2515" strokeWidth={4} />
            <circle cx={x} cy={330} r={4.5} fill="#c9a05a" />
          </g>
        ))}
        <path d="M740,330 Q744,360 738,380" fill="none" stroke="#2a1a0d" strokeWidth={3} opacity=".5" />
      </g>

      {/* bench */}
      <g>
        <Contact cx={982} cy={630} rx={110} ry={12} opacity={0.5} />
        <rect x={896} y={544} width={190} height={22} rx={5} fill="#5f4227" stroke="#352213" strokeWidth={3} />
        <rect x={906} y={566} width={22} height={82} fill="#4a301a" />
        <rect x={1054} y={566} width={22} height={82} fill="#4a301a" />
        <rect x={896} y={620} width={190} height={16} rx={4} fill="#5f4227" />
        <path d="M920,590 H1062" stroke="#6b4426" strokeWidth={3} opacity=".7" />
      </g>

      {/* closet */}
      <g>
        <Contact cx={220} cy={568} rx={112} ry={12} opacity={0.5} />
        <rect x={120} y={168} width={210} height={400} rx={5} fill="#4a301a" stroke="#2a1a0d" strokeWidth={4} />
        <rect x={130} y={178} width={190} height={382} rx={3} fill="#6b4426" />
        <path d="M225,178 V560" stroke="#4a301a" strokeWidth={3} />
        <rect x={140} y={190} width={36} height={120} rx={3} fill="#8a5f36" opacity=".5" />
        <rect x={276} y={190} width={34} height={120} rx={3} fill="#8a5f36" opacity=".5" />
        <circle cx={214} cy={360} r={4} fill="#c9a05a" />
        <circle cx={238} cy={360} r={4} fill="#c9a05a" />
      </g>

      {/* pictures */}
      <g>
        <rect x={340} y={236} width={56} height={70} rx={3} fill="#2a1a0d" />
        <rect x={345} y={241} width={46} height={60} fill="#3a4160" />
        <circle cx={370} cy={256} r={6} fill="#e9edd9" opacity=".7" />
        <rect x={708} y={158} width={70} height={82} rx={3} fill="#2a1a0d" />
        <rect x={714} y={164} width={58} height={70} fill="#3a4160" />
        <path d="M714,234 L736,206 L752,222 L766,202 L772,234 Z" fill="#5a6480" />
      </g>

      {/* pendant */}
      <g>
        <line x1={690} y1={0} x2={690} y2={96} stroke="#2a1a0d" strokeWidth={3} />
        <path d="M668,96 H712 L704,126 H676 Z" fill="#8a6a45" />
        <ellipse cx={690} cy={123} rx={12} ry={4} fill="#c9a05a" opacity=".35" />
      </g>
    </g>
  )
}

function Storage() {
  return (
    <g>
      <Contact cx={600} cy={722} rx={330} ry={30} opacity={0.3} />
      {/* shelves */}
      <g>
        <Contact cx={350} cy={474} rx={190} ry={12} opacity={0.35} />
        <rect x={170} y={190} width={370} height={280} rx={4} fill="#3d332a" stroke="#241d17" strokeWidth={3} />
        <rect x={178} y={198} width={354} height={264} fill="#4a3e33" />
        <path d="M178,270 H532 M178,370 H532 M178,440 H532" stroke="#6b5b4a" strokeWidth={4} />
        <path d="M180,270 L178,462 M530,270 L532,462" stroke="#241d17" strokeWidth={4} />
        <rect x={192} y={212} width={74} height={56} rx={3} fill="#a9713c" opacity=".85" />
        <path d="M192,236 H266" stroke="#7b4a24" strokeWidth={2.4} />
        <rect x={280} y={220} width={52} height={48} rx={3} fill="#8f5a2d" opacity=".85" />
        <rect x={344} y={208} width={70} height={60} rx={3} fill="#b98247" opacity=".7" />
        <rect x={424} y={224} width={44} height={44} rx={3} fill="#6b4426" opacity=".85" />
        <path d="M192,282 H266" stroke="#7b4a24" strokeWidth={1.8} opacity=".5" />
        <rect x={192} y={286} width={56} height={50} rx={3} fill="#8f5a2d" opacity=".6" />
      </g>

      {/* hanging bulb */}
      <g>
        <line x1={620} y1={0} x2={620} y2={110} stroke="#241d17" strokeWidth={3} />        <path d="M604,110 Q620,98 636,110 L632,132 Q620,142 608,132 Z" fill="#3a2f25" stroke="#1c1712" strokeWidth={2} />
        <circle cx={620} cy={130} r={7} fill="#e8d6a4" opacity=".28" />
        <path d="M604,110 Q620,120 636,110" fill="none" stroke="#8a6a45" strokeWidth={2} />
      </g>

      {/* bicycle silhouette */}
      <g opacity=".55" stroke="#7d8b92" strokeWidth={3} fill="none">
        <circle cx={650} cy={540} r={34} />
        <circle cx={750} cy={540} r={34} />
        <path d="M650,540 L686,498 L724,498 L750,540 M686,498 L706,540 L650,540 M724,498 L706,540" />
        <path d="M686,498 L680,474 M724,498 L730,472 M672,474 H690 M722,472 H740" />
      </g>

      {/* big box shadow is the socket; a small decorative carton on the floor */}
      <rect x={780} y={588} width={78} height={66} rx={3} fill="#8f5a2d" opacity=".55" stroke="#4a2d18" strokeWidth={2} />
      <path d="M780,606 H858" stroke="#6b4426" strokeWidth={2} />

      {/* floor paint patch */}
      <ellipse cx={600} cy={716} rx={330} ry={42} fill="#000" opacity=".12" />
    </g>
  )
}

function Garage() {
  return (
    <g>
      <Contact cx={600} cy={742} rx={520} ry={34} opacity={0.3} />
      {/* concrete stains */}
      <g fill="#000" opacity=".14">
        <ellipse cx={780} cy={692} rx={92} ry={18} />
        <ellipse cx={420} cy={676} rx={62} ry={12} />
        <ellipse cx={1040} cy={730} rx={76} ry={14} />
      </g>

      {/* pegboard */}
      <g>
        <rect x={204} y={236} width={476} height={188} rx={4} fill="#4a3a2a" stroke="#2e2218" strokeWidth={3} />
        <rect x={212} y={244} width={460} height={172} fill="#5d4a35" />
        {Array.from({ length: 6 }).map((_, r) =>
          Array.from({ length: 16 }).map((_, c) => (
            <circle key={`${r}-${c}`} cx={224 + c * 28} cy={256 + r * 26} r={1.6} fill="#2e2218" opacity=".55" />
          )),
        )}
        {/* tools */}
        <g stroke="#2a2a2a" strokeWidth={4} fill="none" strokeLinecap="round">
          <path d="M244,274 L244,330 M236,274 L252,274 M238,330 L250,330" />
          <path d="M300,272 L300,326 M292,326 Q300,338 308,326" />
          <path d="M356,270 L356,322" />
          <path d="M372,274 L388,294 L404,274" />
          <path d="M454,268 L454,318 M444,270 H464 M446,318 H462" />
          <path d="M512,278 L532,318 M512,318 L532,278" />
          <path d="M584,270 L584,324 M574,284 H594" />
        </g>
        <g fill="#c9543f" opacity=".8">
          <rect x={340} y={280} width={32} height={9} rx={2} transform="rotate(-18 356 284)" />
          <rect x={568} y={292} width={28} height={8} rx={2} transform="rotate(22 582 296)" />
        </g>
      </g>

      {/* tall cabinet */}
      <g>
        <Contact cx={125} cy={566} rx={82} ry={12} opacity={0.5} />
        <rect x={60} y={308} width={130} height={254} rx={4} fill="#4a3a2a" stroke="#2a2018" strokeWidth={3} />
        <rect x={68} y={316} width={114} height={238} fill="#5f4a35" />
        <path d="M68,360 H182" stroke="#3d2f24" strokeWidth={3} />
        <rect x={68} y={562} width={114} height={8} fill="#2a2018" />
      </g>

      {/* workbench */}
      <g>
        <Contact cx={430} cy={646} rx={250} ry={18} opacity={0.45} />
        <rect x={200} y={430} width={460} height={20} rx={4} fill="#8a5f36" stroke="#4a301a" strokeWidth={3} />
        <rect x={212} y={450} width={436} height={110} fill="#5f4227" />
        <path d="M300,450 V560 M420,450 V560 M540,450 V560 M620,450 V560" stroke="#4a301a" strokeWidth={2.4} opacity=".8" />
        <path d="M210,540 H648" stroke="#4a301a" strokeWidth={3} />
        <rect x={220} y={560} width={24} height={86} fill="#3d2515" />
        <rect x={616} y={560} width={24} height={86} fill="#3d2515" />
        <rect x={220} y={636} width={420} height={10} rx={3} fill="#3d2515" />
      </g>

      {/* recycle bin body */}
      <g>
        <Contact cx={944} cy={706} rx={94} ry={12} opacity={0.5} />
        <path d="M858,534 L1030,534 L1020,698 Q944,712 868,698 Z" fill="#4a7fa8" stroke="#284a63" strokeWidth={3} />
        <path d="M874,552 L1014,552 L1006,684 Q944,694 882,684 Z" fill="#5b93bd" />
        <path d="M884,604 Q944,616 1004,604 M886,646 Q944,656 1002,646" fill="none" stroke="#3c6d93" strokeWidth={2.4} opacity=".6" />
        <path d="M920,590 Q926,580 932,588 Q938,578 944,588 Q950,580 956,590 Q950,600 938,600 Q926,600 920,590 Z" fill="none" stroke="#d7e8f2" strokeWidth={2.4} />
        <rect x={914} y={702} width={48} height={8} rx={3} fill="#284a63" />
      </g>

      {/* wall shelf */}
      <g>
        <rect x={880} y={280} width={180} height={144} rx={4} fill="#4a3a2a" stroke="#2a2018" strokeWidth={3} />
        <rect x={888} y={288} width={164} height={128} fill="#5d4a35" />
        <path d="M888,342 H1052 M888,396 H1052" stroke="#7a6248" strokeWidth={3} />
        <rect x={900} y={300} width={40} height={30} rx={3} fill="#8f5a2d" opacity=".8" />
        <rect x={952} y={304} width={38} height={26} rx={3} fill="#c9543f" opacity=".65" />
        <rect x={902} y={356} width={48} height={30} rx={3} fill="#7fb3b8" opacity=".6" />
        <rect x={964} y={354} width={44} height={32} rx={3} fill="#c9a05a" opacity=".6" />
      </g>

      {/* stacked tires */}
      <g>
        {[0, 1, 2].map((i) => (
          <g key={i}>
            <ellipse cx={112} cy={664 + i * 28} rx={54} ry={22} fill="#1b1b1e" stroke="#0a0a0c" strokeWidth={3} />
            <ellipse cx={112} cy={664 + i * 28} rx={28} ry={10} fill="#2b2b2e" />
            <ellipse cx={112} cy={664 + i * 28} rx={14} ry={5} fill="#0a0a0c" />
          </g>
        ))}
        <path d="M70,700 L70,720 L154,720 L154,700" fill="#1b1b1e" opacity=".5" />
      </g>

      {/* hanging cage light */}
      <g>
        <line x1={540} y1={0} x2={540} y2={92} stroke="#2a2018" strokeWidth={3} />
        <path d="M518,92 H562 L554,118 H526 Z" fill="#3a2f25" stroke="#1c1712" strokeWidth={2} />
        <path d="M518,92 L526,118 M540,92 V118 M562,92 L554,118" stroke="#1c1712" strokeWidth={2} />
        <circle cx={540} cy={104} r={4} fill="#e8d6a4" opacity=".35" />
      </g>
    </g>
  )
}
