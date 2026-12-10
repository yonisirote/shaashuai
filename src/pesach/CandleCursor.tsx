/**
 * The child's hand in the dark: a lit candle and a feather. The small brass
 * ring is the exact pointer hotspot, with clear air around it; the candle and
 * feather sit below on opposite sides, angled inward like a shallow V. The
 * light overlay in CSS is still centred on the ring. Everything is drawn in
 * the same warm illustrated register as the rooms.
 */

import type { Ref } from 'react'

export function CandleCursor({ sweeping, cursorRef }: { sweeping: boolean; cursorRef?: Ref<HTMLDivElement> }) {
  return (
    <div ref={cursorRef} className={`ps-cursor ${sweeping ? 'ps-cursor--sweep' : ''}`} aria-hidden>
      <svg
        viewBox="-80 -20 160 210"
        width={160}
        height={210}
        style={{ display: 'block', overflow: 'visible' }}
      >
        <defs>
          <linearGradient id="ps-wax" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#b99a6c" />
            <stop offset="22%" stopColor="#e7d3aa" />
            <stop offset="52%" stopColor="#fff4d8" />
            <stop offset="80%" stopColor="#ecd7ae" />
            <stop offset="100%" stopColor="#bfa170" />
          </linearGradient>
          <linearGradient id="ps-feather" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="#c9b48c" />
            <stop offset="40%" stopColor="#f2e6c8" />
            <stop offset="78%" stopColor="#fff9e8" />
            <stop offset="100%" stopColor="#e6d1a5" />
          </linearGradient>
          <linearGradient id="ps-brass" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#d8b56f" />
            <stop offset="55%" stopColor="#a97d3d" />
            <stop offset="100%" stopColor="#6f4c22" />
          </linearGradient>
        </defs>

        {/* feather: the left arm of the V, tip near the ring and base below-left */}
        <g transform="translate(-9 19) rotate(-4 -5 16)">
          <g className="ps-feather">
            <path
              d="M-49,130
                 C-50,106 -44,82 -32,60
                 C-22,42 -12,28 -5,16
                 C-6,44 -14,72 -25,98
                 C-32,114 -41,126 -49,130 Z"
              fill="url(#ps-feather)"
              stroke="#8a7558"
              strokeWidth={1.6}
              strokeLinejoin="round"
            />
            <path d="M-49,130 Q-28,74 -5,16" fill="none" stroke="#8a7558" strokeWidth={2.2} strokeLinecap="round" />
            {Array.from({ length: 9 }).map((_, i) => {
              const t = (i + 0.6) / 9
              const x = -48 + 43 * t
              const y = 128 - 112 * t
              const spread = 8 + Math.sin(Math.PI * t) * 14
              return (
                <g key={i} stroke="#b39b70" strokeWidth={1.15} opacity=".75" strokeLinecap="round">
                  <path d={`M${x},${y} q${-spread * 0.55},${-4} ${-spread},${-12}`} fill="none" />
                  <path d={`M${x},${y} q${spread * 0.5},${-5} ${spread * 0.72},${-14}`} fill="none" />
                </g>
              )
            })}
            <path d="M-48,132 Q-53,140 -46,145" fill="none" stroke="#8a7558" strokeWidth={2.2} strokeLinecap="round" />
            <path d="M-20,74 q-10,3 -15,0 M-32,96 q-8,3 -13,0" fill="none" stroke="#8a7558" strokeWidth={1.2} opacity=".55" />
          </g>
        </g>

        {/* candle: the right arm of the V, leaning its flame back toward the ring */}
        <g transform="translate(24 70) rotate(-16 0 0)">
          <ellipse cx={1} cy={112} rx={27} ry={6} fill="#120c07" opacity=".5" />
          <path d="M-15,98 L15,98 L18,106 L-18,106 Z" fill="url(#ps-brass)" stroke="#5f4020" strokeWidth={1.6} />
          <ellipse cx={0} cy={98} rx={16} ry={5} fill="#e0bf7a" stroke="#5f4020" strokeWidth={1.4} />
          <rect x={-12} y={12} width={24} height={86} rx={4} fill="url(#ps-wax)" stroke="#a98c60" strokeWidth={1.5} />
          <ellipse cx={0} cy={13} rx={11.4} ry={4} fill="#fff5dc" stroke="#c2a577" strokeWidth={1.2} />
          <path d="M-11,26 Q-15,36 -10.5,43 Q-7,35 -8,28 Z" fill="#fff7e2" stroke="#d9c49a" strokeWidth={1} />
          <path d="M10,54 Q11,68 6.5,72 Q3,64 6,56 Z" fill="#fff7e2" stroke="#d9c49a" strokeWidth={1} />
          <path d="M-8,16 Q-2,12 8,16" fill="none" stroke="#fffdf5" strokeWidth={1.8} opacity=".85" />
          <path d="M0,12 Q-1,8 0,4" stroke="#3a2a1d" strokeWidth={2.2} strokeLinecap="round" />
          <ellipse cx={0} cy={2} rx={4} ry={2} fill="#6b8fd0" opacity=".7" />
          <g className="ps-candle-flame">
            <path d="M0,6 C-11,-5 -10,-22 0,-36 C10,-22 11,-5 0,6 Z" fill="#ff8f24" />
            <path d="M0,3 C-7,-7 -7,-19 0,-29 C7,-19 7,-7 0,3 Z" fill="#ffc247" />
            <path d="M0,0 C-4,-8 -4,-17 0,-23 C4,-17 4,-8 0,0 Z" fill="#fff0b4" />
            <path d="M0,-4 C-2,-9 -2,-14 0,-17 C2,-14 2,-9 0,-4 Z" fill="#fffdf2" />
          </g>
        </g>

        {/* the exact click point: a small brass ring with a bright centre dot */}
        <g className="ps-aim">
          <circle cx={0} cy={0} r={12} fill="none" stroke="#160e07" strokeOpacity=".55" strokeWidth={3.6} />
          <circle cx={0} cy={0} r={10.4} fill="none" stroke="var(--ps-aim, #ffd98c)" strokeWidth={1.6} />
          <circle cx={0} cy={0} r={2.7} fill="#fff6d8" stroke="#9a6526" strokeWidth={0.9} />
          <path d="M-2.8,-2.8 Q0,-5.6 2.8,-2.8" fill="none" stroke="#ffffff" strokeWidth={0.9} opacity=".7" />
        </g>
      </svg>
    </div>
  )
}
