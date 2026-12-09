/**
 * The little foods the candle uncovers. One 100x100 drawing each, in the same
 * hand-drawn register as the other games. Chametz and non-chametz share the
 * style on purpose: the difference is what the child has to know, not how the
 * art is drawn.
 */

import { memo } from 'react'
import type { FoodId } from './layout'

const OUT = '#3b2517'

const line = {
  stroke: OUT,
  strokeWidth: 2.4,
  strokeLinejoin: 'round' as const,
  strokeLinecap: 'round' as const,
}

export const FoodArt = memo(function FoodArt({ id, size = 74 }: { id: FoodId; size?: number }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} style={{ overflow: 'visible' }} aria-hidden>
      <ellipse cx={50} cy={88} rx={32} ry={4.6} fill="rgba(0,0,0,.28)" />
      {render(id)}
    </svg>
  )
})

function render(id: FoodId) {
  switch (id) {
    case 'bread':
      return (
        <g {...line}>
          <path d="M18,82 Q9,68 14,50 Q20,28 50,26 Q80,28 86,50 Q91,68 82,82 Z" fill="#c98a4a" />
          <path d="M18,82 Q12,66 18,50 Q26,34 50,32 Q74,34 82,50 Q88,66 82,82 Z" fill="#dba05f" />
          <path d="M26,36 Q34,28 48,28" stroke="#f0c98d" strokeWidth={3.2} fill="none" />
          <path d="M32,45 L40,37 M46,43 L54,35 M60,43 L68,35" stroke="#8c5328" strokeWidth={3} fill="none" />
          <path d="M20,80 H80" stroke="#a96735" strokeWidth={2.4} />
        </g>
      )

    case 'challah':
      return (
        <g {...line}>
          <ellipse cx={50} cy={56} rx={36} ry={26} fill="#d99a4e" />
          <path d="M22,44 Q34,33 50,32 Q66,33 78,44" fill="none" stroke="#f0c07a" strokeWidth={4} />
          <path d="M20,54 Q34,44 50,43 Q66,44 80,54" fill="none" stroke="#b06f2e" strokeWidth={4.4} />
          <path d="M20,64 Q34,54 50,53 Q66,54 80,64" fill="none" stroke="#b06f2e" strokeWidth={4.4} />
          <path d="M24,72 Q38,64 50,63 Q62,64 76,72" fill="none" stroke="#b06f2e" strokeWidth={4.4} />
          <path d="M30,40 Q38,37 46,36" stroke="#f6d39a" strokeWidth={2.6} fill="none" />
          {[[36,50], [52,46], [66,51], [45,62], [59,62], [31,60]].map(([x, y], i) => (
            <ellipse key={i} cx={x} cy={y} rx={1.7} ry={1.2} fill="#f7e6bf" transform={`rotate(-18 ${x} ${y})`} />
          ))}
        </g>
      )

    case 'bagel':
      return (
        <g {...line}>
          <ellipse cx={50} cy={52} rx={33} ry={29} fill="#c98c4c" />
          <ellipse cx={50} cy={52} rx={24} ry={20} fill="#dba05f" />
          <ellipse cx={50} cy={54} rx={12} ry={9} fill="#4a2c18" />
          <ellipse cx={50} cy={52} rx={12} ry={9} fill="#2f1d11" />
          <path d="M28,36 Q38,28 52,27" stroke="#f0c98d" strokeWidth={3.2} fill="none" />
          {[[34, 34], [46, 29], [59, 30], [70, 38], [72, 54], [66, 68], [50, 76], [34, 70], [26, 56]].map(([x, y], i) => (
            <ellipse key={i} cx={x} cy={y} rx={1.8} ry={1.2} fill="#f7e6bf" transform={`rotate(${i * 24} ${x} ${y})`} />
          ))}
        </g>
      )

    case 'pita':
      return (
        <g {...line}>
          <ellipse cx={50} cy={54} rx={36} ry={30} fill="#dfb16a" />
          <ellipse cx={50} cy={56} rx={32} ry={26} fill="#e9c382" />
          <path d="M22,50 Q34,42 50,42 Q66,42 78,50" fill="none" stroke="#c58f4a" strokeWidth={3} />
          <path d="M28,58 Q38,52 50,52 Q62,52 72,58" fill="none" stroke="#c58f4a" strokeWidth={2.4} opacity=".7" />
          <path d="M18,62 Q32,72 50,70" fill="none" stroke="#f5daa6" strokeWidth={3} />
          {[[36, 46], [58, 44], [44, 64], [64, 62], [30, 68]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={1.4} fill="#b17a3c" opacity=".8" />
          ))}
        </g>
      )

    case 'pretzel':
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <g stroke={OUT} strokeWidth={15}>
            <path d="M50,54 C34,32 16,42 22,60 C28,78 46,76 56,60" />
            <path d="M50,54 C66,32 84,42 78,60 C72,78 54,76 44,60" />
            <path d="M50,54 C48,70 38,78 30,84" />
            <path d="M50,54 C52,70 62,78 70,84" />
          </g>
          <g stroke="#b06f2e" strokeWidth={10}>
            <path d="M50,54 C34,32 16,42 22,60 C28,78 46,76 56,60" />
            <path d="M50,54 C66,32 84,42 78,60 C72,78 54,76 44,60" />
            <path d="M50,54 C48,70 38,78 30,84" />
            <path d="M50,54 C52,70 62,78 70,84" />
          </g>
          <g stroke="#d99a4e" strokeWidth={4}>
            <path d="M50,54 C34,32 16,42 22,60 C28,78 46,76 56,60" />
            <path d="M50,54 C66,32 84,42 78,60 C72,78 54,76 44,60" />
          </g>
          {[[30, 48], [42, 38], [58, 38], [70, 48], [74, 62], [26, 62], [44, 72], [58, 70], [40, 56], [60, 56]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={1.6} fill="#f7e6bf" />
          ))}
        </g>
      )

    case 'cracker':
      return (
        <g {...line}>
          {/* A round, deep-golden savoury cracker: a clearly different shape
              from pale square matzah, even at the 60px gameplay size. */}
          <g transform="rotate(-9 50 54)">
            <circle cx={50} cy={53} r={35} fill="#b9772c" />
            {Array.from({ length: 16 }).map((_, i) => {
              const a = (i / 16) * Math.PI * 2
              return (
                <circle
                  key={i}
                  cx={50 + Math.cos(a) * 34}
                  cy={53 + Math.sin(a) * 34}
                  r={4.2}
                  fill="#c98a3e"
                />
              )
            })}
            <circle cx={50} cy={53} r={32} fill="#dda24d" />
            <circle cx={50} cy={53} r={27} fill="#e7b25f" opacity=".75" />
            <path d="M28,34 Q38,27 50,26" stroke="#f4cf8a" strokeWidth={3} fill="none" />
            {[
              [38, 42, 4.2],
              [58, 40, 3.7],
              [48, 56, 4.6],
              [66, 54, 3.4],
              [36, 62, 3.8],
              [56, 69, 3.2],
            ].map(([x, y, r], i) => (
              <g key={i}>
                <circle cx={x} cy={y} r={r} fill="#8c5322" />
                <circle cx={x - 1} cy={y - 1.2} r={r * 0.45} fill="#5f3514" />
                <circle cx={x + 1.6} cy={y + 1.4} r={r * 0.6} fill="#b9772c" opacity=".55" />
              </g>
            ))}
            {[
              [32, 50],
              [64, 46],
              [46, 36],
              [70, 64],
              [40, 72],
              [54, 48],
              [28, 66],
            ].map(([x, y], i) => (
              <circle key={`s${i}`} cx={x} cy={y} r={1.1} fill="#fff4d6" opacity=".8" />
            ))}
          </g>
        </g>
      )

    case 'cookie':
      return (
        <g {...line}>
          <circle cx={50} cy={54} r={33} fill="#c98a4a" />
          <circle cx={50} cy={52} r={31} fill="#d99a58" />
          <path d="M28,34 Q38,26 50,25" stroke="#efc27f" strokeWidth={3} fill="none" />
          {[[36, 40], [52, 34], [66, 44], [30, 56], [48, 50], [64, 60], [40, 68], [56, 70], [72, 54], [44, 58]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={4.2} fill="#4a2c18" />
          ))}
          <path d="M28,68 Q34,74 42,74" stroke="#efc27f" strokeWidth={2.2} fill="none" opacity=".7" />
        </g>
      )

    case 'cake':
      return (
        <g {...line}>
          <path d="M22,54 L50,30 L78,54 L78,78 Q50,88 22,78 Z" fill="#f0cf9a" />
          <path d="M22,54 L50,30 L78,54 Q50,64 22,54 Z" fill="#f7e3bd" />
          <path d="M26,58 Q50,68 74,58 L74,68 Q50,78 26,68 Z" fill="#d98a8f" />
          <path d="M22,54 Q50,64 78,54" fill="none" stroke="#e4b6a8" strokeWidth={5} />
          <path d="M30,54 Q36,66 40,58 Q44,70 50,60 Q56,72 60,60 Q64,70 70,56" fill="none" stroke="#f4d6d8" strokeWidth={4} strokeLinecap="round" />
          <circle cx={50} cy={32} r={6.5} fill="#c9414e" />
          <path d="M50,26 Q52,20 57,18" fill="none" stroke="#4f8f49" strokeWidth={2.4} />
          <circle cx={50} cy={32} r={2.2} fill="#f08a92" />
        </g>
      )

    case 'donut':
      return (
        <g {...line}>
          <ellipse cx={50} cy={56} rx={34} ry={29} fill="#c98a4a" />
          <ellipse cx={50} cy={53} rx={34} ry={28} fill="#d99a58" />
          <ellipse cx={50} cy={51} rx={29} ry={23} fill="#ef9ab6" />
          <ellipse cx={50} cy={51} rx={11} ry={8.5} fill="#4a2c18" />
          <ellipse cx={50} cy={51} rx={9.5} ry={7} fill="#2f1d11" />
          <path d="M26,44 Q34,36 46,34" stroke="#ffc4d8" strokeWidth={3.2} fill="none" />
          {[[34, 38], [44, 34], [58, 34], [68, 40], [72, 52], [64, 60], [54, 64], [42, 62], [32, 54], [74, 46]].map(([x, y], i) => (
            <rect key={i} x={x} y={y} width={4.6} height={2.2} rx={1.1} fill={['#f4c93c', '#4fae4e', '#4a7de0', '#ffffff'][i % 4]} transform={`rotate(${i * 37} ${x} ${y})`} />
          ))}
        </g>
      )

    case 'pizza':
      return (
        <g {...line}>
          <path d="M50,86 L18,38 Q50,22 82,38 Z" fill="#e8b04c" />
          <path d="M50,80 L24,40 Q50,28 76,40 Z" fill="#f4c95e" />
          <path d="M18,38 Q50,22 82,38 Q50,48 18,38 Z" fill="#cf8b3c" />
          <path d="M22,40 Q50,30 78,40" fill="none" stroke="#b06f2e" strokeWidth={2} />
          {[[40, 50], [58, 52], [50, 64], [36, 62], [64, 66]].map(([x, y], i) => (
            <g key={i}>
              <circle cx={x} cy={y} r={6} fill="#c9414e" />
              <circle cx={x} cy={y} r={3.2} fill="#d95862" />
            </g>
          ))}
          <path d="M44,72 Q48,76 52,72" fill="none" stroke="#e0a13f" strokeWidth={2} />
        </g>
      )

    case 'matzah':
      return (
        <g {...line}>
          {/* A big, pale, rectangular sheet with gridded perforations and
              straight toasted ridges. No round scorch blobs that could pass
              for chocolate chips at gameplay size. */}
          <g transform="rotate(-5 50 54)">
            <path
              d="M13,25 Q30,21 47,23 Q63,21 73,24 L86,35 L86,80 Q67,84 50,82 Q31,85 13,80 Q11,52 13,25 Z"
              fill="#f2e0b0"
            />
            {/* a soft floury patch, with no separate outline of its own */}
            <path
              d="M17,30 Q31,26 46,28 Q52,34 50,43 Q34,47 20,44 Q16,37 17,30 Z"
              fill="#f9edcb"
              opacity=".7"
              stroke="none"
            />
            {/* toasted edges and thin roller streaks, never round blisters */}
            <path d="M16,77 Q33,81 50,79 Q67,81 83,78" fill="none" stroke="#d3b77e" strokeWidth={3} opacity=".5" />
            <path d="M16,28 Q31,24 47,26 Q64,24 77,28" fill="none" stroke="#e6d2a1" strokeWidth={2} opacity=".55" />
            <path d="M20,41 Q32,37 44,40" fill="none" stroke="#cfb073" strokeWidth={1.6} opacity=".5" />
            <path d="M33,63 Q44,59 56,62" fill="none" stroke="#c9a96a" strokeWidth={1.4} opacity=".4" />
            <path d="M56,34 Q65,37 75,34" fill="none" stroke="#d3b57a" strokeWidth={1.3} opacity=".4" />
            <path d="M58,72 Q67,75 78,71" fill="none" stroke="#c3a267" strokeWidth={1.3} opacity=".4" />
            {/* rows of characteristic tiny perforations */}
            {[36, 46, 57, 68].map((y, row) => (
              <g key={y} fill="#a87f49" opacity=".8" stroke="none">
                {[24, 36, 48, 60, 72].map((x, i) => (
                  <circle key={i} cx={x + (row % 2 ? 2 : 0)} cy={y + (i % 2 ? 0.7 : 0)} r={1.05} />
                ))}
              </g>
            ))}
            {/* a chipped corner and a small edge nick, pale rather than scorched */}
            <path d="M73,24 L86,35" stroke="#b08a50" strokeWidth={1.7} opacity=".85" />
            <path d="M13,63 L16,66" stroke="#c3a36b" strokeWidth={1.6} opacity=".6" />
          </g>
        </g>
      )

    case 'apple':
      return (
        <g {...line}>
          <path d="M50,30 Q32,20 24,38 Q18,54 26,70 Q34,86 46,78 Q50,76 54,78 Q66,86 74,70 Q82,54 76,38 Q68,20 50,30 Z" fill="#c9414e" />
          <path d="M50,30 Q36,24 28,42 Q24,56 30,68 Q36,80 46,74 Q50,72 50,66 Z" fill="#df5a66" />
          <path d="M42,40 Q36,48 36,58" stroke="#f08a92" strokeWidth={3} fill="none" />
          <path d="M50,30 Q49,22 52,16" fill="none" stroke="#6b4a2a" strokeWidth={3} />
          <path d="M52,20 Q62,12 70,18 Q64,28 52,24 Z" fill="#4f8f49" />
          <path d="M54,22 Q60,18 66,19" stroke="#7ab86b" strokeWidth={2} fill="none" />
        </g>
      )

    case 'banana':
      return (
        <g {...line} transform="translate(0 6)">
          <path d="M24,26 Q20,52 34,70 Q48,86 72,82 Q56,74 50,58 Q44,38 42,24 Q34,22 24,26 Z" fill="#f4d34a" />
          <path d="M28,30 Q24,52 38,68 Q46,76 58,78 Q48,68 44,54 Q38,38 38,28 Z" fill="#ffe884" />
          <path d="M24,26 Q33,24 42,24" fill="none" stroke="#8c6a2a" strokeWidth={3.4} />
          <path d="M72,82 Q65,80 58,78" fill="none" stroke="#8c6a2a" strokeWidth={3.4} />
          <path d="M32,40 Q30,54 38,66" stroke="#d9b93a" strokeWidth={2.2} fill="none" />
        </g>
      )

    case 'egg':
      return (
        <g {...line}>
          <path d="M50,22 Q68,22 74,44 Q80,68 66,80 Q56,88 44,82 Q28,74 28,54 Q28,32 50,22 Z" fill="#f2e8d4" />
          <path d="M50,26 Q64,26 69,46 Q73,64 63,75 Q55,82 46,77 Q34,70 34,54 Q34,36 50,26 Z" fill="#fbf5e7" />
          <path d="M40,38 Q36,46 37,54" stroke="#ffffff" strokeWidth={3} fill="none" />
          <path d="M44,70 Q52,74 60,69" fill="none" stroke="#dccfba" strokeWidth={2} />
        </g>
      )

    case 'potato':
      return (
        <g {...line}>
          {/* An earthy, elongated, lumpy tuber. The asymmetric contour and
              dull skin keep it away from the round chocolate-chip cookie. */}
          <g transform="rotate(-20 50 53)">
            <path
              d="M10,48 C11,41 17,36 25,36 C29,30 36,27 42,30 C48,26 57,27 61,32 C70,32 80,38 84,45 C89,52 86,60 78,63 C72,69 63,72 55,69 C48,73 38,72 33,66 C24,66 16,61 13,55 C11,52 10,50 10,48 Z"
              fill="#8a5429"
            />
            <path
              d="M15,48 C16,43 21,39 27,39 C31,34 37,32 42,34 C48,31 56,32 59,36 C67,37 76,41 79,47 C82,53 80,58 74,61 C68,66 61,68 55,65 C48,68 40,68 35,63 C28,63 21,59 18,54 C16,52 15,50 15,48 Z"
              fill="#a9703f"
            />
            <path d="M23,42 C30,36 38,34 45,37 C52,33 61,35 66,40" stroke="#c68b54" strokeWidth={3.2} fill="none" opacity=".9" />
            {/* shallow skin eyes: short grooves with a pale rim, never chips */}
            <path
              d="M27,51 q4.4,-2.6 8.2,-.4 M42,38.5 q3.4,-1.6 6.6,.4 M58,53 q4.8,-2.2 8.6,-.2 M36,61.5 q3.6,-1.6 6.8,.2"
              stroke="#6b411f"
              strokeWidth={1.8}
              fill="none"
              opacity=".9"
            />
            <path
              d="M28.5,54 q4,-1.8 7.2,-.2 M43.5,41.5 q3,-1 5.8,.3 M59.5,56 q4.2,-1.6 7.4,0 M37.5,64.5 q3.2,-1 6,.2"
              stroke="#cf9459"
              strokeWidth={1.1}
              fill="none"
              opacity=".7"
            />
            <path d="M32,47 l1.8,.3 M49,42 l1.5,.2" stroke="#5a351a" strokeWidth={1.5} opacity=".7" />
            <ellipse cx={31} cy={58} rx={6} ry={2.8} fill="#96602f" opacity=".5" stroke="none" />
            <ellipse cx={62} cy={43} rx={5} ry={2.4} fill="#96602f" opacity=".42" stroke="none" />
            <path d="M55,65 C63,67 72,63 76,57 C78,63 72,68 63,69 C58,69 56,67 55,65 Z" fill="#844e25" opacity=".5" stroke="none" />
          </g>
        </g>
      )

    case 'carrot':
      return (
        <g {...line}>
          <path d="M50,86 Q30,68 28,44 Q28,34 40,32 L64,32 Q72,34 70,44 Q66,68 50,86 Z" fill="#e88434" transform="rotate(8 50 56)" />
          <path d="M44,40 Q40,58 48,76" stroke="#f4a85a" strokeWidth={3} fill="none" />
          <path d="M34,34 Q28,18 22,14 Q30,30 26,34 Q36,34 40,36" fill="#4f8f49" />
          <path d="M42,30 Q40,12 36,6 Q40,22 34,30 Q44,26 48,30" fill="#3f8a37" />
          <path d="M50,30 Q52,12 58,8 Q54,24 60,30 Q52,28 50,34" fill="#61a758" />
          {[46, 56, 66].map((y, i) => (
            <path key={i} d={`M${38 + i * 2},${y} Q50,${y + 5} ${62 - i * 2},${y}`} fill="none" stroke="#c96a28" strokeWidth={1.8} />
          ))}
        </g>
      )

    case 'cheese':
      return (
        <g {...line}>
          <path d="M18,74 L34,34 Q50,42 82,36 L82,74 Z" fill="#e8b23f" />
          <path d="M18,74 L34,34 Q50,42 82,36" fill="none" stroke="#f4cf6a" strokeWidth={3} />
          <path d="M18,74 L82,74 L82,66 L18,58 Z" fill="#c9912c" />
          {[[40, 52, 6], [58, 46, 4.4], [68, 60, 5], [48, 64, 3.6], [30, 46, 3.2], [70, 40, 2.8]].map(([x, y, r], i) => (
            <g key={i} stroke="none">
              <circle cx={x} cy={y} r={r} fill="#c08a2a" />
              <circle cx={x + 1.4} cy={y + 1.2} r={r * 0.55} fill="#a57422" />
            </g>
          ))}
        </g>
      )

    case 'grapes':
      return (
        <g {...line}>
          <path d="M50,30 Q48,20 54,14" fill="none" stroke="#6b4a2a" strokeWidth={3} />
          <path d="M52,22 Q64,12 72,20 Q64,30 54,28 Z" fill="#4f8f49" />
          <path d="M50,24 Q42,18 38,24 Q44,30 50,30 Z" fill="#61a758" />
          {[
            [50, 34], [38, 40], [62, 40], [30, 50], [50, 50], [70, 50], [38, 60], [62, 60], [50, 70], [28, 64], [72, 64], [50, 82],
          ].map(([x, y], i) => (
            <g key={i}>
              <circle cx={x} cy={y} r={9.5} fill="#7a4c9e" />
              <circle cx={x - 2.4} cy={y - 2.8} r={3.2} fill="#a47ac4" />
            </g>
          ))}
        </g>
      )

    case 'orange':
      return (
        <g {...line}>
          <circle cx={50} cy={54} r={32} fill="#e8761a" />
          <circle cx={49} cy={52.5} r={29.5} fill="#ff9826" />
          <path d="M33,37 Q25,46 27,58" stroke="#ffc36e" strokeWidth={4.2} fill="none" opacity=".9" />
          {/* faint pores, kept lighter than the peel and with no outline */}
          {[[38, 44], [58, 42], [66, 52], [44, 64], [56, 68], [34, 56], [70, 62], [49, 57]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={0.8} fill="#e08a1e" opacity=".5" stroke="none" />
          ))}
          <path d="M50,23 Q49,16 53,11" fill="none" stroke="#6b4a2a" strokeWidth={2.8} />
          {/* clear stem, leaf and calyx silhouette */}
          <path d="M52,17 Q60,7 72,9 Q71,20 60,23 Q55,24 52,21 Z" fill="#3f8a37" />
          <path d="M54,20 Q62,14 70,11" fill="none" stroke="#7ab86b" strokeWidth={1.5} opacity=".9" />
          <path d="M41,23 Q46,19 50,22 Q54,19 59,23 Q50,27 41,23 Z" fill="#4f8f49" />
        </g>
      )

    case 'cucumber':
      return (
        <g {...line} transform="rotate(-16 50 54)">
          <rect x={20} y={38} width={60} height={32} rx={16} fill="#3f8a37" />
          <rect x={24} y={41} width={52} height={26} rx={13} fill="#61a758" />
          <path d="M24,50 Q50,44 76,50" stroke="#8ccb76" strokeWidth={3} fill="none" />
          <path d="M24,58 Q50,52 76,58" stroke="#4f8f49" strokeWidth={2.2} fill="none" />
          {[32, 44, 56, 68].map((x, i) => (
            <circle key={i} cx={x} cy={i % 2 ? 46 : 62} r={1.2} fill="#2e6e2a" />
          ))}
          <path d="M80,50 Q84,46 86,40" fill="none" stroke="#3f8a37" strokeWidth={2.4} />
        </g>
      )
  }
}
