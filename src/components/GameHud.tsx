import type { ReactNode } from 'react'
import {
  sfx,
  stopAmbience,
  stopChametz,
  stopHavdalahSounds,
  stopHanukkahMusic,
  stopRegalimSounds,
  stopShabbatSounds,
  unlockAudio,
} from '../engine/audio'
import { stopBrachotAudio } from '../games/brachot/audio'
import { navigate } from '../navigation'

export interface GameHudProps {
  tone?: 'light' | 'dark'
  muted: boolean
  onToggleMute: () => void
  onRestart: () => void
  won?: boolean
  restartLabel?: string
  leftSlot?: ReactNode
  statusMessage?: string
}

export function GameHud({
  tone = 'light',
  muted,
  onToggleMute,
  onRestart,
  won = false,
  restartLabel = 'Start again',
  leftSlot,
  statusMessage,
}: GameHudProps) {
  const btnToneClass = tone === 'dark' ? 'hud-btn--dark' : 'hud-btn--light'

  function handleBack() {
    unlockAudio()
    sfx.uiTap()
    stopAmbience()
    stopChametz()
    stopShabbatSounds()
    stopHavdalahSounds()
    stopRegalimSounds()
    stopHanukkahMusic()
    stopBrachotAudio()
    navigate('/')
  }

  return (
    <>
      <div
        className="pointer-events-none fixed inset-x-0 top-0 z-40 flex items-start justify-between p-3 sm:p-4"
        style={{
          paddingTop: 'max(12px, env(safe-area-inset-top))',
          paddingLeft: 'max(12px, env(safe-area-inset-left))',
          paddingRight: 'max(12px, env(safe-area-inset-right))',
        }}
      >
        <div className="pointer-events-auto flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleBack}
            className={`hud-btn ${btnToneClass}`}
            aria-label="Back to games"
          >
            <BackIcon />
          </button>
          {leftSlot}
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              unlockAudio()
              onToggleMute()
            }}
            className={`hud-btn ${btnToneClass}`}
            aria-label={muted ? 'Unmute' : 'Mute'}
            aria-pressed={muted}
          >
            <SoundIcon muted={muted} />
          </button>
          <button
            type="button"
            onClick={() => {
              unlockAudio()
              sfx.uiTap()
              onRestart()
            }}
            className={`hud-btn ${btnToneClass} ${won ? 'win-pulse' : ''}`}
            aria-label={restartLabel}
          >
            <RestartIcon />
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {statusMessage}
        </div>
      )}
    </>
  )
}

const iconProps = {
  width: 22,
  height: 22,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
}

function BackIcon() {
  return (
    <svg {...iconProps}>
      <path d="M19 12H5" />
      <path d="m11 6-6 6 6 6" />
    </svg>
  )
}

function SoundIcon({ muted }: { muted: boolean }) {
  return (
    <svg {...iconProps}>
      <path d="M11 5 6.5 9H3v6h3.5l4.5 4Z" />
      {muted ? (
        <path d="m16 9 5 6 M21 9l-5 6" />
      ) : (
        <>
          <path d="M15 9a4 4 0 0 1 0 6" />
          <path d="M18 6a8 8 0 0 1 0 12" />
        </>
      )}
    </svg>
  )
}

function RestartIcon() {
  return (
    <svg {...iconProps}>
      <path d="M20 12a8 8 0 1 1-2.34-5.66" />
      <path d="M20 4.5V10h-5.5" />
    </svg>
  )
}
