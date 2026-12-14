import { useCallback, useEffect, useRef, useState } from 'react'
import { isSoundMuted, setMuted, sfx, stopShabbatSounds } from '../lib/sound'
import { RewardArt } from './ShabbatArt'
import { ShabbatScene, type ShabbatSceneHandle } from './ShabbatScene'
import { advanceRunner, createRunnerState, startJump } from './engine'
import {
  RUNNER_X,
  SHABBAT_STAGE,
  type RewardKind,
  type RunnerEvent,
  type RunnerState,
} from './model'

const SHORT_SCREEN_CONTROL_SPACE = 92

function getStageLayout() {
  if (typeof window === 'undefined') return { scale: 1, controlSpace: 0 }
  // In short landscape viewports, reserve a real bottom band for the controls.
  // Portrait screens already have ample letterbox space below the stage.
  const controlSpace = window.innerHeight < 520 ? SHORT_SCREEN_CONTROL_SPACE : 0
  const scale = Math.min(
    window.innerWidth / SHABBAT_STAGE.w,
    (window.innerHeight - controlSpace) / SHABBAT_STAGE.h,
  ) * 0.99
  return { scale, controlSpace }
}

/**
 * Older iPads and low-core touch devices paint large SVGs slowly. Start them
 * in the quieter mode instead of waiting for a visibly slow first second.
 */
function getInitialLite() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true
  const coarse = window.matchMedia('(pointer: coarse)').matches
  return coarse && (navigator.hardwareConcurrency ?? 8) <= 4
}

function poseOf(state: RunnerState) {
  if (state.finished) return 'celebrating'
  if (state.jumpTime >= 0) return 'jumping'
  if (state.stumbleTime > 0) return 'stumbling'
  return 'running'
}

interface PointerStart {
  id: number
  x: number
  y: number
}

interface RewardPop {
  id: number
  kind: RewardKind
}

export default function ShabbatGame() {
  const [{ scale, controlSpace }, setStageLayout] = useState(getStageLayout)
  const [runId, setRunId] = useState(0)
  // React only redraws on pose changes, collections and the finish. The scene
  // itself is moved imperatively on every animation frame below.
  const [sceneState, setSceneState] = useState<RunnerState>(() => createRunnerState())
  const [ui, setUi] = useState<{ finished: boolean; collected: RewardKind[] }>({
    finished: false,
    collected: [],
  })
  const [lite, setLite] = useState(getInitialLite)
  const [isMuted, setIsMuted] = useState(isSoundMuted)
  const [rewardPop, setRewardPop] = useState<RewardPop | null>(null)
  const stateRef = useRef(sceneState)
  const sceneRef = useRef<ShabbatSceneHandle | null>(null)
  const liteRef = useRef(lite)
  const pointerStart = useRef<PointerStart | null>(null)
  const rewardTimer = useRef<number | null>(null)

  const commitScene = useCallback((next: RunnerState) => {
    stateRef.current = next
    sceneRef.current?.update(next)
    setSceneState(next)
  }, [])

  useEffect(() => {
    liteRef.current = lite
  }, [lite])

  useEffect(() => {
    const fit = () => setStageLayout(getStageLayout())
    fit()
    window.addEventListener('resize', fit)
    window.addEventListener('orientationchange', fit)
    return () => {
      window.removeEventListener('resize', fit)
      window.removeEventListener('orientationchange', fit)
    }
  }, [])

  const playEvents = useCallback((events: RunnerEvent[]) => {
    for (const event of events) {
      if (event.type === 'collect') {
        sfx.shabbatCollect()
        setRewardPop({ id: Date.now(), kind: event.kind })
        if (rewardTimer.current !== null) window.clearTimeout(rewardTimer.current)
        rewardTimer.current = window.setTimeout(() => setRewardPop(null), 850)
      } else if (event.type === 'stumble') {
        sfx.shabbatStumble()
      } else {
        sfx.shabbatArrive()
      }
    }
  }, [])

  useEffect(() => {
    let frame = 0
    let previous = performance.now()
    let lastVisual = 0
    let pose = poseOf(stateRef.current)
    let sampleSeconds = 0
    let sampleFrames = 0
    let sampled = false

    const tick = (now: number) => {
      // The engine caps long stalls at 100ms; preserve real timing at lower fps.
      const dt = Math.max(0, (now - previous) / 1000)
      previous = now
      if (stateRef.current.finished) return

      // Measure the first second of real playback. Older iPads that cannot hold
      // a smooth frame rate get the lighter decorative mode and a 30fps scene
      // step, which keeps input and course timing exact.
      if (!sampled && !liteRef.current && dt > 0.004 && dt < 0.25) {
        sampleFrames += 1
        sampleSeconds += dt
        if (sampleSeconds >= 1.2) {
          sampled = true
          if (sampleFrames / sampleSeconds < 50) {
            liteRef.current = true
            setLite(true)
          }
        }
      }

      const result = advanceRunner(stateRef.current, dt)
      const next = result.state
      const events = result.events
      stateRef.current = next

      const nextPose = poseOf(next)
      const poseChanged = nextPose !== pose
      pose = nextPose
      const important = poseChanged || events.length > 0 || next.finished

      // In lite mode the painting load is halved; the simulation itself still
      // advances on every display frame. The 2ms slack keeps 60Hz displays on
      // a steady every-other-frame step instead of dropping to 20fps.
      if (important || now - lastVisual >= (liteRef.current ? 1000 / 30 - 2 : 0)) {
        sceneRef.current?.update(next)
        lastVisual = now
      }

      if (important) {
        setSceneState(next)
        setUi((current) => {
          if (current.finished === next.finished && current.collected === next.collected) {
            return current
          }
          return { finished: next.finished, collected: next.collected }
        })
        playEvents(events)
      }

      if (!next.finished) frame = window.requestAnimationFrame(tick)
    }

    frame = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(frame)
  }, [playEvents, runId])

  useEffect(
    () => () => {
      if (rewardTimer.current !== null) window.clearTimeout(rewardTimer.current)
      stopShabbatSounds()
    },
    [],
  )

  const jump = useCallback(() => {
    const current = stateRef.current
    if (current.finished || current.jumpTime >= 0) return
    commitScene(startJump(current))
    sfx.shabbatJump()
  }, [commitScene])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      const key = event.key.toLowerCase()
      const onControl = (event.target as HTMLElement | null)?.closest('button, a')
      // Only keyboard-visible focus keeps native button activation. After a
      // mouse/touch click, Space belongs to the runner again immediately.
      if (onControl && (key === ' ' || key === 'enter') && onControl.matches(':focus-visible')) return
      if (['arrowup', ' ', 'w'].includes(key)) event.preventDefault()
      if (event.repeat) return
      if (key === 'arrowup' || key === 'w' || key === ' ') jump()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [jump])

  function restart() {
    stopShabbatSounds()
    if (rewardTimer.current !== null) window.clearTimeout(rewardTimer.current)
    setRewardPop(null)
    const next = createRunnerState(Date.now())
    stateRef.current = next
    setSceneState(next)
    setUi({ finished: false, collected: [] })
    setRunId((id) => id + 1)
  }

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || (event.target as HTMLElement).closest('button') || pointerStart.current) return
    pointerStart.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
    }
    // Keep the swipe even if a small finger drifts beyond the letterboxed stage.
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function onPointerUp(event: React.PointerEvent<HTMLDivElement>) {
    const start = pointerStart.current
    if (!event.isPrimary || !start || start.id !== event.pointerId) return
    pointerStart.current = null
    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    if (dy < -24 || (Math.abs(dx) < 14 && Math.abs(dy) < 14)) jump()
  }

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#17162b]">
      <div
        className={`shabbat-stage absolute left-1/2 overflow-hidden rounded-[28px] border border-white/10 shadow-[0_22px_52px_rgba(0,0,0,.5)] ${lite ? 'shabbat-stage--lite' : ''}`}
        style={{
          width: SHABBAT_STAGE.w,
          height: SHABBAT_STAGE.h,
          top: `calc(50% - ${controlSpace / 2}px)`,
          transform: `translate(-50%, -50%) scale(${scale})`,
        }}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={(event) => {
          if (pointerStart.current?.id === event.pointerId) pointerStart.current = null
        }}
      >
        <ShabbatScene key={runId} ref={sceneRef} state={sceneState} lite={lite} />

        <div className="absolute z-30" style={{ left: 12 / scale, top: 12 / scale }}>
          <button
            type="button"
            onClick={() => {
              window.location.hash = '#/'
            }}
            className="sukkah-control"
            style={{ width: 44 / scale, height: 44 / scale }}
            aria-label="Back to games"
          >
            <BackIcon />
          </button>
        </div>

        <div className="absolute z-30 flex" style={{ right: 12 / scale, top: 12 / scale, gap: 8 / scale }}>
          <button
            type="button"
            onClick={() => {
              const next = !isMuted
              setIsMuted(next)
              setMuted(next)
            }}
            className="sukkah-control"
            style={{ width: 44 / scale, height: 44 / scale }}
            aria-label={isMuted ? 'Unmute' : 'Mute'}
            aria-pressed={isMuted}
          >
            <SoundIcon muted={isMuted} />
          </button>
          <button
            type="button"
            onClick={restart}
            className={`sukkah-control ${ui.finished ? 'win-pulse' : ''}`}
            style={{ width: 44 / scale, height: 44 / scale }}
            aria-label="Run to shul again"
          >
            <ResetIcon />
          </button>
        </div>

        {rewardPop && !ui.finished && (
          <div
            key={rewardPop.id}
            className="sh-reward-pop pointer-events-none absolute z-20"
            style={{ left: RUNNER_X + 70, top: 315 }}
            aria-hidden="true"
          >
            <svg viewBox="-60 -60 120 120" className="h-full w-full">
              <RewardArt kind={rewardPop.kind} />
            </svg>
          </div>
        )}

        <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {ui.finished
            ? `The boy has reached shul. Collected: ${ui.collected.length ? ui.collected.join(', ') : 'no rewards this time'}.`
            : `Running to shul. Collected: ${ui.collected.length ? ui.collected.join(', ') : 'none yet'}. Press Space, W, or Up Arrow to jump. On touch screens, tap or swipe up.`}
        </div>
      </div>

      {!ui.finished && (
        <div
          className="fixed left-1/2 z-40 flex -translate-x-1/2"
          style={{ bottom: 'max(16px, env(safe-area-inset-bottom))', gap: 14 }}
        >
          <TouchButton label="Jump" onClick={jump} primary>
            <ArrowIcon direction="up" />
          </TouchButton>
        </div>
      )}
    </div>
  )
}

function TouchButton({
  label,
  onClick,
  primary = false,
  children,
}: {
  label: string
  onClick: () => void
  primary?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`sh-touch-control ${primary ? 'sh-touch-control--primary' : ''}`}
      style={{ width: 64, height: 64 }}
      aria-label={label}
    >
      {children}
    </button>
  )
}

const iconProps = {
  width: 24,
  height: 24,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.4,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
}

function BackIcon() {
  return (
    <svg {...iconProps}>
      <path d="M19 12H5 M11 6l-6 6 6 6" />
    </svg>
  )
}

function ResetIcon() {
  return (
    <svg {...iconProps}>
      <path d="M4.7 9A8 8 0 1 1 4 14 M4 4v5h5" />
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

function ArrowIcon({ direction }: { direction: 'left' | 'right' | 'up' }) {
  const rotation = direction === 'left' ? -90 : direction === 'right' ? 90 : 0
  return (
    <svg {...iconProps} style={{ transform: `rotate(${rotation}deg)` }}>
      <path d="m6 14 6-6 6 6M12 8v11" />
    </svg>
  )
}
