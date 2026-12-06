/**
 * SVG fill patterns for placed materials.
 *
 * A wall you filled with "wooden panels" has to *look* like wooden panels, and
 * schach has to look like the branches you dragged in. Patterns are drawn in
 * user space so they line up across the whole wall. Tile sizes are chosen
 * against the real wall size (~255 x 250 stage units) so a panel reads at a
 * believable scale.
 */

export function SurfaceDefs() {
  return (
    <defs>
      {/* ---------------- walls ---------------- */}
      <pattern id="wall-wood-panels" width="28" height="84" patternUnits="userSpaceOnUse">
        <rect width="28" height="84" fill="#bd8149" />
        <rect width="3" height="84" fill="#d69b5d" opacity=".72" />
        <path d="M27 0V84" stroke="#82572f" strokeWidth="2" />
        <path d="M8 0Q5 18 9 36T8 72M19 8Q23 25 18 43T20 78" stroke="#996334" strokeWidth="1.25" fill="none" opacity=".65" />
        <path d="M11 24Q15 19 18 24Q14 29 11 24ZM5 59Q9 54 12 59Q8 64 5 59Z" fill="#986233" opacity=".65" />
        <path d="M5 5V19M23 49V68" stroke="#e2aa68" strokeWidth="1.2" opacity=".55" />
      </pattern>

      <pattern id="wall-stone" width="64" height="44" patternUnits="userSpaceOnUse">
        <rect width="64" height="44" fill="#77837f" />
        <path d="M3 3H35L40 8 36 19H5L1 14Z" fill="#b7c0ba" stroke="#87938d" strokeWidth="1.3" />
        <path d="M43 3H62V19H39L37 10Z" fill="#98a7a3" stroke="#74847f" strokeWidth="1.3" />
        <path d="M-9 25H17L22 30 18 42H-7Z" fill="#a9b4ae" stroke="#7e8c86" strokeWidth="1.3" />
        <path d="M23 24H52L58 29 54 41H26L19 35Z" fill="#c2c9c2" stroke="#8d9891" strokeWidth="1.3" />
        <path d="M59 24H73V42H56L53 32Z" fill="#9fada7" stroke="#788881" strokeWidth="1.3" />
        <path d="M7 7H29M27 28H47M45 7H57" stroke="#e0e4dc" strokeWidth="1.6" opacity=".5" strokeLinecap="round" />
      </pattern>

      <pattern id="wall-bricks" width="48" height="28" patternUnits="userSpaceOnUse">
        <rect width="48" height="28" fill="#d5bfa3" />
        <rect x="1.5" y="1.5" width="21" height="11" rx="1.5" fill="#bd6549" />
        <rect x="25" y="1.5" width="21.5" height="11" rx="1.5" fill="#aa533d" />
        <rect x="-10.5" y="15.5" width="21" height="11" rx="1.5" fill="#ad563e" />
        <rect x="13" y="15.5" width="21" height="11" rx="1.5" fill="#c87050" />
        <rect x="36.5" y="15.5" width="21" height="11" rx="1.5" fill="#b45b41" />
        <path d="M4 4H19M16 18H30M28 4H42" stroke="#df9471" strokeWidth="1.2" opacity=".48" strokeLinecap="round" />
      </pattern>

      {/* ---------------- roof (schach) ---------------- */}
      <pattern id="roof-palm" width="52" height="36" patternUnits="userSpaceOnUse">
        <path d="M-3 35Q21 22 54 1" stroke="#6f6730" strokeWidth="2.4" fill="none" />
        <path d="M3 32Q-1 20 7 13Q12 24 8 31ZM13 27Q9 13 18 7Q22 19 18 25ZM25 20Q23 8 32 3Q34 13 30 18Z" fill="#4f963f" />
        <path d="M8 34Q17 38 25 34Q18 29 13 28ZM20 28Q31 32 39 27Q30 22 25 21ZM33 19Q43 22 51 15Q42 12 37 13Z" fill="#72ad4c" />
        <path d="M4 30Q20 21 48 5" stroke="#b0be62" strokeWidth=".9" fill="none" opacity=".75" />
      </pattern>

      <pattern id="roof-bamboo" width="32" height="13" patternUnits="userSpaceOnUse">
        <rect x="0" y="1.5" width="32" height="10" fill="#aec05f" />
        <rect x="0" y="1.5" width="32" height="10" fill="none" stroke="#7f9142" strokeWidth="1.6" />
        <path d="M12 1.5V11.5 M24 1.5V11.5" stroke="#8f9f4a" strokeWidth="1.4" />
      </pattern>

      <pattern id="roof-pine" width="22" height="24" patternUnits="userSpaceOnUse">
        <rect width="22" height="24" fill="#2d6637" />
        <g stroke="#4b8f52" strokeWidth="1.6" strokeLinecap="round">
          <path d="M11,12 L18,7 M11,12 L19,11 M11,12 L17,18 M11,12 L4,7 M11,12 L3,11 M11,12 L5,18" />
        </g>
        <g stroke="#245f30" strokeWidth="1.4" strokeLinecap="round">
          <path d="M5,3 L10,1 M17,22 L21,20 M1,20 L5,18" />
        </g>
      </pattern>

      <pattern id="roof-log" width="24" height="30" patternUnits="userSpaceOnUse">
        <rect width="24" height="30" fill="#8a5f34" />
        <rect x="2" width="20" height="30" fill="#a97a44" />
        <path d="M6,0 V30 M11,0 V30 M16,0 V30" stroke="#8a5f34" strokeWidth="1.4" opacity=".7" />
        <path d="M0,0 H24" stroke="#6f4a28" strokeWidth="2" opacity=".6" />
      </pattern>

      {/* ---------------- scenery ---------------- */}
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#8fd4f2" />
        <stop offset="55%" stopColor="#bfe8fb" />
        <stop offset="100%" stopColor="#e8f7ff" />
      </linearGradient>

      <linearGradient id="grass" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#79b95e" />
        <stop offset="100%" stopColor="#477f3d" />
      </linearGradient>

      <radialGradient id="grassPatch">
        <stop offset="0%" stopColor="#b1ce73" stopOpacity=".28" />
        <stop offset="100%" stopColor="#b1ce73" stopOpacity="0" />
      </radialGradient>

      <linearGradient id="frameWood" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#b78954" />
        <stop offset="48%" stopColor="#93673d" />
        <stop offset="100%" stopColor="#704b2d" />
      </linearGradient>

      <linearGradient id="lightSpill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#ffd77c" stopOpacity=".42" />
        <stop offset="100%" stopColor="#ffd77c" stopOpacity="0" />
      </linearGradient>

      <filter id="softLight" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="18" />
      </filter>

      <radialGradient id="sunGlow">
        <stop offset="40%" stopColor="#fff6b0" />
        <stop offset="62%" stopColor="#ffd75e" />
        <stop offset="72%" stopColor="#ffd75e" stopOpacity="0" />
      </radialGradient>

      <linearGradient id="houseWall" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#f7ead1" />
        <stop offset="100%" stopColor="#e7d2ac" />
      </linearGradient>

      <linearGradient id="floorShade" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#b09d74" />
        <stop offset="100%" stopColor="#dccdaa" />
      </linearGradient>

      {/* Ambient occlusion on every wall: darkest right under the schach. */}
      <linearGradient id="wallShade" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#0d1b2e" stopOpacity="0.34" />
        <stop offset="35%" stopColor="#0d1b2e" stopOpacity="0.06" />
        <stop offset="100%" stopColor="#0d1b2e" stopOpacity="0.14" />
      </linearGradient>

      <radialGradient id="warmGlow">
        <stop offset="0%" stopColor="#ffd978" stopOpacity="0.9" />
        <stop offset="60%" stopColor="#ffb84d" stopOpacity="0.35" />
        <stop offset="100%" stopColor="#ffb84d" stopOpacity="0" />
      </radialGradient>

      <radialGradient id="contactShadow">
        <stop offset="0%" stopColor="#123018" stopOpacity="0.35" />
        <stop offset="100%" stopColor="#123018" stopOpacity="0" />
      </radialGradient>

      {/* Shade gathers at the house and feathers into the open yard. */}
      <linearGradient id="porchShadeColumn" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#162a3c" stopOpacity="0" />
        <stop offset="45%" stopColor="#162a3c" stopOpacity="0.07" />
        <stop offset="100%" stopColor="#162a3c" stopOpacity="0.22" />
      </linearGradient>

      {/* Warm sunbeams streaming from the sun onto the open-sky sukkah roof */}
      <linearGradient id="sunBeam" x1="0" y1="0" x2="0.4" y2="1">
        <stop offset="0%" stopColor="#fff8b8" stopOpacity="0.38" />
        <stop offset="65%" stopColor="#fff8b8" stopOpacity="0.12" />
        <stop offset="100%" stopColor="#fff8b8" stopOpacity="0" />
      </linearGradient>
    </defs>
  )
}
