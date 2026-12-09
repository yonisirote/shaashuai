/**
 * The things a child moves to search underneath: cushions, drawers, boxes,
 * coats, the oven door. Each is drawn in a normalised 100x100 box and stretched
 * to the spot's size on the stage, so one drawing can be a wide bench seat or a
 * tall wardrobe door.
 */

import { memo } from 'react'
import type { CoverKind } from './layout'

const OUT = '#2a1b12'

const line = {
  stroke: OUT,
  strokeWidth: 2.3,
  strokeLinejoin: 'round' as const,
  strokeLinecap: 'round' as const,
}

export const CoverArt = memo(function CoverArt({ kind }: { kind: CoverKind }) {
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%" preserveAspectRatio="none" style={{ overflow: 'visible' }} aria-hidden>
      {render(kind)}
    </svg>
  )
})

function render(kind: CoverKind) {
  switch (kind) {
    case 'cushion':
      return (
        <g {...line}>
          {/* a flattened seat cushion, piped and slightly sagging in the middle */}
          <rect x={4} y={13} width={92} height={74} rx={15} fill="#8a3a36" />
          <rect x={6} y={10} width={88} height={72} rx={14} fill="#ad524b" />
          <path d="M10,26 Q50,18 90,26 L88,52 Q50,58 12,52 Z" fill="#c0685f" opacity=".55" />
          <path d="M12,72 Q50,79 88,72" fill="none" stroke="#7a2f2b" strokeWidth={2.6} opacity=".8" />
          <path d="M11,24 Q11,16 24,13 L76,13 Q89,16 89,24" fill="none" stroke="#d98a84" strokeWidth={2.2} />
          <path d="M11,62 Q11,72 24,76 L76,76 Q89,72 89,62" fill="none" stroke="#8a3a36" strokeWidth={2.2} opacity=".75" />
          <path d="M22,64 Q50,69 78,64" fill="none" stroke="#d98a84" strokeWidth={1.4} opacity=".4" />
          <path d="M17,20 Q30,16 46,17" stroke="#e0a19a" strokeWidth={2} fill="none" opacity=".75" />
          <path d="M58,66 Q68,65 75,63" stroke="#7a2f2b" strokeWidth={1.4} fill="none" opacity=".55" />
        </g>
      )

    case 'pillow':
      return (
        <g {...line}>
          <path d="M8,16 Q50,8 92,16 Q98,50 92,84 Q50,92 8,84 Q2,50 8,16 Z" fill="#d9c2a6" />
          <path d="M13,20 Q50,13 87,20 Q92,50 87,80 Q50,87 13,80 Q8,50 13,20 Z" fill="#ecd9be" />
          <path d="M20,24 Q34,20 46,21" stroke="#f8ecda" strokeWidth={2.8} fill="none" />
          <path d="M54,24 L64,32 L58,42 L48,36 Z M74,56 L82,64 L74,72 L66,66 Z" fill="#c9a97f" opacity=".55" />
          <circle cx={50} cy={50} r={3.2} fill="#b58e62" />
          <path d="M10,18 Q4,10 12,6 M90,18 Q96,10 88,6 M10,82 Q4,90 12,94 M90,82 Q96,90 88,94" stroke="#c9a97f" strokeWidth={2} fill="none" />
        </g>
      )

    case 'blanket':
      return (
        <g {...line}>
          <path d="M4,20 Q50,12 96,20 L94,78 Q50,86 6,78 Z" fill="#6e8fa8" />
          <path d="M8,24 Q50,17 92,24 L91,74 Q50,81 9,74 Z" fill="#83a7be" />
          <path d="M10,34 Q50,28 90,34 M10,48 Q50,42 90,48 M10,62 Q50,56 90,62" stroke="#e3eef4" strokeWidth={4} fill="none" opacity=".9" />
          <path d="M10,72 Q50,78 90,72" stroke="#5b7b92" strokeWidth={2.4} fill="none" />
          {Array.from({ length: 12 }).map((_, i) => (
            <path key={i} d={`M${8 + i * 7.2},78 L${8 + i * 7.2},89`} stroke="#d8e6ee" strokeWidth={2} />
          ))}
          <path d="M14,28 Q28,23 42,24" stroke="#c0d5e1" strokeWidth={2.4} fill="none" />
        </g>
      )

    case 'drawer':
      return (
        <g {...line}>
          <rect x={2} y={8} width={96} height={84} rx={7} fill="#8f5a2d" />
          <rect x={5} y={11} width={90} height={78} rx={5} fill="#a9713c" />
          <rect x={10} y={16} width={80} height={26} rx={4} fill="#b98247" opacity=".65" />
          <path d="M14,18 Q34,14 58,16" stroke="#d9a86c" strokeWidth={2.4} fill="none" opacity=".8" />
          <path d="M18,64 Q38,68 58,65" stroke="#7b4a24" strokeWidth={1.8} fill="none" opacity=".55" />
          <rect x={40} y={48} width={20} height={7} rx={3.5} fill="#5f3a1c" />
          <rect x={42} y={50} width={16} height={3} rx={1.5} fill="#d6a468" />
          <circle cx={12} cy={50} r={1.6} fill="#5f3a1c" />
          <circle cx={88} cy={50} r={1.6} fill="#5f3a1c" />
        </g>
      )

    case 'cabinet':
      return (
        <g {...line}>
          <rect x={3} y={2} width={94} height={96} rx={5} fill="#8f5a2d" />
          <rect x={6} y={5} width={88} height={90} rx={3} fill="#a9713c" />
          <rect x={12} y={12} width={76} height={33} rx={2} fill="#9b6533" />
          <rect x={12} y={55} width={76} height={33} rx={2} fill="#9b6533" />
          <rect x={15} y={15} width={70} height={27} rx={2} fill="#b98247" opacity=".55" />
          <rect x={15} y={58} width={70} height={27} rx={2} fill="#b98247" opacity=".55" />
          <circle cx={82} cy={50} r={4.2} fill="#4f2f13" />
          <circle cx={81} cy={49} r={1.8} fill="#d9a86c" />
          <path d="M8,20 V80" stroke="#6b3f1c" strokeWidth={2.4} opacity=".7" />
          <path d="M18,20 Q36,17 56,18" stroke="#d9a86c" strokeWidth={2} fill="none" opacity=".6" />
        </g>
      )

    case 'box':
      return (
        <g {...line}>
          <path d="M5,26 L22,14 Q50,9 78,14 L95,26 L95,84 Q50,92 5,84 Z" fill="#b8864e" />
          <path d="M5,26 Q50,34 95,26 L95,84 Q50,92 5,84 Z" fill="#c9975a" />
          <path d="M5,26 Q50,34 95,26 Q50,18 5,26 Z" fill="#d9a86c" />
          <path d="M22,14 L28,26 L34,17" fill="none" stroke="#a97038" strokeWidth={2} />
          <path d="M50,20 L50,88" stroke="#8f5a2d" strokeWidth={7} opacity=".65" />
          <path d="M50,20 L50,88" stroke="#e0c08e" strokeWidth={4} opacity=".6" />
          <path d="M62,44 H86 V62 H62 Z" fill="#ead8b6" stroke="#a97038" strokeWidth={1.4} />
          <path d="M66,49 H82 M66,54 H78 M66,59 H81" stroke="#b08a5a" strokeWidth={1.4} />
          <path d="M10,32 Q24,37 40,35" stroke="#e3b77c" strokeWidth={2.2} fill="none" />
        </g>
      )

    case 'rug':
      return (
        <g {...line}>
          <path d="M4,20 L96,14 L94,82 L6,88 Z" fill="#8a3a36" />
          <path d="M9,24 L91,19 L89,78 L11,83 Z" fill="#a84b44" />
          <path d="M15,29 L85,25 L84,72 L16,77 Z" fill="none" stroke="#e0b26a" strokeWidth={2.6} />
          <path d="M26,42 L46,32 L64,40 L48,52 Z M54,58 L74,50 L82,62 L64,70 Z" fill="none" stroke="#e0b26a" strokeWidth={2.2} opacity=".9" />
          {Array.from({ length: 11 }).map((_, i) => (
            <path key={`l${i}`} d={`M${5 + i * 8.6},19 L${3 + i * 8.6},10`} stroke="#e0b26a" strokeWidth={1.8} />
          ))}
          {Array.from({ length: 11 }).map((_, i) => (
            <path key={`r${i}`} d={`M${7 + i * 8.4},87 L${5 + i * 8.4},96`} stroke="#e0b26a" strokeWidth={1.8} />
          ))}
        </g>
      )

    case 'chest':
      return (
        <g {...line}>
          <path d="M3,24 Q50,12 97,24 L97,76 Q50,90 3,76 Z" fill="#8f5a2d" />
          <path d="M7,28 Q50,18 93,28 L93,42 Q50,52 7,42 Z" fill="#b98247" />
          <path d="M7,28 Q50,18 93,28 Q50,38 7,28 Z" fill="#d9a86c" />
          <path d="M10,46 Q50,56 90,46" fill="none" stroke="#6b3f1c" strokeWidth={2.2} />
          <path d="M20,24 L20,22 M80,24 L80,22" stroke="#4f2f13" strokeWidth={2.4} />
          <rect x={44} y={48} width={12} height={18} rx={2} fill="#c9a24c" />
          <circle cx={50} cy={56} r={2} fill="#4f2f13" />
          <path d="M16,32 Q32,26 48,27" stroke="#e8c08a" strokeWidth={2.2} fill="none" />
          <path d="M30,66 L36,60 L42,66 L36,72 Z M58,66 L64,60 L70,66 L64,72 Z" fill="#e0b26a" opacity=".55" />
        </g>
      )

    case 'basket':
      return (
        <g {...line}>
          <path d="M10,18 Q50,10 90,18 L84,88 Q50,96 16,88 Z" fill="#b9874a" />
          <path d="M16,26 Q50,34 84,26 L80,82 Q50,89 20,82 Z" fill="#c9975a" />
          <path d="M18,40 Q50,48 82,40 M19,56 Q50,64 81,56 M20,72 Q50,79 80,72" fill="none" stroke="#a97038" strokeWidth={2.2} />
          <path d="M28,26 L24,84 M44,30 L42,87 M58,30 L60,87 M74,27 L78,84" fill="none" stroke="#a97038" strokeWidth={1.6} opacity=".7" />
          <path d="M8,16 Q50,6 92,16" fill="none" stroke="#8f5a2d" strokeWidth={5} />
          <path d="M24,16 Q28,4 40,6 Q48,10 46,15 M56,15 Q58,6 70,8 Q80,12 74,17" fill="#e3eef4" stroke="#9fb6c4" strokeWidth={2} />
          <path d="M36,25 Q50,20 64,25" stroke="#e8c08a" strokeWidth={2.2} fill="none" />
        </g>
      )

    case 'bin':
      return (
        <g {...line}>
          <path d="M18,18 Q50,10 82,18 L88,84 Q50,94 12,84 Z" fill="#4a7fa8" />
          <path d="M24,24 Q50,31 76,24 L81,79 Q50,87 19,79 Z" fill="#5b93bd" />
          <path d="M28,34 Q50,39 72,34 M29,48 Q50,53 71,48 M30,62 Q50,67 70,62" fill="none" stroke="#3c6d93" strokeWidth={2} opacity=".7" />
          <path d="M14,18 Q50,8 86,18" fill="none" stroke="#3c6d93" strokeWidth={5} />
          <path d="M38,46 Q42,40 47,44 Q52,38 56,44 Q61,40 64,46 Q60,52 50,52 Q40,52 38,46 Z" fill="none" stroke="#d7e8f2" strokeWidth={2.2} />
          <path d="M50,46 L50,52" stroke="#d7e8f2" strokeWidth={1.8} />
          <path d="M30,25 Q40,21 50,21" stroke="#9cc2d9" strokeWidth={2.2} fill="none" />
        </g>
      )

    case 'binlid':
      return (
        <g {...line}>
          <path d="M4,38 Q4,26 20,24 L80,24 Q96,26 96,38 L94,66 Q94,78 80,80 L20,80 Q6,78 6,66 Z" fill="#4a7fa8" />
          <path d="M9,40 Q9,31 22,30 L78,30 Q91,31 91,40 L89,63 Q89,72 78,73 L22,73 Q11,72 11,63 Z" fill="#5b93bd" />
          <path d="M11,40 Q50,32 89,40 Q50,48 11,40 Z" fill="#7aacd0" />
          <path d="M30,20 H70 Q74,20 74,25 V30 H26 V25 Q26,20 30,20 Z" fill="#3c6d93" />
          <rect x={42} y={22} width={16} height={5} rx={2.5} fill="#9cc2d9" />
          <path d="M14,58 Q50,64 86,58" stroke="#3c6d93" strokeWidth={2} fill="none" opacity=".6" />
        </g>
      )

    case 'backpack':
      return (
        <g {...line}>
          <path d="M20,30 Q50,16 80,30 L86,82 Q50,94 14,82 Z" fill="#4a7de0" />
          <path d="M24,34 Q50,24 76,34 L80,76 Q50,85 20,76 Z" fill="#5b8ce8" />
          <path d="M30,34 Q50,26 70,34 Q74,48 70,62 Q50,70 30,62 Q26,48 30,34 Z" fill="#3f6fc9" />
          <path d="M32,44 Q50,50 68,44" fill="none" stroke="#2f57a0" strokeWidth={2.2} />
          <path d="M40,60 L60,60" stroke="#2f57a0" strokeWidth={2.2} />
          <path d="M28,22 Q50,10 72,22" fill="none" stroke="#2f57a0" strokeWidth={5} />
          <path d="M30,26 Q22,50 24,78 M70,26 Q78,50 76,78" fill="none" stroke="#2f57a0" strokeWidth={3} />
          <path d="M46,18 Q50,14 54,18" fill="none" stroke="#e0b26a" strokeWidth={2.6} />
          <path d="M34,40 Q42,36 50,38" stroke="#9fbdf4" strokeWidth={2.2} fill="none" />
        </g>
      )

    case 'washer':
      return (
        <g {...line}>
          <circle cx={50} cy={50} r={48} fill="#c4d3da" />
          <circle cx={50} cy={50} r={43} fill="#d7e2e7" />
          <circle cx={50} cy={50} r={34} fill="#8fa4ad" />
          <circle cx={50} cy={50} r={29} fill="#5d7783" />
          <circle cx={50} cy={50} r={23} fill="#2d3f49" />
          <path d="M32,38 Q40,31 51,30" stroke="#8fb3c4" strokeWidth={4} fill="none" strokeLinecap="round" />
          <circle cx={50} cy={50} r={26} fill="none" stroke="#e7eef1" strokeWidth={3} />
          <path d="M19,66 Q28,79 44,84" fill="none" stroke="#eef3f5" strokeWidth={2.4} opacity=".7" strokeLinecap="round" />
          <rect x={90} y={42} width={9} height={16} rx={4} fill="#8fa4ad" />
          <path d="M94,45 V55" stroke="#d7e2e7" strokeWidth={2} strokeLinecap="round" />
          <circle cx={50} cy={50} r={43} fill="none" stroke="#eef3f5" strokeWidth={1.6} opacity=".5" />
        </g>
      )

    case 'fridge':
      return (
        <g {...line}>
          <rect x={5} y={2} width={90} height={96} rx={5} fill="#c9d3d8" />
          <rect x={8} y={5} width={84} height={90} rx={3} fill="#dde6e9" />
          <path d="M8,34 H92" stroke="#a9b6bc" strokeWidth={2.6} />
          <rect x={14} y={14} width={28} height={12} rx={3} fill="#e8a54b" />
          <circle cx={18} cy={20} r={2.6} fill="#c9414e" />
          <rect x={46} y={14} width={16} height={12} rx={3} fill="#7fb3b8" />
          <path d="M78,44 V72" stroke="#8fa4ad" strokeWidth={5} strokeLinecap="round" />
          <path d="M78,42 V74" stroke="#eef3f5" strokeWidth={2} strokeLinecap="round" />
          <path d="M14,58 Q18,54 24,55 M14,70 Q20,67 26,69" stroke="#b7c4ca" strokeWidth={1.8} fill="none" />
          <path d="M14,78 H54" stroke="#eef3f5" strokeWidth={2} />
        </g>
      )

    case 'oven':
      return (
        <g {...line}>
          <rect x={4} y={6} width={92} height={88} rx={6} fill="#a9b6bc" />
          <rect x={8} y={10} width={84} height={80} rx={4} fill="#c4d3da" />
          <rect x={16} y={22} width={68} height={48} rx={4} fill="#3b4b53" />
          <rect x={20} y={26} width={60} height={40} rx={3} fill="#1d272c" />
          <path d="M28,36 Q38,30 52,31" stroke="#6d8794" strokeWidth={2.6} fill="none" opacity=".8" />
          <path d="M14,16 H86" stroke="#7d919a" strokeWidth={5} strokeLinecap="round" />
          <path d="M14,78 H86" stroke="#7d919a" strokeWidth={3} strokeLinecap="round" />
          <circle cx={22} cy={16} r={2.2} fill="#4a5a62" />
          <circle cx={78} cy={16} r={2.2} fill="#4a5a62" />
        </g>
      )

    case 'plate':
      return (
        <g {...line}>
          <ellipse cx={50} cy={54} rx={47} ry={38} fill="#e8e0d0" />
          <ellipse cx={50} cy={52} rx={43} ry={34} fill="#f7f2e8" />
          <ellipse cx={50} cy={52} rx={30} ry={23} fill="none" stroke="#c9c0ae" strokeWidth={2} />
          <ellipse cx={50} cy={52} rx={35} ry={27} fill="none" stroke="#d9cfbc" strokeWidth={2.4} />
          <path d="M20,52 Q34,42 50,42 Q66,42 80,52" fill="none" stroke="#ffffff" strokeWidth={2.2} opacity=".8" />
          <path d="M50,18 Q26,24 16,44" fill="none" stroke="#d9cfbc" strokeWidth={1.8} opacity=".7" />
        </g>
      )

    case 'clothes':
      return (
        <g {...line}>
          <path d="M8,74 Q12,40 34,36 Q48,34 52,50 Q58,32 76,38 Q94,44 92,74 Q50,86 8,74 Z" fill="#7b8fa8" />
          <path d="M20,74 Q22,50 38,46 Q46,44 48,56 Q54,42 70,46 Q84,52 82,74 Q52,82 20,74 Z" fill="#9db3c8" />
          <path d="M22,60 Q32,54 44,58" stroke="#c6d6e4" strokeWidth={2.6} fill="none" />
          <path d="M58,56 Q68,50 78,54" stroke="#c6d6e4" strokeWidth={2.4} fill="none" />
          <path d="M64,74 Q70,62 78,60 Q84,60 82,68 Q78,78 66,80 Z" fill="#e07a8a" />
          <path d="M64,74 Q72,70 80,70" stroke="#f2aab6" strokeWidth={2} fill="none" />
          <path d="M14,78 Q50,86 88,78" stroke="#5b7088" strokeWidth={2.2} fill="none" />
          <path d="M30,42 Q38,38 46,44" stroke="#c6d6e4" strokeWidth={2} fill="none" />
        </g>
      )

    case 'coat':
      return (
        <g {...line}>
          <path d="M50,10 L34,18 L24,80 L38,84 L50,42 L62,84 L76,80 L66,18 Z" fill="#6b4a7a" />
          <path d="M50,14 L38,20 L30,78 L38,80 L50,44 L62,80 L70,78 L62,20 Z" fill="#7f5b90" />
          <path d="M50,14 L42,22 L50,34 L58,22 Z" fill="#5a3c68" />
          <path d="M50,34 V82" stroke="#5a3c68" strokeWidth={2.4} />
          <circle cx={53} cy={46} r={1.8} fill="#d9a86c" />
          <circle cx={53} cy={58} r={1.8} fill="#d9a86c" />
          <circle cx={53} cy={70} r={1.8} fill="#d9a86c" />
          <path d="M40,30 Q34,30 30,36 M60,30 Q66,30 70,36" fill="none" stroke="#5a3c68" strokeWidth={2.2} />
          <path d="M44,24 Q50,28 56,24" fill="none" stroke="#d9a86c" strokeWidth={2.2} />
          <path d="M46,6 Q50,2 54,6 L58,12 H42 Z" fill="#8fa4ad" />
        </g>
      )

    case 'shoe':
      return (
        <g {...line}>
          <path d="M8,70 Q8,48 30,44 L46,42 Q58,40 66,30 L72,38 Q76,48 88,52 Q96,56 94,70 Q94,80 82,80 L20,80 Q8,80 8,70 Z" fill="#c9d3d8" />
          <path d="M12,68 Q12,52 32,48 L46,46 Q58,44 66,36 L70,42 Q74,52 88,56 Q90,58 90,68 Z" fill="#e3e9ec" />
          <path d="M20,78 H84" stroke="#e8eef1" strokeWidth={5} strokeLinecap="round" />
          <path d="M36,52 Q42,48 48,46 M38,58 Q44,54 50,52 M40,64 Q46,60 52,58" stroke="#5b8ce8" strokeWidth={2.6} fill="none" />
          <path d="M30,44 Q38,38 46,40" stroke="#ffffff" strokeWidth={2} fill="none" />
          <path d="M60,62 Q68,58 76,60" stroke="#b7c4ca" strokeWidth={2} fill="none" />
        </g>
      )

    case 'suitcase':
      return (
        <g {...line}>
          <path d="M8,34 Q8,24 20,24 H80 Q92,24 92,34 V80 Q92,88 82,88 H18 Q8,88 8,80 Z" fill="#8a5a3a" />
          <path d="M12,38 Q12,30 22,30 H78 Q88,30 88,38 V78 Q88,84 80,84 H20 Q12,84 12,78 Z" fill="#a9713c" />
          <path d="M28,30 V84 M72,30 V84" stroke="#6b3f1c" strokeWidth={5} />
          <path d="M28,30 V84 M72,30 V84" stroke="#d9a86c" strokeWidth={2} opacity=".5" />
          <path d="M40,18 H60 Q64,18 64,24 V30 H36 V24 Q36,18 40,18 Z" fill="#5f3a1c" />
          <path d="M42,30 V22 H58 V30" fill="none" stroke="#d9a86c" strokeWidth={2} />
          <rect x={44} y={44} width={12} height={16} rx={2} fill="#c9a24c" />
          <circle cx={50} cy={52} r={2} fill="#4f2f13" />
          <path d="M16,38 Q20,34 26,34" stroke="#d9a86c" strokeWidth={2} fill="none" />
          <path d="M78,66 Q84,62 86,66 Q86,72 80,74 Z" fill="#c9414e" opacity=".7" />
        </g>
      )

    case 'crate':
      return (
        <g {...line}>
          <rect x={4} y={10} width={92} height={84} rx={4} fill="#8f5a2d" />
          <rect x={8} y={14} width={84} height={76} rx={3} fill="#a9713c" />
          <path d="M8,22 H92 M8,38 H92 M8,54 H92 M8,70 H92" stroke="#8f5a2d" strokeWidth={2.4} opacity=".75" />
          <path d="M14,14 V90 M26,14 V90 M74,14 V90 M86,14 V90" stroke="#8f5a2d" strokeWidth={2.2} opacity=".65" />
          <path d="M14,10 L26,90 M86,10 L74,90" stroke="#b98247" strokeWidth={2} opacity=".45" />
          <path d="M10,16 Q30,12 50,13" stroke="#d9a86c" strokeWidth={2.2} fill="none" opacity=".6" />
        </g>
      )

    case 'jar':
      return (
        <g {...line}>
          <path d="M22,22 Q18,32 18,42 V84 Q18,92 26,92 H74 Q82,92 82,84 V42 Q82,32 78,22 Z" fill="#b7cdd6" />
          <path d="M26,26 Q22,36 22,44 V82 Q22,88 28,88 H72 Q78,88 78,82 V44 Q78,36 74,26 Z" fill="#d4e2e8" />
          <rect x={20} y={10} width={60} height={14} rx={5} fill="#a9b6bc" />
          <rect x={23} y={12} width={54} height={5} rx={2.5} fill="#d7e2e7" />
          <path d="M30,36 Q26,54 28,72" stroke="#ffffff" strokeWidth={3} fill="none" opacity=".8" />
          <path d="M68,34 Q72,50 70,66" stroke="#9fb6c4" strokeWidth={2} fill="none" />
          <path d="M34,70 Q50,76 66,70" stroke="#8fa4ad" strokeWidth={2} fill="none" opacity=".6" />
        </g>
      )

    case 'toolbox':
      return (
        <g {...line}>
          <path d="M6,36 Q6,28 16,28 H84 Q94,28 94,36 V82 Q94,90 84,90 H16 Q6,90 6,82 Z" fill="#9c352b" />
          <path d="M10,40 Q10,33 18,33 H82 Q90,33 90,40 V80 Q90,85 82,85 H18 Q10,85 10,80 Z" fill="#c9543f" />
          <path d="M34,20 H66 Q70,20 70,25 V33 H30 V25 Q30,20 34,20 Z" fill="#7a2a22" />
          <path d="M38,33 V24 H62 V33" fill="none" stroke="#e0b26a" strokeWidth={2.4} />
          <rect x={42} y={44} width={16} height={10} rx={2} fill="#c9a24c" />
          <circle cx={50} cy={49} r={2} fill="#5f2a1c" />
          <path d="M13,42 Q22,38 32,39" stroke="#e07a66" strokeWidth={2.2} fill="none" />
          <path d="M12,76 H88" stroke="#9c352b" strokeWidth={2} opacity=".7" />
        </g>
      )

    case 'armrest':
      return (
        <g {...line}>
          <path d="M6,28 Q6,18 20,18 H80 Q94,18 94,28 V70 Q94,82 80,82 H20 Q6,82 6,70 Z" fill="#211b18" />
          <path d="M10,31 Q10,23 22,23 H78 Q90,23 90,31 V67 Q90,76 78,76 H22 Q10,76 10,67 Z" fill="#3c302a" />
          <path d="M10,31 Q10,23 22,23 H78 Q90,23 90,31" fill="none" stroke="#6b5648" strokeWidth={2} />
          <path d="M16,57 Q50,63 84,57" fill="none" stroke="#6b5648" strokeWidth={1.8} opacity=".7" />
          <path d="M14,45 Q50,51 86,45" fill="none" stroke="#1b1512" strokeWidth={1.6} strokeDasharray="3 4" opacity=".8" />
          <rect x={36} y={37} width={28} height={12} rx={4} fill="#171210" />
          <rect x={41} y={40} width={18} height={6} rx={3} fill="#4a3c34" />
          <path d="M16,36 Q28,40 40,39" stroke="#5c4b40" strokeWidth={1.6} fill="none" opacity=".7" />
        </g>
      )

    case 'cloth':
      return (
        <g {...line}>
          <path d="M6,24 Q30,14 48,26 Q68,38 94,22 L94,72 Q68,88 48,74 Q28,62 6,76 Z" fill="#d9c2a6" />
          <path d="M10,29 Q32,20 48,30 Q68,42 90,27 L90,68 Q68,80 48,69 Q28,59 10,70 Z" fill="#ecd9be" />
          <path d="M12,40 Q34,32 48,40 Q68,52 88,39" fill="none" stroke="#c98a4a" strokeWidth={4} opacity=".7" />
          <path d="M12,58 Q34,50 48,58 Q68,70 88,57" fill="none" stroke="#c98a4a" strokeWidth={3} opacity=".55" />
          <path d="M18,34 Q28,30 38,34" stroke="#f8ecda" strokeWidth={2} fill="none" />
          <path d="M20,76 Q26,72 32,76 M58,74 Q66,70 74,74" stroke="#c9a97f" strokeWidth={2} fill="none" opacity=".6" />
        </g>
      )

    case 'seat':
      return (
        <g {...line}>
          {/* a leather seat-bottom cushion with bolsters, matching the car */}
          <path d="M4,22 Q4,14 16,14 H84 Q96,14 96,22 V76 Q96,86 84,86 H16 Q4,86 4,76 Z" fill="#3b231d" />
          <path d="M5,20 Q5,14 17,14 H83 Q95,14 95,20 V49 Q50,56 5,49 Z" fill="#654238" />
          <path d="M5,47 Q50,54 95,47 V75 Q95,84 83,84 H17 Q5,84 5,75 Z" fill="#4c302a" />
          <path d="M12,20 Q32,16 50,17 Q70,16 88,20" fill="none" stroke="#8f6656" strokeWidth={2.2} opacity=".8" />
          <path d="M14,46 Q50,52 86,46" fill="none" stroke="#2c1a16" strokeWidth={2.4} opacity=".8" />
          <path d="M16,72 Q50,78 84,72" fill="none" stroke="#2c1a16" strokeWidth={2} opacity=".55" />
          <path d="M24,26 Q27,42 25,65 M76,26 Q73,42 75,65" fill="none" stroke="#8f6656" strokeWidth={1.4} strokeDasharray="2.5 3.5" opacity=".55" />
          <path d="M18,22 Q30,18 42,19" stroke="#a87c69" strokeWidth={1.8} fill="none" opacity=".5" />
        </g>
      )

    case 'beanbag':
      return (
        <g {...line}>
          {/* a squashy fabric beanbag, not a hard cushion */}
          <path d="M9,48 Q11,22 50,20 Q89,22 91,48 Q94,70 78,82 Q64,92 50,86 Q34,92 20,82 Q6,70 9,48 Z" fill="#3f3552" />
          <path d="M14,48 Q16,28 50,26 Q84,28 86,48 Q89,67 74,77 Q62,85 50,80 Q37,85 26,77 Q11,67 14,48 Z" fill="#55486f" />
          <path d="M17,45 Q22,32 40,28" fill="none" stroke="#7c6a9a" strokeWidth={2.6} opacity=".7" />
          <path d="M19,68 Q32,78 50,79 Q68,78 81,68" fill="none" stroke="#2d2540" strokeWidth={2.4} opacity=".75" />
          <path d="M50,27 Q48,52 50,80" fill="none" stroke="#2d2540" strokeWidth={1.6} opacity=".45" />
          <path d="M32,33 Q28,48 31,66 M68,33 Q72,48 69,66" fill="none" stroke="#7c6a9a" strokeWidth={1.2} opacity=".4" />
          <circle cx={50} cy={61} r={2.4} fill="#c9a05a" opacity=".7" />
        </g>
      )

    case 'benchcushion':
      return (
        <g {...line}>
          {/* a long buttoned bench pad, sized to a narrow bench seat */}
          <rect x={2} y={20} width={96} height={62} rx={14} fill="#344c50" />
          <rect x={4} y={17} width={92} height={58} rx={13} fill="#527377" />
          <path d="M8,34 Q50,28 92,34" fill="none" stroke="#7fa3a5" strokeWidth={2.2} opacity=".6" />
          <path d="M10,64 Q50,70 90,64" fill="none" stroke="#2c4245" strokeWidth={2.4} opacity=".7" />
          {[24, 50, 76].map((x, i) => (
            <g key={i}>
              <circle cx={x} cy={47} r={3.4} fill="#345053" />
              <circle cx={x - 0.7} cy={46.2} r={1.2} fill="#a4c0c0" opacity=".7" />
            </g>
          ))}
          <path d="M14,22 Q28,19 42,20" stroke="#8fb0b1" strokeWidth={1.8} fill="none" opacity=".6" />
        </g>
      )

    case 'slipper':
      return (
        <g {...line}>
          {/* a soft house slipper, at home on the bedroom floor */}
          <path d="M7,72 Q6,54 20,48 L38,44 Q52,40 60,28 Q66,22 74,28 Q80,34 82,44 Q88,50 93,58 Q97,68 90,76 Q82,84 66,84 L22,84 Q8,84 7,72 Z" fill="#b7a6c6" />
          <path d="M12,70 Q11,57 24,52 L40,48 Q54,44 62,33 Q66,29 71,34 Q76,39 77,47 Q84,53 88,60 Q91,67 85,73 Q78,79 65,79 L25,79 Q13,79 12,70 Z" fill="#d5c7e1" />
          <path d="M28,50 Q44,47 58,38 Q62,34 67,37 Q72,41 73,47 Q62,53 47,55 Q36,57 28,50 Z" fill="#8d7aa0" />
          <path d="M28,50 Q42,54 57,50" fill="none" stroke="#f0e7f6" strokeWidth={2.6} opacity=".8" />
          <path d="M18,74 Q50,80 86,73" fill="none" stroke="#e9e0f0" strokeWidth={4} opacity=".55" />
          <path d="M30,62 Q42,66 54,62" fill="none" stroke="#a494b6" strokeWidth={1.4} opacity=".5" />
        </g>
      )

    case 'umbrella':
      return (
        <g {...line}>
          {/* a ceramic stand with two folded umbrellas, not a recycling bin */}
          <path d="M31,60 Q28,52 24,46" fill="none" stroke="#3d4a50" strokeWidth={4.2} strokeLinecap="round" />
          <path d="M50,58 Q50,44 50,34" fill="none" stroke="#6b4a7a" strokeWidth={4.6} strokeLinecap="round" />
          <path d="M60,60 Q64,50 68,44" fill="none" stroke="#5a6d72" strokeWidth={4} strokeLinecap="round" />
          <path d="M22,46 Q28,40 36,44 Q40,50 34,54 Q26,56 22,46 Z" fill="#8a5f36" stroke="#4a2d18" strokeWidth={2} />
          <path d="M46,34 Q54,30 58,38 Q56,44 50,42 Q44,40 46,34 Z" fill="#5a3c68" />
          <path d="M66,44 Q72,38 78,42 Q80,48 74,50 Q68,50 66,44 Z" fill="#3f686d" />
          <path d="M18,68 Q22,58 28,60 L78,60 Q84,64 82,72 L78,90 Q50,96 22,90 Z" fill="#3f686d" />
          <path d="M23,66 Q28,62 34,63 L74,63 Q79,66 77,72 L74,85 Q50,90 27,85 Z" fill="#5b8a8e" />
          <path d="M26,70 Q50,75 75,70" fill="none" stroke="#2f5b5e" strokeWidth={2} opacity=".65" />
          <path d="M28,80 Q50,85 73,80" fill="none" stroke="#2f5b5e" strokeWidth={1.8} opacity=".5" />
          <ellipse cx={50} cy={62} rx={30} ry={8} fill="#7fb3b8" stroke="#2f5b5e" strokeWidth={2} />
          <ellipse cx={50} cy={62} rx={23} ry={5} fill="#2a3f43" />
          <path d="M31,74 Q40,78 52,74" stroke="#9cc2c4" strokeWidth={1.8} fill="none" opacity=".6" />
        </g>
      )
  }
}
