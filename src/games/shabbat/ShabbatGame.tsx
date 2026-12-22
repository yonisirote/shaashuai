import { useCallback, useEffect, useRef, useState } from 'react'
import { GameHud } from '../../components/GameHud'
import {
  CameraShake,
  ParticlePool,
  attachCanvasPointer,
  isSoundMuted,
  setMuted,
  setupCanvas,
  sfx,
  startAmbience,
  stopAmbience,
  stopShabbatSounds,
  unlockAudio,
  useImageMap,
  useViewport,
  type WorldBounds,
} from '../../engine'
import {
  ART_SOURCES,
  GROUND_Y,
  ShabbatRenderer,
  WORLD_W,
  featureScreenX,
  rewardCenter,
  type SceneFrame,
} from './art'
import { createCourse, createInitialRunner, jumpRunner, stepRunner } from './engine'
import {
  REWARD_IDS,
  type CourseFeature,
  type RewardId,
  type RunnerState,
  type StepEvent,
} from './model'

const SWIPE_UP_PX = 26
const INITIAL_STATUS = 'Run to shul. Tap, click, or press Space to jump.'
const EMPTY_COLLECT_COUNTS: Record<RewardId, number> = {
  challah: 0,
  candles: 0,
  kiddush: 0,
  siddur: 0,
}

function nextSeed(prev: number): number {
  return (prev * 1664525 + 1013904223) >>> 0 || 1
}

export function ShabbatGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { viewportRef, getCachedRect } = useViewport(canvasRef)
  const { images } = useImageMap(ART_SOURCES)
  const imagesRef = useRef(images)
  imagesRef.current = images

  const [muted, setMutedState] = useState(() => isSoundMuted())
  const [finished, setFinished] = useState(false)
  const [collectCounts, setCollectCounts] = useState<Record<RewardId, number>>(EMPTY_COLLECT_COUNTS)
  const [statusMessage, setStatusMessage] = useState(INITIAL_STATUS)

  const seedRef = useRef(1)
  const courseRef = useRef<CourseFeature[]>(createCourse(1))
  const runnerRef = useRef<RunnerState>(createInitialRunner(1))
  const rendererRef = useRef<ShabbatRenderer | null>(null)
  const particlesRef = useRef<ParticlePool | null>(null)
  const shakeRef = useRef<CameraShake | null>(null)

  if (!rendererRef.current) rendererRef.current = new ShabbatRenderer()
  if (!particlesRef.current) particlesRef.current = new ParticlePool(260)
  if (!shakeRef.current) shakeRef.current = new CameraShake()

  const spawnDust = useCallback((x: number, y: number, count: number, spread = 95) => {
    const pool = particlesRef.current
    if (!pool) return
    const colors = ['#e8d4ac', '#d4b686', '#f5e6c6']
    pool.burst(count, (i) => ({
      kind: 'dust',
      x: x + (Math.random() - 0.5) * 14,
      y: y + (Math.random() - 0.5) * 6,
      vx: -40 - Math.random() * spread,
      vy: -18 - Math.random() * 48,
      ay: 150,
      size: 3.5 + Math.random() * 4,
      life: 0.34 + Math.random() * 0.24,
      color: colors[i % colors.length],
      alpha: 0.65,
    }))
  }, [])

  const spawnCollectBurst = useCallback((x: number, y: number) => {
    const pool = particlesRef.current
    if (!pool) return
    pool.spawn({
      kind: 'ring',
      x,
      y,
      size: 28,
      life: 0.45,
      color: '#ffe58f',
      alpha: 0.85,
    })
    pool.burst(14, (i) => {
      const a = (i / 14) * Math.PI * 2 + Math.random() * 0.3
      const sp = 75 + Math.random() * 120
      return {
        kind: i % 3 === 0 ? 'star' : 'sparkle',
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 30,
        ay: 140,
        size: 6 + (i % 3) * 2.5,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 5,
        life: 0.55 + Math.random() * 0.35,
        color: i % 2 === 0 ? '#fff5c4' : '#ffd257',
      }
    })
  }, [])

  const spawnStumbleBurst = useCallback((x: number, y: number) => {
    const pool = particlesRef.current
    if (!pool) return
    const colors = ['#d9bb8c', '#b48d5e', '#ffe07d']
    pool.burst(9, (i) => {
      const a = (i / 9) * Math.PI * 2
      const sp = 55 + Math.random() * 90
      return {
        kind: i % 3 === 0 ? 'sparkle' : 'crumb',
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 45,
        ay: 220,
        size: 4 + Math.random() * 3,
        life: 0.42 + Math.random() * 0.25,
        color: colors[i % colors.length],
      }
    })
  }, [])

  const spawnFinishBurst = useCallback((x: number, y: number) => {
    const pool = particlesRef.current
    if (!pool) return
    pool.burst(28, (i) => {
      const a = (i / 28) * Math.PI * 2 + Math.random() * 0.25
      const sp = 60 + Math.random() * 160
      return {
        kind: i % 2 === 0 ? 'sparkle' : 'star',
        x: x + (Math.random() - 0.5) * 90,
        y: y + (Math.random() - 0.5) * 70,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 70,
        ay: 110,
        size: 6 + (i % 4) * 2,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 4,
        life: 1.0 + Math.random() * 0.7,
        color: i % 2 === 0 ? '#fff4be' : '#ffd154',
      }
    })
  }, [])

  const handleStepEvent = useCallback(
    (ev: StepEvent) => {
      const renderer = rendererRef.current
      const runner = runnerRef.current
      const shake = shakeRef.current
      const reducedMotion = viewportRef.current.reducedMotion
      if (!renderer || !shake) return

      switch (ev.type) {
        case 'jump': {
          renderer.notify(ev)
          sfx.shabbatJump()
          const feet = renderer.feetPosition(runner)
          spawnDust(feet.x - 8, feet.y + 2, 7, 110)
          break
        }
        case 'land': {
          renderer.notify(ev)
          const feet = renderer.feetPosition(runner)
          spawnDust(feet.x, feet.y + 2, 8, 120)
          if (!reducedMotion) shake.bump(0, 1.4)
          break
        }
        case 'step': {
          sfx.shabbatStep()
          if (!reducedMotion) {
            const feet = renderer.feetPosition(runner)
            spawnDust(feet.x - 10, feet.y + 2, 2, 55)
          }
          break
        }
        case 'collect': {
          sfx.shabbatCollect()
          const feat = courseRef.current[ev.featureIndex]
          if (feat) {
            const cx = featureScreenX(feat, runner.x)
            const { y } = rewardCenter(feat)
            spawnCollectBurst(cx, y)
          }
          setCollectCounts((prev) => ({ ...prev, [ev.reward]: prev[ev.reward] + 1 }))
          setStatusMessage(
            `Collected ${ev.reward}. ${runner.uniqueRewards.length} of ${REWARD_IDS.length} Shabbat items.`,
          )
          break
        }
        case 'stumble': {
          sfx.shabbatStumble()
          if (!reducedMotion) shake.bump(-2.8, 4.8)
          const feet = renderer.feetPosition(runner)
          spawnStumbleBurst(feet.x + 10, feet.y - 28)
          setStatusMessage('Stumbled! Keep running to shul.')
          break
        }
        case 'finish': {
          sfx.shabbatArrive()
          if (!reducedMotion) shake.bump(0, 1.8)
          const feet = renderer.feetPosition(runner)
          spawnFinishBurst(Math.min(WORLD_W - 140, feet.x + 180), GROUND_Y - 140)
          setFinished(true)
          setStatusMessage(
            `Shabbat Shalom! Arrived at shul with ${runner.uniqueRewards.length} of ${REWARD_IDS.length} items.`,
          )
          break
        }
      }
    },
    [spawnCollectBurst, spawnDust, spawnFinishBurst, spawnStumbleBurst, viewportRef],
  )

  const triggerJump = useCallback(() => {
    unlockAudio()
    const runner = runnerRef.current
    if (runner.finished) return
    startAmbience('shabbat')
    if (jumpRunner(runner)) {
      handleStepEvent({ type: 'jump' })
    }
  }, [handleStepEvent])

  const toggleMute = useCallback(() => {
    const next = !isSoundMuted()
    setMuted(next)
    setMutedState(next)
  }, [])

  const restart = useCallback(() => {
    stopShabbatSounds()
    const seed = nextSeed(seedRef.current)
    seedRef.current = seed
    courseRef.current = createCourse(seed)
    runnerRef.current = createInitialRunner(seed)
    rendererRef.current?.reset()
    particlesRef.current?.clear()
    shakeRef.current?.reset()
    setFinished(false)
    setCollectCounts(EMPTY_COLLECT_COUNTS)
    setStatusMessage(INITIAL_STATUS)
    startAmbience('shabbat')
  }, [])

  useEffect(() => {
    startAmbience('shabbat')
    const canvas = canvasRef.current
    if (!canvas) {
      return () => {
        stopShabbatSounds()
        stopAmbience()
      }
    }
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) {
      return () => {
        stopShabbatSounds()
        stopAmbience()
      }
    }

    let swipeStartY = 0
    let swipeTriggered = false
    const detachPointer = attachCanvasPointer(canvas, () => viewportRef.current, getCachedRect, {
      onDown: (_pt, e) => {
        swipeStartY = e.clientY
        swipeTriggered = false
        triggerJump()
      },
      onMove: (_pt, _moved, e) => {
        if (!swipeTriggered && swipeStartY - e.clientY >= SWIPE_UP_PX) {
          swipeTriggered = true
          triggerJump()
        }
      },
    })

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return
      const isJumpKey = e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW'
      if (!isJumpKey) return
      if (
        e.code === 'Space' &&
        e.target instanceof HTMLButtonElement &&
        !e.target.classList.contains('hud-jump-btn')
      ) {
        return
      }
      e.preventDefault()
      triggerJump()
    }
    window.addEventListener('keydown', onKeyDown)

    const paddedBounds: WorldBounds = { minX: 0, maxX: 0, minY: 0, maxY: 0, width: 0, height: 0 }
    const sceneFrame: SceneFrame = {
      images: imagesRef.current,
      course: courseRef.current,
      runner: runnerRef.current,
      time: 0,
    }

    let raf = 0
    let last = performance.now()
    let time = 0

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      time += dt

      const vp = viewportRef.current
      const runner = runnerRef.current
      const course = courseRef.current
      const renderer = rendererRef.current
      const particles = particlesRef.current
      const shake = shakeRef.current
      if (!renderer || !particles || !shake) return

      const { events } = stepRunner(runner, course, dt)
      for (let i = 0; i < events.length; i++) {
        handleStepEvent(events[i])
      }

      if (runner.finished && runner.finishTime > 1.0 && !vp.reducedMotion && Math.random() < dt * 7) {
        particles.spawn({
          kind: 'firefly',
          x: WORLD_W * 0.45 + Math.random() * 440,
          y: GROUND_Y - 40 - Math.random() * 240,
          vx: (Math.random() - 0.5) * 26,
          vy: -14 - Math.random() * 22,
          size: 2.5 + Math.random() * 2,
          life: 1.8 + Math.random() * 1.4,
        })
      }

      renderer.update(dt, runner)
      particles.update(dt)
      const shakeOffset = shake.step(dt)

      setupCanvas(canvas, ctx, vp)
      const bounds = vp.worldBounds
      paddedBounds.minX = bounds.minX - 16
      paddedBounds.maxX = bounds.maxX + 16
      paddedBounds.minY = bounds.minY - 16
      paddedBounds.maxY = bounds.maxY + 16
      paddedBounds.width = bounds.width + 32
      paddedBounds.height = bounds.height + 32

      ctx.save()
      if (!vp.reducedMotion) {
        ctx.translate(shakeOffset.x, shakeOffset.y)
      }
      sceneFrame.images = imagesRef.current
      sceneFrame.course = course
      sceneFrame.runner = runner
      sceneFrame.time = time
      renderer.draw(ctx, paddedBounds, sceneFrame)
      particles.draw(ctx, time)
      ctx.restore()
    }

    const start = () => {
      if (raf) return
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
    const stop = () => {
      if (raf) {
        cancelAnimationFrame(raf)
        raf = 0
      }
    }
    const onVisibilityChange = () => {
      if (document.hidden) stop()
      else start()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    if (!document.hidden) start()

    return () => {
      stop()
      document.removeEventListener('visibilitychange', onVisibilityChange)
      detachPointer()
      window.removeEventListener('keydown', onKeyDown)
      stopShabbatSounds()
      stopAmbience()
    }
  }, [getCachedRect, handleStepEvent, triggerJump, viewportRef])

  const hudTone = 'light' as const
  const uniqueCount = REWARD_IDS.reduce((n, id) => n + (collectCounts[id] > 0 ? 1 : 0), 0)

  const rewardSlots = (
    <div
      role="img"
      aria-label={`${uniqueCount} of ${REWARD_IDS.length} Shabbat items collected`}
      className="flex items-center gap-1.5 rounded-full px-2.5 py-1.5 transition-colors duration-300"
      style={{
        background: 'rgba(255, 250, 238, 0.94)',
        border: '1.5px solid rgba(255, 255, 255, 0.92)',
        boxShadow: '0 6px 18px rgba(32, 24, 16, 0.2)',
      }}
    >
      {REWARD_IDS.map((id) => {
        const count = collectCounts[id]
        const collected = count > 0
        return (
          <span
            key={`${id}-${count}`}
            aria-hidden="true"
            className={`grid h-8 w-8 place-items-center rounded-full transition-all duration-300 ${
              collected ? 'hud-badge-bump' : ''
            }`}
            style={{
              background: collected
                ? 'radial-gradient(circle, rgba(255, 234, 146, 0.52) 0%, rgba(255, 194, 62, 0.16) 72%, transparent 100%)'
                : 'transparent',
              boxShadow: collected ? '0 0 10px rgba(255, 210, 88, 0.45)' : 'none',
            }}
          >
            <img
              src={ART_SOURCES[id]}
              alt=""
              draggable={false}
              className="h-6 w-6 object-contain transition-all duration-300"
              style={{
                opacity: collected ? 1 : 0.32,
                transform: collected ? 'scale(1.06)' : 'scale(0.86)',
              }}
            />
          </span>
        )
      })}
    </div>
  )

  return (
    <div className="fixed inset-0 overflow-hidden" style={{ background: '#1c1828' }}>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="Run to Shul"
        className="game-canvas-surface"
      />
      <GameHud
        tone={hudTone}
        muted={muted}
        onToggleMute={toggleMute}
        onRestart={restart}
        won={finished}
        leftSlot={rewardSlots}
        statusMessage={statusMessage}
      />
      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault()
          e.stopPropagation()
          triggerJump()
        }}
        onClick={(e) => {
          if (e.detail === 0) triggerJump()
        }}
        disabled={finished}
        tabIndex={finished ? -1 : 0}
        aria-hidden={finished}
        aria-label="Jump"
        className={`hud-jump-btn fixed z-40 transition-all duration-300 ease-out focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-200 focus-visible:ring-offset-2 focus-visible:ring-offset-amber-950 ${
          finished ? 'pointer-events-none scale-75 opacity-0' : 'scale-100 opacity-100'
        }`}
        style={{
          bottom: 'max(18px, env(safe-area-inset-bottom))',
          right: 'max(18px, env(safe-area-inset-right))',
        }}
      >
        <JumpArrowIcon />
      </button>
    </div>
  )
}

function JumpArrowIcon() {
  return (
    <svg
      width={28}
      height={28}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 19V5" />
      <path d="m6 11 6-6 6 6" />
    </svg>
  )
}

export default ShabbatGame
