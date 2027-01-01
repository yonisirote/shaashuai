import { useCallback, useEffect, useRef, useState } from 'react'
import {
  CameraShake,
  ParticlePool,
  Spring1D,
  attachCanvasPointer,
  clamp,
  drawFeedbackBurst,
  isSoundMuted,
  setMuted,
  setupCanvas,
  sfx,
  stopRegalimSounds,
  useImageMap,
  useViewport,
  type FeedbackKind,
  type WorldBounds,
} from '../../engine'
import { GameHud } from '../../components/GameHud'
import {
  REGALIM_ART_SOURCES,
  computeBoardLayout,
  drawBoardFrame,
  drawConnectedFlowCue,
  drawJerusalemAnchor,
  drawPilgrimGroup,
  drawPuzzleTile,
  drawRegelBackdrop,
  drawVillageAnchor,
  sampleProcessionPose,
  tileCenter,
  tileEdgePoint,
  type BoardLayout,
  type RegalimImages,
} from './art'
import {
  DIR_E,
  DIR_W,
  REGALIM_LEVELS,
  createScrambledGrid,
  evaluateGrid,
  generateRandomLevelVariant,
  isRotatable,
  tileKey,
  type ConnectivityResult,
  type GridTile,
  type LevelVariant,
  type RegelId,
} from './model'

interface TileAnim {
  rot: Spring1D
  scale: Spring1D
  wobble: Spring1D
}

interface Burst {
  x: number
  y: number
  kind: FeedbackKind
  t0: number
}

interface LevelSession {
  levelIdx: 0 | 1 | 2
  regel: RegelId
  variant: LevelVariant
  layout: BoardLayout
  grid: GridTile[]
  anims: TileAnim[]
  evalResult: ConnectivityResult
  phase: 'playing' | 'celebrating' | 'finale'
  celebrateStart: number
  processionDuration: number
  musicPlayed: boolean
  nextStepSoundAt: number
  nextAmbientAt: number
  nextFireflyAt: number
  gateOpen: Spring1D
  twilight: Spring1D
  fadeOverlay: Spring1D
  hoveredIdx: number | null
  focusedIdx: number | null
  pendingNextLevel: (0 | 1 | 2) | null
  pendingSwitchAt: number | null
}

const BURST_LIFE = 1.15
const WALK_LEAD_DELAY = 0.25

function makeSession(levelIdx: 0 | 1 | 2): LevelSession {
  const spec = REGALIM_LEVELS[levelIdx]
  const variant = generateRandomLevelVariant(levelIdx, Math.random)
  const layout = computeBoardLayout(variant.cols, variant.rows)
  const grid = createScrambledGrid(variant, levelIdx, Math.random)
  const anims: TileAnim[] = grid.map((tile) => ({
    rot: new Spring1D(tile.turns * (Math.PI * 0.5), 320, 23),
    scale: new Spring1D(1, 340, 22),
    wobble: new Spring1D(0, 380, 14),
  }))
  const evalResult = evaluateGrid(variant, grid)

  const fadeOverlay = new Spring1D(1, 90, 16)
  fadeOverlay.target = 0

  return {
    levelIdx,
    regel: spec.id,
    variant,
    layout,
    grid,
    anims,
    evalResult,
    phase: 'playing',
    celebrateStart: 0,
    processionDuration: 4.0,
    musicPlayed: false,
    nextStepSoundAt: 0,
    nextAmbientAt: 0,
    nextFireflyAt: 0,
    gateOpen: new Spring1D(0, 120, 18),
    twilight: new Spring1D(0, 40, 12),
    fadeOverlay,
    hoveredIdx: null,
    focusedIdx: null,
    pendingNextLevel: null,
    pendingSwitchAt: null,
  }
}

function hitTestTile(layout: BoardLayout, wx: number, wy: number): number | null {
  if (
    wx < layout.x ||
    wx >= layout.x + layout.width ||
    wy < layout.y ||
    wy >= layout.y + layout.height
  ) {
    return null
  }
  const col = Math.floor((wx - layout.x) / layout.tileSize)
  const row = Math.floor((wy - layout.y) / layout.tileSize)
  if (row < 0 || row >= layout.rows || col < 0 || col >= layout.cols) return null
  return row * layout.cols + col
}

/* -------------------------------------------------------- HUD Chag Title */

const REGEL_HEBREW_NAME: Record<0 | 1 | 2, string> = {
  0: 'פסח',
  1: 'שבועות',
  2: 'סוכות',
}

function RegelTitleBadge({
  level,
  flashKey,
  dark,
}: {
  level: 0 | 1 | 2
  flashKey: number
  dark: boolean
}) {
  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-30 flex justify-center p-3 sm:p-4"
      style={{ paddingTop: 'max(12px, env(safe-area-inset-top))' }}
    >
      <div
        key={`${level}-${flashKey}`}
        lang="he"
        dir="rtl"
        className="regel-title-flash flex h-[46px] items-center justify-center rounded-full px-6 font-[Heebo] text-[1.4rem] leading-none font-black tracking-tight sm:text-[1.55rem]"
        style={
          dark
            ? {
                color: '#fff6e0',
                background: 'rgba(24, 20, 36, 0.84)',
                border: '1.5px solid rgba(255, 228, 178, 0.44)',
                boxShadow:
                  '0 6px 18px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 245, 220, 0.2)',
                textShadow: '0 2px 8px rgba(255, 214, 110, 0.45)',
              }
            : {
                color: '#4a2e16',
                background: 'rgba(255, 250, 238, 0.94)',
                border: '1.5px solid rgba(255, 255, 255, 0.94)',
                boxShadow:
                  '0 6px 18px rgba(32, 24, 16, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.95)',
              }
        }
      >
        {REGEL_HEBREW_NAME[level]}
      </div>
    </div>
  )
}

/* ----------------------------------------------------------- Main Component */

export function RegalimGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const { viewportRef, getCachedRect } = useViewport(canvasRef)
  const { images, ready } = useImageMap(REGALIM_ART_SOURCES)

  const imagesRef = useRef<RegalimImages>(images)
  imagesRef.current = images

  const [muted, setMutedState] = useState(() => isSoundMuted())
  const [levelUI, setLevelUI] = useState<0 | 1 | 2>(0)
  const [flashKey, setFlashKey] = useState(0)
  const [wonUI, setWonUI] = useState(false)
  const [darkUI, setDarkUI] = useState(false)
  const [statusMessage, setStatusMessage] = useState(
    'Road to Jerusalem — Pesach: Tap the stone road tiles to connect the village to Jerusalem.',
  )
  const [cursorPointer, setCursorPointer] = useState(false)

  const sessionRef = useRef<LevelSession | null>(null)
  if (!sessionRef.current) sessionRef.current = makeSession(0)
  const particlesRef = useRef<ParticlePool>(new ParticlePool(260))
  const shakeRef = useRef<CameraShake>(new CameraShake())
  const burstsRef = useRef<Burst[]>([])
  const timeRef = useRef(0)

  const loadLevel = useCallback((idx: 0 | 1 | 2) => {
    stopRegalimSounds()
    sessionRef.current = makeSession(idx)
    particlesRef.current.clear()
    burstsRef.current = []
    shakeRef.current.reset()
    setLevelUI(idx)
    setFlashKey((k) => k + 1)
    setDarkUI(false)
    setWonUI(false)
    setStatusMessage(
      `${REGALIM_LEVELS[idx].ariaName}: Tap stone tiles to connect the road to Jerusalem.`,
    )
  }, [])

  const restart = useCallback(() => {
    loadLevel(0)
  }, [loadLevel])

  const toggleMute = useCallback(() => {
    const next = !isSoundMuted()
    setMuted(next)
    setMutedState(next)
  }, [])

  const activateTile = useCallback((idx: number) => {
    const s = sessionRef.current
    if (!s) return
    const tile = s.grid[idx]
    const anim = s.anims[idx]
    if (!tile || !anim) return

    const center = tileCenter(s.layout, tile.row, tile.col)

    // During celebration/finale, tapping anywhere bursts cheerful petals/sparkles!
    if (s.phase !== 'playing') {
      sfx.uiTap()
      particlesRef.current.burst(12, (i) => {
        const a = (i / 12) * Math.PI * 2 + Math.random() * 0.4
        const spd = 45 + Math.random() * 85
        return {
          kind: i % 2 === 0 ? 'sparkle' : 'petal',
          x: center.x,
          y: center.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 35,
          ay: 90,
          size: 4.5 + Math.random() * 4,
          rot: Math.random() * 3,
          vrot: (Math.random() - 0.5) * 4,
          life: 0.75 + Math.random() * 0.4,
          color: i % 3 === 0 ? '#ffe07d' : i % 3 === 1 ? '#fff7d6' : '#f472b6',
        }
      })
      return
    }

    if (!isRotatable(tile)) {
      // Friendly playful leaf rustle & wobble on scenic landmarks (no fail state / no red X)
      sfx.regalimScenicTap()
      anim.wobble.impulse(8.5)
      anim.scale.impulse(1.8)
      particlesRef.current.burst(7, () => ({
        kind: s.regel === 'pesach' ? 'petal' : 'leaf',
        x: center.x + (Math.random() - 0.5) * 28,
        y: center.y - 10,
        vx: (Math.random() - 0.5) * 60,
        vy: -38 - Math.random() * 38,
        ay: 95,
        size: 5 + Math.random() * 2.5,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 5,
        life: 0.72 + Math.random() * 0.35,
        color: s.regel === 'pesach' ? '#ffd1dc' : s.regel === 'shavuot' ? '#facc15' : '#84a94c',
      }))
      return
    }

    const prevCount = s.evalResult.connected.size
    const prevDepth = s.evalResult.maxDepth

    tile.turns += 1
    tile.rot = tile.turns % 4
    anim.rot.target = tile.turns * (Math.PI * 0.5)
    anim.scale.snap(1.11)
    anim.scale.target = 1

    const nextEval = evaluateGrid(s.variant, s.grid)
    s.evalResult = nextEval

    sfx.regalimRotate()

    const isNowConnected = nextEval.connected.has(tileKey(tile.row, tile.col))

    // Tactile limestone dust & golden connection sparkles
    particlesRef.current.burst(isNowConnected ? 12 : 7, (i) => {
      const a = (i / (isNowConnected ? 12 : 7)) * Math.PI * 2 + Math.random() * 0.4
      const spd = 45 + Math.random() * 65
      return {
        kind: isNowConnected && i % 2 === 0 ? 'sparkle' : 'dust',
        x: center.x + Math.cos(a) * (s.layout.tileSize * 0.24),
        y: center.y + Math.sin(a) * (s.layout.tileSize * 0.24),
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 16,
        ay: isNowConnected ? 20 : 60,
        size: isNowConnected ? 4.5 + Math.random() * 3.5 : 3.2 + Math.random() * 2.5,
        life: 0.48 + Math.random() * 0.25,
        color: isNowConnected ? '#ffe588' : '#e6decb',
        alpha: 0.9,
      }
    })

    if (nextEval.solved) {
      const maxPathLen = Math.max(8, ...nextEval.paths.map((p) => p?.length ?? 0))
      const walkDur = clamp(maxPathLen * 0.28 + 1.0, 3.8, 6.8)

      s.phase = 'celebrating'
      s.celebrateStart = timeRef.current
      s.processionDuration = walkDur
      s.musicPlayed = false
      s.nextStepSoundAt = timeRef.current + WALK_LEAD_DELAY + 0.15
      s.gateOpen.target = 1
      shakeRef.current.bump(0, 3)
      sfx.regalimGateOpen()

      const jEdge = tileEdgePoint(s.layout, s.variant.jerusalem.row, s.variant.jerusalem.col, DIR_E)
      burstsRef.current.push({
        x: Math.min(1210, jEdge.x + 88),
        y: Math.max(120, jEdge.y - 84),
        kind: 'good',
        t0: timeRef.current,
      })

      particlesRef.current.burst(30, (i) => {
        const a = (i / 30) * Math.PI * 2
        const spd = 65 + Math.random() * 145
        return {
          kind: i % 3 === 0 ? 'petal' : 'sparkle',
          x: Math.min(1210, jEdge.x + 88),
          y: jEdge.y - 20,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 50,
          ay: 110,
          size: 5 + Math.random() * 4.5,
          rot: Math.random() * 3,
          vrot: (Math.random() - 0.5) * 4,
          life: 1.0 + Math.random() * 0.55,
          color: i % 3 === 0 ? '#fff6cc' : i % 3 === 1 ? '#ffd85e' : '#34d399',
        }
      })

      const idx = s.levelIdx

      if (idx < 2) {
        const nextLvl = (idx + 1) as 0 | 1 | 2
        s.pendingNextLevel = nextLvl
        s.pendingSwitchAt = timeRef.current + WALK_LEAD_DELAY + walkDur + 0.85
        setStatusMessage(`${REGALIM_LEVELS[idx].ariaName} complete! Pilgrims are entering Jerusalem.`)
      } else {
        // Hold the starry twilight finale until BOTH Sukkot groups have finished walking across!
        setStatusMessage('Sukkot road complete! Both villages are marching up to Jerusalem!')
      }
    } else if (nextEval.connected.size > prevCount || nextEval.maxDepth > prevDepth) {
      sfx.regalimConnect(nextEval.maxDepth)
    }
  }, [])

  // Pointer & hover handling
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    return attachCanvasPointer(canvas, () => viewportRef.current, getCachedRect, {
      onDown(pt) {
        const s = sessionRef.current
        if (!s) return
        const idx = hitTestTile(s.layout, pt.x, pt.y)
        if (idx !== null) {
          s.focusedIdx = null
          activateTile(idx)
        } else if (s.phase !== 'playing') {
          sfx.uiTap()
          particlesRef.current.burst(10, (i) => {
            const a = (i / 10) * Math.PI * 2
            return {
              kind: 'sparkle',
              x: pt.x,
              y: pt.y,
              vx: Math.cos(a) * (40 + Math.random() * 65),
              vy: Math.sin(a) * (40 + Math.random() * 65) - 25,
              ay: 60,
              size: 4 + Math.random() * 3.5,
              life: 0.75 + Math.random() * 0.35,
              color: i % 2 === 0 ? '#ffe588' : '#fff9db',
            }
          })
        }
      },
      onHoverMove(pt) {
        const s = sessionRef.current
        if (!s) return
        const idx = s.phase === 'playing' ? hitTestTile(s.layout, pt.x, pt.y) : null
        s.hoveredIdx = idx
        const overRotatable = idx !== null && isRotatable(s.grid[idx])
        setCursorPointer((prev) => (prev === overRotatable ? prev : overRotatable))
      },
    })
  }, [activateTile, getCachedRect, viewportRef])

  // Keyboard accessibility
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const s = sessionRef.current
      if (!s) return
      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault()
        restart()
        return
      }
      if (s.phase !== 'playing') return

      const { rows, cols } = s.layout
      const cur = s.focusedIdx ?? 0
      let r = Math.floor(cur / cols)
      let c = cur % cols

      if (e.key === 'ArrowRight') {
        e.preventDefault()
        c = (c + 1) % cols
        s.focusedIdx = r * cols + c
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        c = (c - 1 + cols) % cols
        s.focusedIdx = r * cols + c
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        r = (r + 1) % rows
        s.focusedIdx = r * cols + c
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        r = (r - 1 + rows) % rows
        s.focusedIdx = r * cols + c
      } else if (e.key === ' ' || e.key === 'Enter') {
        if (s.focusedIdx !== null) {
          e.preventDefault()
          activateTile(s.focusedIdx)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activateTile, restart])

  // Main animation loop
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let raf = 0
    let last = performance.now()

    const render = (now: number) => {
      raf = requestAnimationFrame(render)
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000))
      last = now
      timeRef.current += dt
      const t = timeRef.current

      const s = sessionRef.current
      if (!s) return
      const vp = viewportRef.current
      const imgs = imagesRef.current

      for (const anim of s.anims) {
        anim.rot.step(dt)
        anim.scale.step(dt)
        anim.wobble.step(dt)
      }
      s.gateOpen.step(dt)
      s.twilight.step(dt)
      s.fadeOverlay.step(dt)
      const shake = shakeRef.current.step(dt)

      const isDark = s.twilight.value > 0.52
      setDarkUI((prev) => (prev === isDark ? prev : isDark))

      // Ambient drifting seasonal particles
      if (!vp.reducedMotion && t >= s.nextAmbientAt) {
        s.nextAmbientAt = t + (s.regel === 'pesach' ? 0.55 : s.regel === 'shavuot' ? 0.48 : 0.42)
        if (s.regel === 'pesach') {
          particlesRef.current.spawn({
            kind: 'petal',
            x: vp.worldBounds.minX + Math.random() * vp.worldBounds.width,
            y: vp.worldBounds.minY - 10,
            vx: 16 + Math.random() * 20,
            vy: 22 + Math.random() * 18,
            size: 4 + Math.random() * 2.5,
            rot: Math.random() * 3,
            vrot: 1.2,
            life: 6 + Math.random() * 3,
            color: Math.random() < 0.5 ? '#fff2f5' : '#fff8cc',
            alpha: 0.78,
          })
        } else if (s.regel === 'shavuot') {
          particlesRef.current.spawn({
            kind: 'sparkle',
            x: vp.worldBounds.minX + Math.random() * vp.worldBounds.width,
            y: 120 + Math.random() * 540,
            vx: 14 + Math.random() * 16,
            vy: -6 + Math.random() * 12,
            size: 2.4 + Math.random() * 2,
            life: 4 + Math.random() * 2,
            color: '#fff2b0',
            alpha: 0.65,
          })
        } else {
          particlesRef.current.spawn({
            kind: 'leaf',
            x: vp.worldBounds.minX + Math.random() * vp.worldBounds.width,
            y: vp.worldBounds.minY - 10,
            vx: 20 + Math.random() * 22,
            vy: 26 + Math.random() * 18,
            size: 4.5 + Math.random() * 3,
            rot: Math.random() * 3,
            vrot: 1.6,
            life: 5.5 + Math.random() * 3,
            color: Math.random() < 0.5 ? '#ea580c' : '#d97706',
            alpha: 0.82,
          })
        }
      }

      if (s.phase === 'celebrating') {
        const elapsed = t - s.celebrateStart
        if (!s.musicPlayed && elapsed >= 0.34) {
          s.musicPlayed = true
          sfx.regalimRegelWin(s.levelIdx)
        }

        if (
          elapsed >= WALK_LEAD_DELAY &&
          elapsed <= WALK_LEAD_DELAY + s.processionDuration &&
          t >= s.nextStepSoundAt
        ) {
          s.nextStepSoundAt = t + 0.24
          sfx.regalimStep()
        }

        if (s.pendingNextLevel !== null && s.pendingSwitchAt !== null) {
          if (t >= s.pendingSwitchAt - 0.35) {
            s.fadeOverlay.target = 1
          }
          if (t >= s.pendingSwitchAt) {
            const nextLvl = s.pendingNextLevel
            s.pendingNextLevel = null
            s.pendingSwitchAt = null
            loadLevel(nextLvl)
            return
          }
        } else if (s.levelIdx === 2 && elapsed >= WALK_LEAD_DELAY + s.processionDuration + 0.15) {
          s.phase = 'finale'
          s.twilight.target = 1
          const jEdge = tileEdgePoint(s.layout, s.variant.jerusalem.row, s.variant.jerusalem.col, DIR_E)
          burstsRef.current.push({
            x: Math.min(1210, jEdge.x + 88),
            y: Math.max(120, jEdge.y - 84),
            kind: 'good',
            t0: t,
          })
          setStatusMessage('All three Regalim complete! Joyful celebration in Jerusalem!')
          setWonUI(true)
        }
      }

      if (s.phase === 'finale' && t >= s.nextFireflyAt) {
        s.nextFireflyAt = t + 0.14 + Math.random() * 0.16
        particlesRef.current.spawn({
          kind: 'firefly',
          x: 60 + Math.random() * 1160,
          y: 160 + Math.random() * 480,
          vx: (Math.random() - 0.5) * 20,
          vy: -10 - Math.random() * 14,
          size: 2.5 + Math.random() * 2.2,
          life: 3.6 + Math.random() * 2.6,
          color: '#ffe57f',
          alpha: 0.95,
        })
      }

      particlesRef.current.update(dt)
      burstsRef.current = burstsRef.current.filter((b) => t - b.t0 < BURST_LIFE)

      // --- Render Frame ---
      setupCanvas(canvas, ctx, vp)
      const bounds: WorldBounds = vp.worldBounds

      ctx.save()
      ctx.translate(shake.x, shake.y)

      // 1. Hand-painted ink-and-watercolor seasonal backdrop
      drawRegelBackdrop(ctx, bounds, s.regel, imgs, t, clamp(s.twilight.value, 0, 1))

      // 2. Left illustrated Home Village(s)
      const compactVillage = s.variant.villages.length > 1
      s.variant.villages.forEach((village) => {
        const startConnected = s.evalResult.connected.has(tileKey(village.row, village.col))
        drawVillageAnchor(ctx, s.layout, s.regel, imgs, village.row, startConnected, t, compactVillage)
      })

      // 3. Right illustrated Golden Jerusalem City & Gate
      const litVillages = s.evalResult.villageReached.filter(Boolean).length
      drawJerusalemAnchor(
        ctx,
        s.layout,
        s.regel,
        imgs,
        s.variant.jerusalem.row,
        clamp(s.gateOpen.value, 0, 1),
        litVillages,
        s.variant.villages.length,
        t,
        s.levelIdx === 2 ? s.phase === 'finale' : s.phase !== 'playing',
      )

      // 4. Airy parchment map border & real painted watercolor river
      drawBoardFrame(ctx, s.layout, s.regel, s.variant, imgs, t)

      // 5. Hand-inked cobblestone road & illustrated scenic tiles
      for (let i = 0; i < s.grid.length; i++) {
        const tile = s.grid[i]
        const anim = s.anims[i]
        const connected = s.evalResult.connected.has(tileKey(tile.row, tile.col))
        drawPuzzleTile(ctx, {
          tile,
          layout: s.layout,
          regel: s.regel,
          images: imgs,
          angleRad: anim.rot.value,
          scale: anim.scale.value,
          wobble: anim.wobble.value,
          connected,
          hovered: s.phase === 'playing' && s.hoveredIdx === i,
          focused: s.phase === 'playing' && s.focusedIdx === i,
          time: t,
        })
      }

      // 6. Sunlit shimmer motes gliding along connected roads
      drawConnectedFlowCue(ctx, s.layout, s.evalResult.connected, s.evalResult.depth, t)

      // 7. Illustrated holiday pilgrims (waiting outside village or marching along the road!)
      const pilgrimH = s.levelIdx === 0 ? 112 : s.levelIdx === 1 ? 100 : 98
      if (s.phase === 'playing') {
        s.variant.villages.forEach((village, vIdx) => {
          const edge = tileEdgePoint(s.layout, village.row, village.col, DIR_W)
          drawPilgrimGroup(
            ctx,
            s.regel,
            imgs,
            edge.x - (compactVillage ? 68 : 74),
            edge.y + 24,
            t + vIdx * 0.7,
            false,
            1,
            compactVillage ? 82 : 96,
            false,
          )
        })
      } else {
        const elapsed = t - s.celebrateStart
        const prog = clamp((elapsed - WALK_LEAD_DELAY) / s.processionDuration, 0, 1.05)
        s.variant.villages.forEach((_, vIdx) => {
          const path = s.evalResult.paths[vIdx]
          if (!path || path.length === 0 || prog > 1) return
          const pose = sampleProcessionPose(s.layout, s.variant, vIdx, path, prog)
          drawPilgrimGroup(
            ctx,
            s.regel,
            imgs,
            pose.x,
            pose.y + 10,
            t + vIdx * 0.5,
            elapsed >= WALK_LEAD_DELAY,
            pose.alpha,
            pilgrimH,
            pose.dx < -0.25,
          )

          if (elapsed >= WALK_LEAD_DELAY && Math.random() < 0.18 && pose.alpha > 0.45) {
            particlesRef.current.spawn({
              kind: 'sparkle',
              x: pose.x + (Math.random() - 0.5) * 26,
              y: pose.y + 10,
              vx: (Math.random() - 0.5) * 20,
              vy: -14 - Math.random() * 14,
              size: 3 + Math.random() * 2.5,
              life: 0.6 + Math.random() * 0.3,
              color: '#ffe588',
              alpha: 0.9,
            })
          }
        })

        // On the Sukkot Grand Finale (after travelers arrive!), pilgrims celebrate by Jerusalem's glowing gate!
        if (s.phase === 'finale') {
          const jEdge = tileEdgePoint(s.layout, s.variant.jerusalem.row, s.variant.jerusalem.col, DIR_E)
          const gx = Math.min(1188, jEdge.x + 88)
          const gy = clamp(jEdge.y + 78, 320, 645)
          drawPilgrimGroup(ctx, 'sukkot', imgs, gx, gy, t, false, 1, 96, true)
        }
      }

      // 8. Particles & feedback bursts
      particlesRef.current.draw(ctx, t)
      for (const b of burstsRef.current) {
        drawFeedbackBurst(ctx, b.x, b.y, b.kind, (t - b.t0) / BURST_LIFE)
      }

      // 9. Warm sunlit crossfade veil during level transitions
      const fade = clamp(s.fadeOverlay.value, 0, 1)
      if (fade > 0.01) {
        ctx.fillStyle = `rgba(255, 246, 218, ${fade})`
        ctx.fillRect(bounds.minX, bounds.minY, bounds.width, bounds.height)
      }

      ctx.restore()
    }

    const onVisibility = () => {
      cancelAnimationFrame(raf)
      if (document.hidden) return
      last = performance.now()
      raf = requestAnimationFrame(render)
    }

    document.addEventListener('visibilitychange', onVisibility)
    if (!document.hidden) raf = requestAnimationFrame(render)

    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      cancelAnimationFrame(raf)
      stopRegalimSounds()
    }
  }, [loadLevel, viewportRef])

  return (
    <div
      className="fixed inset-0 overflow-hidden bg-[#5d8e50]"
      style={{ opacity: ready ? 1 : 0.94 }}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="Road to Jerusalem"
        className="game-canvas-surface"
        style={{ cursor: cursorPointer ? 'pointer' : 'default' }}
      />
      <RegelTitleBadge level={levelUI} flashKey={flashKey} dark={darkUI} />
      <GameHud
        tone={darkUI ? 'dark' : 'light'}
        muted={muted}
        onToggleMute={toggleMute}
        onRestart={restart}
        won={wonUI}
        statusMessage={statusMessage}
      />
    </div>
  )
}

export default RegalimGame
