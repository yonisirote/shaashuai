/**
 * The cutaway living room where the menorah finds its place.
 *
 * One-point perspective like the sukkah scene, but we stand *inside* this
 * time: side walls flank a flat back wall that holds two windows and an open
 * door, and through every opening the winter street is visible. That is the
 * game's whole vocabulary — the menorah belongs where the street can see it,
 * and the street light spilling onto the floor is the wordless cue.
 *
 * In the finale the room dims, the street turns to night, snow falls, and
 * neighbours stop outside the chosen spot to look at the light.
 *
 * Art direction: the room is a warm honey-and-rose storybook interior lit at
 * dusk by one hanging lamp; the street is cool blue-violet. Everything is
 * built out of layered gradients, bevels and contact shadows. No external art.
 */

import { memo } from 'react'
import { BACK_WALL, COUCH, DOORWAY, DOOR_STOOL, GROUND_Y, MENORAH_START, SIDEBOARD, SPOT_BY_ID, STAGE, TABLE, WINDOW_A, WINDOW_B, type Spot } from './layout'
import { MenorahArt, type MenorahCandles } from './MenorahArt'

const WOOD_DARK = '#6b4a2a'

interface Props {
  /** Once the menorah is placed it stands at this spot. */
  spot: Spot | null
  /** Pulses the street light through the openings while the child carries the menorah. */
  dragging: boolean
  finale: boolean
  /** The lit candles to show in the finale. */
  finaleCandles?: MenorahCandles
  /** Preview mode: draw the waiting menorah on the sideboard. */
  staticMenorah?: boolean
}

export const RoomScene = memo(function RoomScene({ spot, dragging, finale, finaleCandles, staticMenorah = false }: Props) {
  const showOpenCue = dragging && !finale

  return (
    <svg
      viewBox={`0 0 ${STAGE.w} ${STAGE.h}`}
      width={STAGE.w}
      height={STAGE.h}
      className="absolute inset-0"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="hk-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#efd7a8" />
          <stop offset="42%" stopColor="#e3c48d" />
          <stop offset="100%" stopColor="#bd9660" />
        </linearGradient>
        <linearGradient id="hk-sidewallL" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#5f4528" />
          <stop offset="58%" stopColor="#9c7a48" />
          <stop offset="100%" stopColor="#cfb27c" />
        </linearGradient>
        <linearGradient id="hk-sidewallR" x1="1" y1="0" x2="0" y2="0">
          <stop offset="0%" stopColor="#5f4528" />
          <stop offset="58%" stopColor="#9c7a48" />
          <stop offset="100%" stopColor="#cfb27c" />
        </linearGradient>
        <linearGradient id="hk-ceiling" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#bda173" />
          <stop offset="100%" stopColor="#8f7245" />
        </linearGradient>
        <linearGradient id="hk-floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#9a6638" />
          <stop offset="55%" stopColor="#704321" />
          <stop offset="100%" stopColor="#42260f" />
        </linearGradient>
        <linearGradient id="hk-topShade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1c2b4d" stopOpacity="0.3" />
          <stop offset="55%" stopColor="#1c2b4d" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#1c2b4d" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="hk-wainscot" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#6d8067" />
          <stop offset="58%" stopColor="#516450" />
          <stop offset="100%" stopColor="#3d4d3d" />
        </linearGradient>
        <linearGradient id="hk-casing" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#d4a76c" />
          <stop offset="48%" stopColor="#b9813f" />
          <stop offset="100%" stopColor="#8d5a2b" />
        </linearGradient>
        <linearGradient id="hk-sill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e0bb85" />
          <stop offset="42%" stopColor="#c79a5d" />
          <stop offset="100%" stopColor="#8f6231" />
        </linearGradient>
        <linearGradient id="hk-shade" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f7c46b" />
          <stop offset="58%" stopColor="#e2a148" />
          <stop offset="100%" stopColor="#b9712b" />
        </linearGradient>
        <linearGradient id="hk-lightCone" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffd47d" stopOpacity="0.26" />
          <stop offset="62%" stopColor="#ffcb6d" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#ffc863" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="hk-streetSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1b2654" />
          <stop offset="46%" stopColor="#514a84" />
          <stop offset="72%" stopColor="#a8626a" />
          <stop offset="100%" stopColor="#e8a86b" />
        </linearGradient>
        <linearGradient id="hk-streetSkyN" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#080e26" />
          <stop offset="58%" stopColor="#18213f" />
          <stop offset="100%" stopColor="#2d3556" />
        </linearGradient>
        <radialGradient id="hk-duskPool">
          <stop offset="0%" stopColor="#9fb3ec" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#96aae6" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="hk-warmSpill">
          <stop offset="0%" stopColor="#ffca6b" stopOpacity="0.92" />
          <stop offset="55%" stopColor="#ffca6b" stopOpacity="0.44" />
          <stop offset="100%" stopColor="#ffca6b" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="hk-lampPool">
          <stop offset="0%" stopColor="#ffdc93" stopOpacity="0.62" />
          <stop offset="52%" stopColor="#ffce72" stopOpacity="0.26" />
          <stop offset="100%" stopColor="#ffd97a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="hk-lampGlow">
          <stop offset="0%" stopColor="#ffd97a" stopOpacity="0.78" />
          <stop offset="100%" stopColor="#ffd97a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="hk-roomShade" cx="50%" cy="42%" r="70%">
          <stop offset="0%" stopColor="#0d1730" stopOpacity="0" />
          <stop offset="54%" stopColor="#0d1730" stopOpacity="0.06" />
          <stop offset="82%" stopColor="#0d1730" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#0b1428" stopOpacity="0.56" />
        </radialGradient>
        <linearGradient id="hk-cornerShadeL" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#0d1730" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#0d1730" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="hk-cornerShadeR" x1="1" y1="0" x2="0" y2="0">
          <stop offset="0%" stopColor="#0d1730" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#0d1730" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="hk-windowHalo">
          <stop offset="0%" stopColor="#bcd6ff" stopOpacity="0.4" />
          <stop offset="55%" stopColor="#a8c6f4" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#a8c6f4" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="hk-finaleHalo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffd47d" stopOpacity="0.55" />
          <stop offset="55%" stopColor="#ffbe5c" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#ffb84d" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="hk-wallWash" cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="#ffdd95" stopOpacity="0.62" />
          <stop offset="58%" stopColor="#ffd489" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#ffe2a4" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="hk-rug" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#c4645c" />
          <stop offset="55%" stopColor="#ae4a46" />
          <stop offset="100%" stopColor="#8d3835" />
        </linearGradient>
      </defs>

      {/* ---------------- shell ---------------- */}
      <rect x={0} y={0} width={STAGE.w} height={76} fill="url(#hk-ceiling)" />
      <polygon points={`0,28 ${BACK_WALL.left},72 ${BACK_WALL.left},${GROUND_Y} 0,${GROUND_Y + 52}`} fill="url(#hk-sidewallL)" />
      <polygon points={`${STAGE.w},28 ${BACK_WALL.right},72 ${BACK_WALL.right},${GROUND_Y} ${STAGE.w},${GROUND_Y + 52}`} fill="url(#hk-sidewallR)" />
      <rect x={BACK_WALL.left} y={BACK_WALL.top} width={BACK_WALL.right - BACK_WALL.left} height={GROUND_Y - BACK_WALL.top} fill="url(#hk-wall)" />
      <rect x={0} y={GROUND_Y} width={STAGE.w} height={STAGE.h - GROUND_Y} fill="url(#hk-floor)" />

      {/* the room's warm centre, so the back wall is not a flat plane */}
      <ellipse cx={600} cy={350} rx={430} ry={300} fill="url(#hk-wallWash)" />
      <ellipse cx={600} cy={300} rx={230} ry={190} fill="url(#hk-warmSpill)" opacity=".14" />
      {/* a painted wainscot gives the lower wall weight and colour */}
      <g>
        <rect x={BACK_WALL.left} y={462} width={BACK_WALL.right - BACK_WALL.left} height={90} fill="url(#hk-wainscot)" />
        <rect x={BACK_WALL.left} y={462} width={BACK_WALL.right - BACK_WALL.left} height={3} fill="#9db08d" opacity=".35" />
        <g stroke="#2f3f31" strokeWidth={2.4} opacity=".34">
          {Array.from({ length: 12 }, (_, i) => 252 + i * 64).map((x) => (
            <line key={x} x1={x} y1={466} x2={x} y2={552} />
          ))}
        </g>
        <g stroke="#a6b899" strokeWidth={1.2} opacity=".18">
          {Array.from({ length: 12 }, (_, i) => 253.5 + i * 64).map((x) => (
            <line key={x} x1={x} y1={466} x2={x} y2={552} />
          ))}
        </g>
        <rect x={BACK_WALL.left} y={456} width={BACK_WALL.right - BACK_WALL.left} height={8} fill="url(#hk-sill)" />
        <rect x={BACK_WALL.left} y={456} width={BACK_WALL.right - BACK_WALL.left} height={2} fill="#f0d7a4" opacity=".55" />
        <rect x={BACK_WALL.left} y={464} width={BACK_WALL.right - BACK_WALL.left} height={3} fill="rgba(0,0,0,.2)" />
      </g>
      <rect x={BACK_WALL.left} y={BACK_WALL.top} width={BACK_WALL.right - BACK_WALL.left} height={GROUND_Y - BACK_WALL.top} fill="url(#hk-roomShade)" />
      {/* cool dusk raking down from the ceiling, so the lamplight reads warm */}
      <rect x={0} y={0} width={STAGE.w} height={330} fill="url(#hk-topShade)" pointerEvents="none" />

      {/* floorboards, with a little tonal variation between the rows */}
      <g opacity=".34">
        <rect x={0} y={GROUND_Y} width={STAGE.w} height={80} fill="#b0763f" />
        <rect x={0} y={640} width={STAGE.w} height={60} fill="#4f2f18" />
        <rect x={0} y={700} width={STAGE.w} height={60} fill="#a86a38" opacity=".5" />
      </g>
      <g stroke="#4a2c17" strokeWidth={2} opacity=".42">
        <path d={`M240,560 L180,760`} />
        <path d={`M400,560 L380,760`} />
        <path d={`M560,560 L560,760`} />
        <path d={`M720,560 L740,760`} />
        <path d={`M880,560 L960,760`} />
        <path d={`M240,560 H960`} />
        <path d={`M120,640 H1080`} />
        <path d={`M40,700 H1160`} />
      </g>
      <ellipse cx={600} cy={620} rx={340} ry={100} fill="url(#hk-lampPool)" opacity=".75" />
      <ellipse cx={600} cy={690} rx={190} ry={50} fill="url(#hk-warmSpill)" opacity=".12" />

      {/* baseboard + coving */}
      <rect x={BACK_WALL.left} y={GROUND_Y - 14} width={BACK_WALL.right - BACK_WALL.left} height={14} fill="url(#hk-sill)" />
      <rect x={BACK_WALL.left} y={GROUND_Y - 14} width={BACK_WALL.right - BACK_WALL.left} height={2.5} fill="#ead0a1" opacity=".7" />
      <rect x={BACK_WALL.left} y={BACK_WALL.top} width={BACK_WALL.right - BACK_WALL.left} height={8} fill="url(#hk-ceiling)" />
      <rect x={BACK_WALL.left} y={BACK_WALL.top + 8} width={BACK_WALL.right - BACK_WALL.left} height={3} fill="#8d6b40" opacity=".28" />
      <path d={`M${BACK_WALL.left},72 H${BACK_WALL.right}`} stroke="rgba(0,0,0,.16)" strokeWidth={3} />
      {/* corner shadows, the cheap storybook way to add depth */}
      <rect x={BACK_WALL.left} y={BACK_WALL.top} width={34} height={GROUND_Y - BACK_WALL.top} fill="url(#hk-cornerShadeL)" />
      <rect x={BACK_WALL.right - 34} y={BACK_WALL.top} width={34} height={GROUND_Y - BACK_WALL.top} fill="url(#hk-cornerShadeR)" />

      {/* ---------------- rug + hanging lamp ---------------- */}
      <g>
        <ellipse cx={620} cy={672} rx={258} ry={58} fill="rgba(0,0,0,.24)" />
        <ellipse cx={620} cy={660} rx={252} ry={56} fill="#78302e" />
        <ellipse cx={620} cy={660} rx={246} ry={52} fill="url(#hk-rug)" />
        <ellipse cx={620} cy={660} rx={246} ry={52} fill="none" stroke="#6e2b29" strokeWidth={5} />
        <ellipse cx={620} cy={660} rx={214} ry={43} fill="none" stroke="#e6b877" strokeWidth={5} opacity=".9" />
        <ellipse cx={620} cy={660} rx={184} ry={35} fill="none" stroke="#f0cd94" strokeWidth={2.5} opacity=".55" />
        <g fill="#e6b877" opacity=".38">
          <polygon points="540,660 552,652 564,660 552,668" />
          <polygon points="600,660 612,652 624,660 612,668" />
          <polygon points="660,660 672,652 684,660 672,668" />
          <polygon points="720,660 732,652 744,660 732,668" />
        </g>
        <g stroke="#6e2b29" strokeWidth={2} opacity=".55">
          <line x1={380} y1={660} x2={368} y2={660} />
          <line x1={860} y1={660} x2={872} y2={660} />
        </g>
      </g>
      <g>
        {/* the cone of lamplight sits behind the furniture */}
        <polygon points="580,98 620,98 776,760 424,760" fill="url(#hk-lightCone)" />
        <ellipse cx={600} cy={318} rx={292} ry={186} fill="url(#hk-lampPool)" />
        <ellipse cx={600} cy={4} rx={22} ry={6} fill="#8d6b40" />
        <line x1={600} y1={6} x2={600} y2={58} stroke="#3a2a1d" strokeWidth={3} />
        <path d="M574,52 L626,52 L642,100 L558,100 Z" fill="url(#hk-shade)" stroke={WOOD_DARK} strokeWidth={2.5} />
        <path d="M574,52 L626,52 L630,62 L570,62 Z" fill="#f8d08a" opacity=".7" />
        <path d="M558,100 L642,100 L646,106 L554,106 Z" fill="#a35f22" opacity=".85" />
        <circle cx={600} cy={104} r={8.5} fill="#fff6ce" />
        <circle cx={600} cy={104} r={19} fill="url(#hk-lampGlow)" />
        <ellipse cx={600} cy={330} rx={260} ry={160} fill="url(#hk-lampPool)" style={{ opacity: finale ? 0.06 : 0.32, transition: 'opacity 1.2s ease' }} />
      </g>

      {/* ---------------- wall + corner furniture ---------------- */}
      {/* picture between the left window and the door */}
      <g>
        <rect x={435} y={188} width={48} height={66} rx={3} fill="rgba(0,0,0,.16)" />
        <rect x={437} y={186} width={48} height={66} rx={3} fill="url(#hk-casing)" stroke={WOOD_DARK} strokeWidth={2} />
        <rect x={442} y={191} width={38} height={56} rx={2} fill="#f3ead6" />
        <rect x={445} y={194} width={32} height={50} rx={1.5} fill="#cfe3ef" />
        <polygon points="445,244 459,219 473,244" fill="#7ba7c9" />
        <polygon points="463,244 477,225 477,244" fill="#94bccf" />
        <circle cx={452} cy={202} r={4.5} fill="#f6d97a" />
        <rect x={445} y={194} width={12} height={50} fill="#fff" opacity=".14" />
      </g>

      {/* plant in the back-right corner */}
      <g>
        <ellipse cx={915} cy={556} rx={38} ry={7} fill="rgba(0,0,0,.2)" />
        <path d="M905,522 C898,488 912,470 922,452 C924,476 920,494 916,522 Z" fill="#4f8f49" />
        <path d="M925,522 C928,484 944,466 950,446 C950,474 940,500 936,522 Z" fill="#3f8a37" />
        <path d="M915,522 C908,496 893,486 886,478 C894,492 902,506 906,522 Z" fill="#61a758" />
        <path d="M918,520 C912,494 926,478 932,464 C932,484 926,504 924,520 Z" fill="#79ba6c" opacity=".8" />
        <path d="M890,522 C886,538 934,538 940,522 L944,556 L886,556 Z" fill="#c85a38" stroke="#5c2818" strokeWidth={2.5} />
        <path d="M890,522 C900,527 930,527 940,522 L941,532 C930,537 900,537 889,532 Z" fill="#e57a52" opacity=".8" />
        <rect x={886} y={516} width={58} height={10} rx={3} fill="#de6d49" stroke="#5c2818" strokeWidth={2} />
        <rect x={886} y={516} width={58} height={3} rx={1.5} fill="#f49a72" opacity=".8" />
      </g>

      {/* sideboard: where the menorah waits */}
      <g>
        <ellipse cx={SIDEBOARD.x + SIDEBOARD.w / 2} cy={SIDEBOARD.y + 104} rx={SIDEBOARD.w * 0.52} ry={8} fill="rgba(0,0,0,.22)" />
        <rect x={SIDEBOARD.x} y={SIDEBOARD.y - 6} width={SIDEBOARD.w} height={16} rx={4} fill="url(#hk-sill)" stroke={WOOD_DARK} strokeWidth={2.5} />
        <rect x={SIDEBOARD.x + 3} y={SIDEBOARD.y - 4} width={SIDEBOARD.w - 6} height={3} rx={1.5} fill="#f0d7a4" opacity=".7" />
        <rect x={SIDEBOARD.x + 8} y={SIDEBOARD.y + 10} width={SIDEBOARD.w - 16} height={76} rx={5} fill="#a9713c" stroke={WOOD_DARK} strokeWidth={2.5} />
        <rect x={SIDEBOARD.x + 8} y={SIDEBOARD.y + 10} width={SIDEBOARD.w - 16} height={8} rx={4} fill="#c08a4f" opacity=".9" />
        <rect x={SIDEBOARD.x + 18} y={SIDEBOARD.y + 22} width={SIDEBOARD.w - 36} height={10} rx={4} fill="#8f5a2d" />
        <rect x={SIDEBOARD.x + 18} y={SIDEBOARD.y + 42} width={SIDEBOARD.w - 36} height={10} rx={4} fill="#8f5a2d" />
        <rect x={SIDEBOARD.x + 18} y={SIDEBOARD.y + 22} width={SIDEBOARD.w - 36} height={2.5} rx={1.25} fill="#d6a46b" opacity=".4" />
        <rect x={SIDEBOARD.x + 18} y={SIDEBOARD.y + 42} width={SIDEBOARD.w - 36} height={2.5} rx={1.25} fill="#d6a46b" opacity=".4" />
        <circle cx={SIDEBOARD.x + 30} cy={SIDEBOARD.y + 27} r={3.2} fill="#5a3a1d" />
        <circle cx={SIDEBOARD.x + 30} cy={SIDEBOARD.y + 47} r={3.2} fill="#5a3a1d" />
        <circle cx={SIDEBOARD.x + 29} cy={SIDEBOARD.y + 26} r={1.1} fill="#e8c489" opacity=".8" />
        <circle cx={SIDEBOARD.x + 29} cy={SIDEBOARD.y + 46} r={1.1} fill="#e8c489" opacity=".8" />
        <rect x={SIDEBOARD.x + 10} y={SIDEBOARD.y + 86} width={14} height={16} fill="#8f5a2d" stroke={WOOD_DARK} strokeWidth={2} />
        <rect x={SIDEBOARD.x + SIDEBOARD.w - 24} y={SIDEBOARD.y + 86} width={14} height={16} fill="#8f5a2d" stroke={WOOD_DARK} strokeWidth={2} />
      </g>

      {/* the couch, against the right side wall */}
      <g>
        <ellipse cx={COUCH.x + COUCH.w / 2} cy={COUCH.y + 118} rx={COUCH.w * 0.55} ry={10} fill="rgba(0,0,0,.24)" />
        <rect x={COUCH.x} y={COUCH.y} width={COUCH.w} height={72} rx={16} fill="#a8524c" stroke="#7a3430" strokeWidth={2.5} />
        <rect x={COUCH.x + 4} y={COUCH.y + 4} width={COUCH.w - 8} height={22} rx={11} fill="#c06a60" opacity=".45" />
        <line x1={COUCH.x + COUCH.w / 2} y1={COUCH.y + 6} x2={COUCH.x + COUCH.w / 2} y2={COUCH.y + 66} stroke="#7a3430" strokeWidth={3} />
        <rect x={COUCH.x - 8} y={COUCH.y + 60} width={COUCH.w + 16} height={44} rx={14} fill="#b8605a" stroke="#7a3430" strokeWidth={2.5} />
        <rect x={COUCH.x - 8} y={COUCH.y + 60} width={COUCH.w + 16} height={6} rx={3} fill="#d18477" opacity=".55" />
        <rect x={COUCH.x + 10} y={COUCH.y + 52} width={62} height={12} rx={6} fill="#c9756e" />
        <rect x={COUCH.x + COUCH.w - 72} y={COUCH.y + 52} width={62} height={12} rx={6} fill="#c9756e" />
        <rect x={COUCH.x + 24} y={COUCH.y + 18} width={48} height={32} rx={8} fill="#e6b877" stroke="#b07a3a" strokeWidth={2} transform={`rotate(-7 ${COUCH.x + 48} ${COUCH.y + 34})`} />
        <rect x={COUCH.x + 29} y={COUCH.y + 23} width={38} height={3} rx={1.5} fill="#f7d79c" opacity=".7" transform={`rotate(-7 ${COUCH.x + 48} ${COUCH.y + 34})`} />
        <rect x={COUCH.x + 6} y={COUCH.y + 100} width={16} height={16} fill="#7a3430" />
        <rect x={COUCH.x + COUCH.w - 22} y={COUCH.y + 100} width={16} height={16} fill="#7a3430" />
      </g>

      {/* the table under the left window: the tempting wrong spot */}
      <g>
        <ellipse cx={TABLE.x + TABLE.w / 2} cy={TABLE.y + 94} rx={TABLE.w * 0.62} ry={9} fill="rgba(0,0,0,.18)" />
        <rect x={TABLE.x - 10} y={TABLE.y} width={TABLE.w + 20} height={16} rx={4} fill="url(#hk-sill)" stroke={WOOD_DARK} strokeWidth={2.5} />
        <rect x={TABLE.x - 7} y={TABLE.y + 2} width={TABLE.w + 14} height={3} rx={1.5} fill="#f0d7a4" opacity=".65" />
        <rect x={TABLE.x + 2} y={TABLE.y + 16} width={TABLE.w - 4} height={7} fill="#7d4c24" opacity=".7" />
        <rect x={TABLE.x + 6} y={TABLE.y + 16} width={12} height={84} fill="#8f5a2d" stroke={WOOD_DARK} strokeWidth={2} />
        <rect x={TABLE.x + TABLE.w - 18} y={TABLE.y + 16} width={12} height={84} fill="#8f5a2d" stroke={WOOD_DARK} strokeWidth={2} />
      </g>

      {/* the whole room falls away at the edges while the openings stay clear */}
      <rect x={0} y={0} width={STAGE.w} height={STAGE.h} fill="url(#hk-roomShade)" pointerEvents="none" />

      {/* street light spilling in through the openings: the "visible" cue */}
      {[
        { cx: WINDOW_A.x + WINDOW_A.w / 2, cy: 632, rx: 118, ry: 34 },
        { cx: WINDOW_B.x + WINDOW_B.w / 2, cy: 632, rx: 118, ry: 34 },
        { cx: DOORWAY.x + DOORWAY.w / 2, cy: 660, rx: 142, ry: 42 },
      ].map((p) => (
        <ellipse
          key={p.cx}
          className={showOpenCue ? 'hk-glow-pulse' : undefined}
          cx={p.cx}
          cy={p.cy}
          rx={p.rx}
          ry={p.ry}
          fill="url(#hk-duskPool)"
          style={{ opacity: showOpenCue ? 1 : 0.7, transition: 'opacity .3s ease' }}
        />
      ))}
      {/* the cool light also catches the sill and the near floor */}
      {[
        { cx: WINDOW_A.x + WINDOW_A.w / 2, cy: 590, rx: 74, ry: 18 },
        { cx: WINDOW_B.x + WINDOW_B.w / 2, cy: 590, rx: 74, ry: 18 },
        { cx: DOORWAY.x + DOORWAY.w / 2, cy: 588, rx: 92, ry: 22 },
      ].map((p) => (
        <ellipse key={`lip-${p.cx}`} cx={p.cx} cy={p.cy} rx={p.rx} ry={p.ry} fill="url(#hk-duskPool)" opacity=".5" />
      ))}

      {/* in the finale the room dims; the openings draw over the dim, crisp */}
      {finale && <rect x={0} y={28} width={STAGE.w} height={STAGE.h - 28} fill="#0a1128" opacity=".5" />}
      {finale && <rect x={0} y={28} width={STAGE.w} height={STAGE.h - 28} fill="url(#hk-roomShade)" opacity=".6" />}

      {/* a cool halo around every opening, so the street reads as the light source */}
      <ellipse cx={WINDOW_A.x + WINDOW_A.w / 2} cy={WINDOW_A.y + WINDOW_A.h / 2} rx={112} ry={132} fill="url(#hk-windowHalo)" />
      <ellipse cx={WINDOW_B.x + WINDOW_B.w / 2} cy={WINDOW_B.y + WINDOW_B.h / 2} rx={112} ry={132} fill="url(#hk-windowHalo)" />
      <ellipse cx={DOORWAY.x + DOORWAY.w / 2} cy={DOORWAY.y + DOORWAY.h / 2} rx={122} ry={300} fill="url(#hk-windowHalo)" opacity=".8" />

      {/* ---------------- the three openings ---------------- */}
      <WindowArt x={WINDOW_A.x} y={WINDOW_A.y} w={WINDOW_A.w} h={WINDOW_A.h} night={finale} cue={showOpenCue} people={finale && spot === 'windowA' ? 'two' : 'none'} seed={0} />
      <WindowArt x={WINDOW_B.x} y={WINDOW_B.y} w={WINDOW_B.w} h={WINDOW_B.h} night={finale} cue={showOpenCue} people={finale && spot === 'windowB' ? 'two' : 'none'} seed={1} />
      <DoorArt night={finale} cue={showOpenCue} people={finale && spot === 'door' ? 'three' : 'none'} />

      {/* ---------------- the menorah ---------------- */}
      {spot && (
        <g>
          {finale && (
            <>
              <ellipse cx={SPOT_BY_ID[spot].anchor.x} cy={SPOT_BY_ID[spot].anchor.y - 30} rx={150} ry={70} fill="url(#hk-warmSpill)" opacity=".8" className="hk-halo" />
              <ellipse cx={SPOT_BY_ID[spot].anchor.x} cy={SPOT_BY_ID[spot].anchor.y - 10} rx={300} ry={130} fill="url(#hk-warmSpill)" opacity=".28" />
              <ellipse cx={SPOT_BY_ID[spot].anchor.x} cy={SPOT_BY_ID[spot].anchor.y - 90} rx={420} ry={240} fill="url(#hk-finaleHalo)" opacity=".55" className="hk-halo" />
            </>
          )}
          {!finale && <ellipse cx={SPOT_BY_ID[spot].anchor.x} cy={SPOT_BY_ID[spot].anchor.y + 2} rx={62} ry={9} fill="rgba(0,0,0,.25)" />}
          {finale && finaleCandles ? (
            <MenorahArt cx={SPOT_BY_ID[spot].anchor.x} baseY={SPOT_BY_ID[spot].anchor.y} s={0.19} {...finaleCandles} />
          ) : (
            <MenorahArt
              cx={SPOT_BY_ID[spot].anchor.x}
              baseY={SPOT_BY_ID[spot].anchor.y}
              s={0.19}
              branch={Array.from({ length: 8 }, () => null)}
              shamash={null}
              litBranch={Array.from({ length: 8 }, () => false)}
              shamashLit={false}
            />
          )}
        </g>
      )}
      {staticMenorah && (
        <g>
          <ellipse cx={MENORAH_START.x} cy={MENORAH_START.y + 2} rx={50} ry={7} fill="rgba(0,0,0,.22)" />
          <MenorahArt
            cx={MENORAH_START.x}
            baseY={MENORAH_START.y}
            s={0.19}
            branch={Array.from({ length: 8 }, () => null)}
            shamash={null}
            litBranch={Array.from({ length: 8 }, () => false)}
            shamashLit={false}
          />
        </g>
      )}
    </svg>
  )
})

// ---------------------------------------------------------------- openings

/** The street beyond an opening: dusk sky, house silhouettes, a lit lamp, snow.
 *  Shared with the close-up, so both scenes show the very same street. */
export function StreetView({ x, y, w, h, night, door, warmSpill, people, seed, stool = false }: {
  x: number
  y: number
  w: number
  h: number
  night: boolean
  door: boolean
  warmSpill: boolean
  people: 'none' | 'two' | 'three'
  seed: number
  /** The stool just outside the door: an outdoor menorah stands on it. */
  stool?: boolean
}) {
  const horizon = y + h * 0.56
  const walkTop = y + h * 0.62
  const lampX = x + w * (door ? 0.24 : 0.72)
  const lampTop = y + h * 0.16

  return (
    <g>
      <clipPath id={`hk-clip-${x}-${y}`}>
        <rect x={x} y={y} width={w} height={h} rx={door ? 0 : 4} />
      </clipPath>
      <g clipPath={`url(#hk-clip-${x}-${y})`}>
        <rect x={x} y={y} width={w} height={h} fill={night ? 'url(#hk-streetSkyN)' : 'url(#hk-streetSky)'} />
        {/* a warm band of last light along the horizon */}
        <ellipse cx={x + w * 0.5} cy={horizon + 14} rx={w * 0.72} ry={h * 0.2} fill={night ? '#3b4676' : '#ffbe80'} opacity={night ? 0.22 : 0.3} />
        {night && (
          <g fill="#fdf6d8">
            <circle className="hk-star" cx={x + w * 0.2} cy={y + h * 0.12} r={1.8} opacity=".9" />
            <circle className="hk-star" cx={x + w * 0.42} cy={y + h * 0.2} r={1.4} opacity=".8" style={{ animationDelay: '0.7s' }} />
            <circle className="hk-star" cx={x + w * 0.66} cy={y + h * 0.09} r={1.9} opacity=".9" style={{ animationDelay: '1.4s' }} />
            <circle className="hk-star" cx={x + w * 0.86} cy={y + h * 0.17} r={1.5} opacity=".85" style={{ animationDelay: '2.1s' }} />
            <circle className="hk-star" cx={x + w * 0.55} cy={y + h * 0.3} r={1.3} opacity=".7" style={{ animationDelay: '1s' }} />
            <circle className="hk-star" cx={x + w * 0.31} cy={y + h * 0.27} r={1.2} opacity=".65" style={{ animationDelay: '1.8s' }} />
          </g>
        )}

        {/* a far row of rooftops, then the near houses */}
        <g fill={night ? '#10162c' : '#232849'} opacity=".7">
          <rect x={x + w * 0.02} y={horizon - 18} width={w * 0.16} height={44} />
          <polygon points={`${x + w * 0.02},${horizon - 18} ${x + w * 0.1},${horizon - 34} ${x + w * 0.19},${horizon - 18}`} />
          <rect x={x + w * 0.7} y={horizon - 24} width={w * 0.22} height={50} />
          <polygon points={`${x + w * 0.7},${horizon - 24} ${x + w * 0.81},${horizon - 42} ${x + w * 0.92},${horizon - 24}`} />
        </g>
        <g fill={night ? '#171c34' : '#2a2f52'}>
          <polygon points={`${x - 6},${horizon + 26} ${x + w * 0.22},${horizon + 26} ${x + w * 0.22},${horizon - 10} ${x + w * 0.11},${horizon - 34} ${x - 6},${horizon - 10}`} />
          <polygon points={`${x + w * 0.32},${horizon + 26} ${x + w * 0.72},${horizon + 26} ${x + w * 0.72},${horizon - 6} ${x + w * 0.52},${horizon - 26} ${x + w * 0.32},${horizon - 6}`} />
          <rect x={x + w * 0.8} y={horizon - 8} width={w * 0.26} height={34} />
          {/* snow settled on the roofs */}
          <path
            d={`M${x + w * 0.22},${horizon - 10} L${x + w * 0.11},${horizon - 34} L${x},${horizon - 10} Z`}
            fill="#e9eefb"
            opacity=".38"
          />
          <path
            d={`M${x + w * 0.72},${horizon - 6} L${x + w * 0.52},${horizon - 26} L${x + w * 0.32},${horizon - 6} Z`}
            fill="#e9eefb"
            opacity=".3"
          />
        </g>
        <g fill="#ffd97a">
          <rect x={x + w * 0.4} y={horizon + 2} width={7} height={8} rx={1.5} />
          <rect x={x + w * 0.56} y={horizon + 8} width={6} height={7} rx={1.5} opacity=".8" />
          <rect x={x + w * 0.13} y={horizon + 6} width={5} height={7} rx={1.5} opacity=".7" />
          <rect x={x + w * 0.9} y={horizon + 10} width={5} height={6} rx={1.5} opacity=".65" />
        </g>
        <g fill="#ffd97a" opacity=".18">
          <circle cx={x + w * 0.4 + 3.5} cy={horizon + 6} r={10} />
          <circle cx={x + w * 0.56 + 3} cy={horizon + 11.5} r={8} />
        </g>

        {/* sidewalk under a street lamp */}
        <rect x={x} y={walkTop} width={w} height={y + h - walkTop} fill={night ? '#68738c' : '#a8b3c9'} />
        <rect x={x} y={walkTop} width={w} height={5} fill={night ? '#8a93ab' : '#c3ccdd'} />
        <rect x={x} y={walkTop + 5} width={w} height={3} fill={night ? '#4e5770' : '#8b97ae'} opacity=".5" />
        <g stroke={night ? '#5c657c' : '#93a0b8'} strokeWidth={1.6} opacity=".7">
          <line x1={x + w * 0.18} y1={walkTop + 5} x2={x + w * 0.05} y2={y + h} />
          <line x1={x + w * 0.52} y1={walkTop + 5} x2={x + w * 0.45} y2={y + h} />
          <line x1={x + w * 0.86} y1={walkTop + 5} x2={x + w * 0.9} y2={y + h} />
        </g>
        {/* snow heaped against the kerb */}
        <path
          d={`M${x},${y + h} L${x},${y + h - 9} Q${x + w * 0.1},${y + h - 13} ${x + w * 0.18},${y + h - 7} L${x + w * 0.3},${y + h} Z`}
          fill="#f4f7ff"
          opacity={night ? 0.5 : 0.62}
        />
        <path
          d={`M${x + w * 0.72},${y + h} Q${x + w * 0.84},${y + h - 12} ${x + w},${y + h - 8} L${x + w},${y + h} Z`}
          fill="#f4f7ff"
          opacity={night ? 0.45 : 0.56}
        />

        {/* street lamp */}
        <rect x={lampX - 3} y={lampTop} width={6} height={walkTop - lampTop} rx={3} fill="#33395c" />
        <rect x={lampX - 1} y={lampTop + 4} width={2} height={walkTop - lampTop - 8} fill="#59618a" opacity=".7" />
        <rect x={lampX - 10} y={walkTop - 6} width={20} height={6} rx={2} fill="#33395c" />
        <rect x={lampX - 8} y={lampTop - 12} width={16} height={7} rx={2} fill="#33395c" />
        <rect x={lampX - 6} y={lampTop - 5} width={12} height={10} rx={2} fill="#ffe3a1" opacity=".9" />
        <circle cx={lampX} cy={lampTop - 2} r={5} fill="#fff6ce" />
        <circle cx={lampX} cy={lampTop - 2} r={22} fill="url(#hk-lampGlow)" />
        <ellipse cx={lampX} cy={walkTop + 26} rx={32} ry={10} fill="url(#hk-lampGlow)" opacity=".58" />

        {/* the stoop for the doorway */}
        {door && (
          <g>
            <rect x={x} y={y + h - 18} width={w} height={9} fill="#b89d7a" />
            <rect x={x} y={y + h - 18} width={w} height={2} fill="#e2cba7" opacity=".8" />
            <rect x={x + 10} y={y + h - 9} width={w - 20} height={9} fill="#8a7052" />
            <rect x={x + 10} y={y + h - 9} width={w - 20} height={2} fill="#c3a67f" opacity=".6" />
          </g>
        )}

        {/* warm menorah light spilling out onto the street, from where the
            menorah actually stands when it is by this door */}
        {warmSpill && (() => {
          const spillX = stool ? DOOR_STOOL.x + DOOR_STOOL.w / 2 : x + w / 2
          return (
            <>
              <ellipse cx={spillX} cy={y + h - 34} rx={w * 0.6} ry={h * 0.3} fill="url(#hk-warmSpill)" opacity=".85" className="hk-halo" />
              <ellipse cx={spillX} cy={walkTop + 22} rx={w * 0.52} ry={12} fill="url(#hk-warmSpill)" opacity=".6" />
            </>
          )
        })()}

        {/* neighbours who stopped to look at the light */}
        {people === 'two' && (
          <g>
            <Person x={x + w * 0.32} y={y + h * 0.8} h={h * 0.3} wave />
            <Person x={x + w * 0.66} y={y + h * 0.78} h={h * 0.28} />
          </g>
        )}
        {people === 'three' && (
          <g>
            <Person x={x + w * 0.22} y={y + h * 0.84} h={h * 0.2} wave />
            <Person x={x + w * 0.52} y={y + h * 0.86} h={h * 0.21} />
            <Person x={x + w * 0.78} y={y + h * 0.85} h={h * 0.14} />
            <Dog x={x + w * 0.36} y={y + h * 0.93} />
          </g>
        )}

        {/* the stool outside on the walkway, raised, beside the post opposite
            the mezuzah: closer than the neighbours, so it draws in front */}
        {stool && (
          <g data-stool>
            <ellipse cx={DOOR_STOOL.x + DOOR_STOOL.w / 2} cy={510} rx={34} ry={5} fill="rgba(0,0,0,.2)" />
            <rect x={DOOR_STOOL.x + 6} y={DOOR_STOOL.y + DOOR_STOOL.h} width={9} height={48} fill="#7d4f26" stroke={WOOD_DARK} strokeWidth={1.8} />
            <rect x={DOOR_STOOL.x + 8} y={DOOR_STOOL.y + DOOR_STOOL.h + 2} width={2.5} height={42} fill="#c89a62" opacity=".5" />
            <rect x={DOOR_STOOL.x + DOOR_STOOL.w - 15} y={DOOR_STOOL.y + DOOR_STOOL.h} width={9} height={48} fill="#7d4f26" stroke={WOOD_DARK} strokeWidth={1.8} />
            <rect x={DOOR_STOOL.x + DOOR_STOOL.w - 13} y={DOOR_STOOL.y + DOOR_STOOL.h + 2} width={2.5} height={42} fill="#c89a62" opacity=".5" />
            <rect x={DOOR_STOOL.x} y={DOOR_STOOL.y} width={DOOR_STOOL.w} height={DOOR_STOOL.h} rx={3} fill="url(#hk-sill)" stroke={WOOD_DARK} strokeWidth={2} />
            <rect x={DOOR_STOOL.x + 2} y={DOOR_STOOL.y + 1.5} width={DOOR_STOOL.w - 4} height={3} rx={1.5} fill="#efd5a1" opacity=".65" />
            <rect x={DOOR_STOOL.x} y={DOOR_STOOL.y + DOOR_STOOL.h} width={DOOR_STOOL.w} height={7} fill="#8f6a3d" />
          </g>
        )}

        {/* snow */}
        <g fill="#fff">
          {[0.14, 0.38, 0.62, 0.84, 0.26, 0.72, 0.5, 0.92].map((fx, i) => (
            <circle
              key={i}
              className="hk-snow"
              cx={x + w * fx}
              cy={y + 6 + (i % 4) * 12}
              r={1.3 + (i % 3) * 0.55}
              opacity={0.55 + (i % 3) * 0.15}
              style={{
                ['--dur' as string]: `${4.2 + (i % 4) * 1.4 + seed * 0.7}s`,
                animationDelay: `${i * 1.05 + seed * 0.6}s`,
              }}
            />
          ))}
        </g>
      </g>
    </g>
  )
}

function WindowArt({ x, y, w, h, night, cue, people, seed }: {
  x: number
  y: number
  w: number
  h: number
  night: boolean
  cue: boolean
  people: 'none' | 'two' | 'three'
  seed: number
}) {
  return (
    <g>
      {/* drop shadow on the wall, then a layered wooden casing */}
      <rect x={x - 9} y={y - 7} width={w + 18} height={h + 18} rx={5} fill="rgba(0,0,0,.2)" />
      <rect x={x - 10} y={y - 11} width={w + 20} height={h + 20} rx={5} fill="url(#hk-casing)" stroke={WOOD_DARK} strokeWidth={2.5} />
      <rect x={x - 7} y={y - 8} width={w + 14} height={4} rx={2} fill="#e6c28b" opacity=".55" />
      <StreetView x={x} y={y} w={w} h={h} night={night} door={false} warmSpill={people !== 'none'} people={people} seed={seed} />
      {/* the reveal: a dark inner edge makes the wall feel thick */}
      <rect x={x} y={y} width={w} height={h} fill="none" stroke="rgba(22,16,26,.45)" strokeWidth={7} />
      <rect x={x + 3} y={y + 3} width={w - 6} height={h - 6} fill="none" stroke="#ffe8bb" strokeWidth={2} opacity=".18" />
      {/* mullions in front of the street */}
      <g stroke={WOOD_DARK} strokeWidth={4}>
        <line x1={x + w / 2} y1={y} x2={x + w / 2} y2={y + h} />
        <line x1={x} y1={y + h * 0.44} x2={x + w} y2={y + h * 0.44} />
      </g>
      <g stroke="#d9a967" strokeWidth={1.5} opacity=".9">
        <line x1={x + w / 2 - 2} y1={y + 2} x2={x + w / 2 - 2} y2={y + h - 2} />
        <line x1={x + 2} y1={y + h * 0.44 - 2} x2={x + w - 2} y2={y + h * 0.44 - 2} />
      </g>
      {/* glass sheen */}
      <polygon points={`${x + 8},${y + h - 8} ${x + 28},${y + h - 8} ${x + 44},${y + 6} ${x + 24},${y + 6}`} fill="#fff" opacity=".13" />
      <polygon points={`${x + w - 30},${y + h - 8} ${x + w - 18},${y + h - 8} ${x + w - 4},${y + 22} ${x + w - 16},${y + 22}`} fill="#fff" opacity=".08" />
      {/* the cue: warm light in the opening while carrying the menorah */}
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        fill="#ffd97a"
        className={cue ? 'hk-open-cue' : undefined}
        style={{ opacity: cue ? 0.14 : 0, transition: 'opacity .3s ease' }}
      />
      {/* sill shelf the menorah stands on */}
      <rect x={x - 12} y={y + h} width={w + 24} height={4} rx={2} fill="#e8c894" opacity=".75" />
      <rect x={x - 12} y={y + h + 4} width={w + 24} height={10} rx={3} fill="url(#hk-sill)" stroke={WOOD_DARK} strokeWidth={2} />
      <rect x={x - 12} y={y + h + 14} width={w + 24} height={10} rx={3} fill="#8f6a3d" stroke={WOOD_DARK} strokeWidth={2} />
      <rect x={x - 9} y={y + h + 21} width={w + 18} height={3} rx={1.5} fill="rgba(0,0,0,.22)" />
    </g>
  )
}

function DoorArt({ night, cue, people }: { night: boolean; cue: boolean; people: 'none' | 'two' | 'three' }) {
  const { x, y, w, h } = DOORWAY
  return (
    <g>
      {/* casing */}
      <rect x={x - 11} y={y - 9} width={w + 22} height={h + 9} rx={4} fill="rgba(0,0,0,.2)" />
      <rect x={x - 11} y={y - 11} width={w + 22} height={h + 11} rx={4} fill="url(#hk-casing)" stroke={WOOD_DARK} strokeWidth={2.5} />
      <rect x={x - 8} y={y - 7} width={6} height={h - 4} fill="#e0bb85" opacity=".35" />
      <rect x={x + w + 2} y={y - 7} width={6} height={h - 4} fill="#7d4f26" opacity=".4" />
      {/* the mezuzah, high on the left-hand post as we face the door — the
          right of those walking in. The menorah's stool stands opposite it. */}
      <g data-mezuzah transform="rotate(-14 500 192)">
        <rect x={493.5} y={176.5} width={12} height={31} rx={3} fill="rgba(0,0,0,.28)" />
        <rect x={495} y={178} width={9} height={28} rx={2.5} fill="#3d2c1c" stroke="#241708" strokeWidth={1.4} />
        <rect x={497.5} y={183} width={4} height={18} rx={2} fill="#6b4e30" />
        <rect x={498} y={184} width={1.5} height={15} rx={0.75} fill="#d9b06a" opacity=".55" />
      </g>
      <StreetView x={x} y={y} w={w} h={h} night={night} door warmSpill={people !== 'none'} people={people} seed={2} stool />
      {/* the reveal: a dark inner edge makes the wall feel thick */}
      <rect x={x} y={y} width={w} height={h} fill="none" stroke="rgba(22,16,26,.45)" strokeWidth={8} />
      <rect x={x + 3} y={y + 3} width={w - 6} height={h - 6} fill="none" stroke="#ffe8bb" strokeWidth={2} opacity=".16" />
      {/* the cue */}
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        fill="#ffd97a"
        className={cue ? 'hk-open-cue' : undefined}
        style={{ opacity: cue ? 0.14 : 0, transition: 'opacity .3s ease' }}
      />
      {/* threshold */}
      <rect x={x - 13} y={GROUND_Y - 8} width={w + 26} height={5} rx={2} fill="#d6b07a" opacity=".8" />
      <rect x={x - 13} y={GROUND_Y - 4} width={w + 26} height={12} rx={3} fill="#8f6a3d" stroke={WOOD_DARK} strokeWidth={2} />
      <rect x={x - 10} y={GROUND_Y + 5} width={w + 20} height={3} rx={1.5} fill="rgba(0,0,0,.22)" />
    </g>
  )
}

// ---------------------------------------------------------------- silhouettes

function Person({ x, y, h, wave }: { x: number; y: number; h: number; wave?: boolean }) {
  const head = h * 0.26
  return (
    <g fill="#10182e" stroke="#10182e">
      <circle cx={x} cy={y - h + head} r={head} stroke="none" />
      <path
        d={`M${x - h * 0.17},${y - h + head * 2.2} Q${x},${y - h + head * 1.7} ${x + h * 0.17},${y - h + head * 2.2} L${x + h * 0.13},${y} L${x - h * 0.13},${y} Z`}
        stroke="none"
      />
      <path
        d={wave ? `M${x + h * 0.14},${y - h * 0.66} L${x + h * 0.42},${y - h * 0.94}` : `M${x - h * 0.14},${y - h * 0.66} L${x - h * 0.32},${y - h * 0.44}`}
        strokeWidth={h * 0.08}
        strokeLinecap="round"
      />
      {/* a warm rim from the menorah they came to see */}
      <path
        d={`M${x + h * 0.12},${y - h + head * 2.2} L${x + h * 0.13},${y}`}
        stroke="#ffcf83"
        strokeOpacity=".42"
        strokeWidth={h * 0.045}
        strokeLinecap="round"
      />
      <path
        d={wave ? `M${x + h * 0.22},${y - h + head} A${head},${head} 0 0 1 ${x + h * 0.04},${y - h + head * 0.7}` : ''}
        stroke="#ffcf83"
        strokeOpacity=".35"
        strokeWidth={h * 0.04}
        fill="none"
      />
    </g>
  )
}

function Dog({ x, y }: { x: number; y: number }) {
  return (
    <g fill="#10182e">
      <ellipse cx={x} cy={y - 13} rx={15} ry={8.5} />
      <circle cx={x + 13} cy={y - 19} r={5.5} />
      <path d={`M${x - 13},${y - 17} Q${x - 20},${y - 24} ${x - 16},${y - 27}`} stroke="#10182e" strokeWidth={3} fill="none" strokeLinecap="round" />
      <rect x={x - 10} y={y - 7} width={3.4} height={7} rx={1.5} />
      <rect x={x - 3} y={y - 7} width={3.4} height={7} rx={1.5} />
      <rect x={x + 4} y={y - 7} width={3.4} height={7} rx={1.5} />
      <rect x={x + 9} y={y - 7} width={3.4} height={7} rx={1.5} />
    </g>
  )
}
