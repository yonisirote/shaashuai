import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ParticlePool,
  Spring1D,
  Spring2D,
  attachCanvasPointer,
  clamp,
  drawBackdrop,
  drawFeedbackBurst,
  drawSprite,
  drawSpriteGlow,
  easeInOutCubic,
  isSoundMuted,
  lerp,
  setMuted,
  setupCanvas,
  sfx,
  smoothstep,
  softShadow,
  stopHavdalahSounds,
  useImageMap,
  useViewport,
  type FeedbackKind,
  type WorldBounds,
} from '../../engine'
import { GameHud } from '../../components/GameHud'
import duskUrl from '../../assets/art/havdalah-dusk.webp'
import nightUrl from '../../assets/art/havdalah-night.webp'
import trayUrl from '../../assets/art/havdalah/silver-tray.webp'
import cupUrl from '../../assets/art/havdalah/kiddush-cup.webp'
import bottleUrl from '../../assets/art/havdalah/grape-bottle.webp'
import waterUrl from '../../assets/art/havdalah/water-pitcher.webp'
import spiceTowerUrl from '../../assets/art/havdalah/spice-tower.webp'
import mintUrl from '../../assets/art/havdalah/mint-cinnamon.webp'
import onionUrl from '../../assets/art/havdalah/onion.webp'
import braidedUrl from '../../assets/art/havdalah/braided-candle.webp'
import singleUrl from '../../assets/art/havdalah/single-candle.webp'
import flashlightUrl from '../../assets/art/havdalah/flashlight.webp'
import handsUrl from '../../assets/art/havdalah/cupped-hands.webp'
import matchboxUrl from '../../assets/art/hanukkah/matchbox.webp'
import {
  drawBesamimRibbons,
  drawCandleWithFlames,
  drawCupWithLiquid,
  drawElectricFlash,
  drawFinaleFill,
  drawGoldenHalo,
  drawMatchbox,
  drawMatchStick,
  drawPlacedItemSprite,
  drawPourStream,
  drawShelfLedge,
  drawShootingStar,
  drawSingleWickFlare,
  drawSkyStars,
  drawSpiceSlotCue,
  drawStarryFinaleOverlay,
  drawSteamRibbons,
  drawStinkRibbons,
  drawTray,
  drawWinePuddle,
  singleWickLocalOffset,
} from './art'
import {
  BESAMIM_HIT_RADIUS,
  CANDLE_DIP_POSE,
  CANDLE_DRAW_H,
  CANDLE_HIT_RADIUS,
  CANDLE_SLOT_POS,
  CANDLE_WICK_HIT_RADIUS,
  CUP_DRAW_H,
  CUP_ON_TRAY,
  CUP_PUDDLE,
  CUP_PUDDLE_HIT_RADIUS,
  CUP_RIM_Y_OFFSET,
  FLAME_TARGET,
  FLAME_TARGET_HIT_RADIUS,
  HANDS_DRAW_W,
  HANDS_HIDDEN_Y,
  HANDS_HIT_RADIUS,
  HANDS_NEAR,
  HANDS_REST,
  ITEMS,
  ITEM_SNAP_POSITIONS,
  MATCHBOX_HIT_RADIUS,
  MATCHBOX_REST,
  POUR_HOVER_POSE,
  POUR_HIT_ZONE,
  SHELF_FALL_TARGET_Y,
  SHELF_Y,
  SLOTS,
  STAR_COUNT,
  STAR_HIT_RADIUS,
  STAR_NIGHT_MIX,
  STAR_POSITIONS,
  bottleNeckPoint,
  candleWickPoint,
  emptySlots,
  evaluateTrayDrop,
  filledSlotCount,
  inRect,
  ritualStepIndex,
  shelfHomeCenter,
  shuffledShelfOrder,
  type HavdalahItemId,
  type HavdalahStage,
  type Pt,
  type RitualStep,
  type TraySlotId,
} from './layout'

const SOURCES = {
  dusk: duskUrl,
  night: nightUrl,
  tray: trayUrl,
  cup: cupUrl,
  'grape-bottle': bottleUrl,
  'water-pitcher': waterUrl,
  'spice-tower': spiceTowerUrl,
  'mint-cinnamon': mintUrl,
  onion: onionUrl,
  'braided-candle': braidedUrl,
  'single-candle': singleUrl,
  flashlight: flashlightUrl,
  hands: handsUrl,
  matchbox: matchboxUrl,
} as const

type HavdalahImages = Partial<Record<keyof typeof SOURCES, HTMLImageElement>>

const INITIAL_STATUS = 'Make Havdalah: Tap the three twinkling stars in the evening sky.'
const BURST_LIFE = 1.1
const WICK_HINT_LIFE = 0.78
const STINK_LIFE = 1.18
const FLASH_LIFE = 0.58
const BESAMIM_SECONDS = 1.5
const REST_STIFF = 220
const REST_DAMP = 20
const HELD_STIFF = 620
const HELD_DAMP = 32

interface UiBridge {
  setStatus: (s: string) => void
  setStage: (s: HavdalahStage) => void
  setDark: (d: boolean) => void
  setWon: (w: boolean) => void
  setStarCount: (n: number) => void
  setSlotCount: (n: number) => void
  setRitualIdx: (n: number) => void
}

interface ShelfItem {
  id: HavdalahItemId
  home: Pt
  pos: Spring2D
  scale: Spring1D
  rot: Spring1D
  alpha: Spring1D
  placed: boolean
  vanished: boolean
  falling: boolean
  born: boolean
  bornAt: number
}

type DragState =
  | { kind: 'item'; id: HavdalahItemId; offsetX: number; offsetY: number }
  | { kind: 'match' }
  | { kind: 'candle'; offsetX: number; offsetY: number }

interface Burst {
  x: number
  y: number
  kind: FeedbackKind
  t0: number
}

interface WickHintFx {
  x: number
  y: number
  t0: number
}

interface StinkFx {
  x: number
  y: number
  t0: number
}

interface FlashFx {
  x: number
  y: number
  angle: number
  t0: number
}

interface ExtinguishAnim {
  t0: number
  fromX: number
  fromY: number
  fromRot: number
  sipDone: boolean
  extinguished: boolean
  burstDone: boolean
  finaleDone: boolean
}

interface FlameInspect {
  t0: number
  burstDone: boolean
  lowered: boolean
  advanced: boolean
  nextSparkAt: number
}

interface Game {
  ui: UiBridge
  time: number
  stage: HavdalahStage
  // Sky & light
  night: Spring1D
  lanternMix: Spring1D
  dark: boolean
  found: boolean[]
  foundAt: (number | null)[]
  starHintUntil: number
  // Tray & shelf
  slots: Record<TraySlotId, HavdalahItemId | null>
  cupLiquid: Spring1D
  puddleSpread: Spring1D
  shelfAlpha: Spring1D
  items: ShelfItem[]
  drag: DragState | null
  pointer: Pt
  // Feedback
  bursts: Burst[]
  particles: ParticlePool
  wickHints: WickHintFx[]
  stinkFx: StinkFx[]
  flashFx: FlashFx[]
  // Ritual
  step: RitualStep
  stepT0: number
  haloFlareAt: number
  haloFlareUntil: number
  lightMix: Spring1D
  // Match
  matchboxPos: Spring2D
  matchboxAlpha: Spring1D
  matchPull: Pt | null
  matchArc: { t0: number; fromX: number; fromY: number } | null
  // Pour
  pourLevel: number
  pourHold: boolean
  pourHoldStartT: number
  pourNextTickAt: number
  pourBurstUntil: number
  streamAlpha: Spring1D
  // Besamim
  besamim: { t0: number; nextEmit: number } | null
  // Cupped hands
  handsPos: Spring2D
  handsNear: Spring1D
  handsAlpha: Spring1D
  flameInspect: FlameInspect | null
  // Extinguish
  extinguish: ExtinguishAnim | null
  // Finale
  nextShootingAt: number
  shooting: { t0: number; x0: number; y0: number; vx: number; vy: number } | null
  nextFireflyAt: number
}

function createInitialGame(ui: UiBridge): Game {
  const night = new Spring1D(STAR_NIGHT_MIX[0], 6, 4.7)
  night.target = STAR_NIGHT_MIX[0]
  return {
    ui,
    time: 0,
    stage: 'stars',
    night,
    lanternMix: new Spring1D(0, 2.2, 3.1),
    dark: false,
    found: [false, false, false],
    foundAt: [null, null, null],
    starHintUntil: 0,
    slots: emptySlots(),
    cupLiquid: new Spring1D(0, 110, 18),
    puddleSpread: new Spring1D(0, 150, 19),
    shelfAlpha: new Spring1D(0, 160, 20),
    items: [],
    drag: null,
    pointer: { x: 640, y: 360 },
    bursts: [],
    particles: new ParticlePool(440),
    wickHints: [],
    stinkFx: [],
    flashFx: [],
    step: 'light',
    stepT0: 0,
    haloFlareAt: -10,
    haloFlareUntil: -10,
    lightMix: new Spring1D(0, 70, 13),
    matchboxPos: new Spring2D(1410, 640, 260, 24),
    matchboxAlpha: new Spring1D(0, 130, 20),
    matchPull: null,
    matchArc: null,
    pourLevel: 0,
    pourHold: false,
    pourHoldStartT: -10,
    pourNextTickAt: 0,
    pourBurstUntil: -10,
    streamAlpha: new Spring1D(0, 150, 20),
    besamim: null,
    handsPos: new Spring2D(HANDS_REST.x, HANDS_HIDDEN_Y, 160, 20),
    handsNear: new Spring1D(0, 150, 20),
    handsAlpha: new Spring1D(0, 150, 20),
    flameInspect: null,
    extinguish: null,
    nextShootingAt: 0,
    shooting: null,
    nextFireflyAt: 0,
  }
}

/* ------------------------------------------------------------ time helpers */

function compactTimed<T extends { t0: number }>(list: T[], now: number, life: number): void {
  if (list.length === 0) return
  let expired = false
  for (let i = 0; i < list.length; i++) {
    if (now - list[i].t0 >= life) {
      expired = true
      break
    }
  }
  if (!expired) return
  let write = 0
  for (let i = 0; i < list.length; i++) {
    if (now - list[i].t0 < life) list[write++] = list[i]
  }
  list.length = write
}

function addBurst(g: Game, x: number, y: number, kind: FeedbackKind): void {
  g.bursts.push({ x, y, kind, t0: g.time })
}

function spawnSparkles(
  g: Game,
  x: number,
  y: number,
  count: number,
  palette: readonly string[],
  spread = 150,
): void {
  g.particles.burst(count, (i) => {
    const a = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.7
    const sp = spread * (0.35 + Math.random() * 0.75)
    return {
      kind: i % 2 === 0 ? ('sparkle' as const) : ('star' as const),
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 18,
      ay: 60,
      size: 4 + Math.random() * 5,
      rot: Math.random() * Math.PI,
      vrot: (Math.random() - 0.5) * 4,
      life: 0.6 + Math.random() * 0.5,
      color: palette[i % palette.length],
    }
  })
}

function handsCenter(g: Game): Pt {
  const n = g.handsNear.value
  return {
    x: g.handsPos.x.value + (HANDS_NEAR.x - HANDS_REST.x) * n,
    y: g.handsPos.y.value + (HANDS_NEAR.y - HANDS_REST.y) * n,
  }
}

/* ------------------------------------------------------------- Star Stage */

function discoverStar(g: Game, idx: number): void {
  const p = STAR_POSITIONS[idx]
  g.found[idx] = true
  g.foundAt[idx] = g.time
  const count = g.found.filter(Boolean).length
  g.ui.setStarCount(count)
  sfx.starChime(count - 1)
  spawnSparkles(g, p.x, p.y, 18, ['#ffe680', '#fff6cf', '#ffb938'], 180)
  g.night.target = STAR_NIGHT_MIX[count]
  if (count >= STAR_COUNT) {
    addBurst(g, 640, 142, 'good')
    spawnSparkles(g, 640, 142, 26, ['#ffe680', '#fff6cf', '#ffd15a'], 260)
    enterPrepare(g)
    g.ui.setStatus('All three stars are out. Drag the kosher items onto the silver tray.')
  } else {
    g.ui.setStatus(`${count} of 3 stars found. Tap the other twinkling stars.`)
  }
}

/* ---------------------------------------------------------- Prepare Stage */

function findItem(g: Game, id: HavdalahItemId): ShelfItem | undefined {
  return g.items.find((it) => it.id === id)
}

function pickShelfItem(g: Game, pt: Pt): ShelfItem | null {
  let best: ShelfItem | null = null
  let bestD = Infinity
  for (const it of g.items) {
    if (it.placed || it.vanished || it.falling || !it.born) continue
    if (it.alpha.value < 0.4) continue
    const def = ITEMS[it.id]
    const reach = def.hitRadius + def.shelfH * 0.22
    const d = Math.hypot(pt.x - it.pos.x.value, pt.y - it.pos.y.value)
    if (d <= reach && d < bestD) {
      bestD = d
      best = it
    }
  }
  return best
}

function enterPrepare(g: Game): void {
  g.stage = 'prepare'
  g.ui.setStage('prepare')
  g.shelfAlpha.target = 1
  const order = shuffledShelfOrder()
  g.items = order.map((id, i) => {
    const home = shelfHomeCenter(id, i)
    const pos = new Spring2D(home.x, home.y + 240, 300, 17)
    pos.x.target = home.x
    pos.y.target = home.y + 240
    const scale = new Spring1D(0.7, 240, 15)
    scale.target = 0.7
    const rot = new Spring1D(0, 200, 14)
    const alpha = new Spring1D(1, 160, 18)
    return {
      id,
      home,
      pos,
      scale,
      rot,
      alpha,
      placed: false,
      vanished: false,
      falling: false,
      born: false,
      bornAt: g.time + 0.04 + i * 0.055,
    }
  })
}

function placeItem(g: Game, item: ShelfItem, slot: TraySlotId): void {
  g.slots[slot] = item.id
  item.placed = true
  const snap = ITEM_SNAP_POSITIONS[item.id]
  if (snap) {
    item.home = snap
    item.pos.x.target = snap.x
    item.pos.y.target = snap.y
  }
  item.pos.x.stiffness = 300
  item.pos.y.stiffness = 300
  item.pos.x.damping = 22
  item.pos.y.damping = 22
  item.rot.target = 0
  item.scale.target = 1
  sfx.correct()
  const bx = snap ? snap.x : item.pos.x.value
  const by = snap ? snap.y : item.pos.y.value
  addBurst(g, bx, by, 'good')
  spawnSparkles(g, bx, by - 6, 14, ['#fff6cf', '#ffe27a', '#ffd05a'], 120)

  // Once one kosher besamim is on the tray, the other slides away gently.
  const def = ITEMS[item.id]
  if (def.role === 'spices' && def.kosher) {
    for (const other of g.items) {
      if (other.id === item.id || other.placed || other.vanished) continue
      const oDef = ITEMS[other.id]
      if (oDef.role !== 'spices' || !oDef.kosher) continue
      other.vanished = true
      other.born = true
      other.pos.x.stiffness = 120
      other.pos.y.stiffness = 120
      other.pos.x.damping = 18
      other.pos.y.damping = 18
      other.pos.x.target = other.home.x + (other.home.x < SLOTS.spices.x ? -50 : 50)
      other.pos.y.target = other.home.y + 190
      other.alpha.target = 0
      other.scale.target = 0.86
      other.rot.target = (Math.random() - 0.5) * 0.4
    }
  }

  const placed = filledSlotCount(g.slots)
  g.ui.setSlotCount(placed)
  if (item.id === 'grape-bottle') g.ui.setStatus('Grape wine placed beside the kiddush cup.')
  else if (item.id === 'braided-candle') g.ui.setStatus('Braided Havdalah candle placed on the tray.')
  else g.ui.setStatus('Kosher besamim placed on the tray.')
  if (placed >= 3) enterRitual(g)
}

function bounceHome(item: ShelfItem): void {
  item.pos.x.stiffness = REST_STIFF
  item.pos.y.stiffness = REST_STIFF
  item.pos.x.damping = REST_DAMP
  item.pos.y.damping = REST_DAMP
  item.pos.x.target = item.home.x
  item.pos.y.target = item.home.y
  item.rot.target = 0
  item.scale.target = 1
}

function spawnWaterSplash(g: Game, x: number, y: number): void {
  const colors = ['#2f8fe0', '#49aef5', '#1f74c9', '#6cc4ff', '#3b9bea']
  g.particles.burst(24, (i) => {
    const a = -Math.PI * (0.12 + Math.random() * 0.76)
    const sp = 150 + Math.random() * 230
    return {
      kind: 'dust' as const,
      x: x + (Math.random() - 0.5) * 26,
      y: y + (Math.random() - 0.5) * 14,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 30,
      ay: 420,
      size: 3 + Math.random() * 3.6,
      life: 0.55 + Math.random() * 0.4,
      color: colors[i % colors.length],
      alpha: 0.95,
    }
  })
}

function spawnSmokePuffs(g: Game, x: number, y: number): void {
  g.particles.burst(10, (i) => ({
    kind: 'smoke' as const,
    x: x + (Math.random() - 0.5) * 30,
    y: y - Math.random() * 18,
    vx: (Math.random() - 0.5) * 34,
    vy: -34 - Math.random() * 46,
    ay: -12,
    size: 7 + Math.random() * 8,
    life: 1 + Math.random() * 0.6,
    color: i % 2 === 0 ? 'rgba(252, 252, 248, 0.4)' : 'rgba(242, 238, 228, 0.34)',
    alpha: 0.9,
  }))
}

/* ----------------------------------------------------------- Ritual helpers */

function enterRitual(g: Game): void {
  g.stage = 'ritual'
  g.ui.setStage('ritual')
  g.shelfAlpha.target = 0
  for (const it of g.items) {
    if (it.placed) continue
    it.born = true
    it.falling = true
    it.pos.x.stiffness = 150
    it.pos.y.stiffness = 150
    it.pos.x.damping = 15
    it.pos.y.damping = 15
    it.pos.y.target = SHELF_FALL_TARGET_Y + 160
    it.rot.target = (Math.random() - 0.5) * 0.6
    it.scale.target = 1
  }
  g.matchboxAlpha.target = 1
  g.matchboxPos.x.target = MATCHBOX_REST.x
  g.matchboxPos.y.target = MATCHBOX_REST.y
  g.step = 'light'
  g.stepT0 = g.time
  g.haloFlareAt = -10
  g.haloFlareUntil = -10
  g.ui.setRitualIdx(0)
  g.ui.setStatus(
    'Light the braided candle: drag a match from the matchbox to the wicks, or tap the matchbox.',
  )
}

function setStep(g: Game, next: RitualStep): void {
  g.step = next
  g.stepT0 = g.time
  g.haloFlareAt = -10
  g.haloFlareUntil = -10
  g.ui.setRitualIdx(ritualStepIndex(next))
  if (next === 'pour') {
    const bottle = findItem(g, 'grape-bottle')
    if (bottle) {
      bottle.pos.x.stiffness = 180
      bottle.pos.y.stiffness = 180
      bottle.pos.x.damping = 18
      bottle.pos.y.damping = 18
      bottle.pos.x.target = POUR_HOVER_POSE.x
      bottle.pos.y.target = POUR_HOVER_POSE.y
      bottle.rot.stiffness = 140
      bottle.rot.damping = 16
      bottle.rot.target = POUR_HOVER_POSE.rot
    }
    g.pourLevel = 0
    g.pourHold = false
    g.pourBurstUntil = -10
    g.streamAlpha.snap(0)
    g.ui.setStatus(
      'Fill the kiddush cup: press and hold the grape bottle, or tap it to pour.',
    )
  } else if (next === 'besamim') {
    g.ui.setStatus('Smell the besamim: tap or shake the spice tower.')
  } else if (next === 'flame') {
    g.handsPos.x.stiffness = 160
    g.handsPos.y.stiffness = 160
    g.handsPos.x.damping = 20
    g.handsPos.y.damping = 20
    g.handsPos.x.target = HANDS_REST.x
    g.handsPos.y.target = HANDS_REST.y
    g.handsNear.target = 0
    g.handsAlpha.target = 1
    g.ui.setStatus('Inspect the flame: tap the cupped hands or the flame.')
  } else if (next === 'extinguish') {
    g.ui.setStatus(
      'Extinguish the candle: drag it into the wine on the saucer, or tap the candle or saucer.',
    )
  }
}

function showHint(g: Game, x: number, y: number): void {
  sfx.hint()
  addBurst(g, x, y, 'hint')
  g.haloFlareAt = g.time
  g.haloFlareUntil = g.time + 0.7
}

function igniteCandle(g: Game): void {
  if (g.step !== 'light') return
  g.matchPull = null
  g.matchArc = null
  g.drag = null
  g.lightMix.target = 1
  sfx.flameCatch()
  const wick = candleWickPoint(CANDLE_SLOT_POS.x, CANDLE_SLOT_POS.y, 0)
  addBurst(g, wick.x, wick.y - 18, 'good')
  spawnSparkles(g, wick.x, wick.y - 6, 22, ['#ffd36a', '#ffefb0', '#ff9a3c'], 170)
  g.particles.burst(16, (i) => ({
    kind: 'ember' as const,
    x: wick.x - 22 + (i / 15) * 44 + (Math.random() - 0.5) * 10,
    y: wick.y + Math.random() * 8,
    vx: (Math.random() - 0.5) * 30,
    vy: -30 - Math.random() * 70,
    ay: -20,
    size: 1.6 + Math.random() * 2.2,
    life: 0.8 + Math.random() * 0.8,
    color: i % 2 ? '#ffd36a' : '#ff9a3c',
  }))
  g.matchboxAlpha.target = 0
  g.matchboxPos.x.target = 1410
  g.matchboxPos.y.target = 640
  setStep(g, 'pour')
}

function completePour(g: Game): void {
  if (g.step !== 'pour') return
  g.pourLevel = 1
  g.pourHold = false
  g.streamAlpha.target = 0
  g.cupLiquid.target = 1
  g.puddleSpread.target = 1
  const bottle = findItem(g, 'grape-bottle')
  if (bottle) {
    bottle.pos.x.stiffness = 120
    bottle.pos.y.stiffness = 120
    bottle.pos.x.damping = 16
    bottle.pos.y.damping = 16
    bottle.pos.x.target = 150
    bottle.pos.y.target = 880
    bottle.rot.stiffness = 100
    bottle.rot.damping = 15
    bottle.rot.target = 2.35
  }
  sfx.cupOverflow()
  addBurst(g, CUP_ON_TRAY.x, 448, 'good')
  spawnSparkles(g, CUP_ON_TRAY.x, 438, 16, ['#ffb3c0', '#ffe27a', '#fff2d0', '#ff7d96'], 150)
  setStep(g, 'besamim')
}

function spawnBesamimParticle(g: Game): void {
  const palette = ['#8ef0c0', '#3ecf92', '#ffe08a', '#f4c457', '#b8f5d8']
  const x = 380 + Math.random() * 520
  const y = 400 + Math.random() * 220
  const color = palette[Math.floor(Math.random() * palette.length)]
  if (Math.random() < 0.55) {
    g.particles.spawn({
      kind: 'petal',
      x,
      y,
      vx: (Math.random() - 0.5) * 70,
      vy: -26 - Math.random() * 34,
      ay: 24,
      size: 5 + Math.random() * 4,
      rot: Math.random() * Math.PI,
      vrot: (Math.random() - 0.5) * 3,
      life: 0.8 + Math.random() * 0.5,
      color,
      alpha: 0.95,
    })
  } else {
    const kind = Math.random() < 0.5 ? ('sparkle' as const) : ('star' as const)
    g.particles.spawn({
      kind,
      x,
      y,
      vx: (Math.random() - 0.5) * 40,
      vy: -20 - Math.random() * 30,
      size: 3 + Math.random() * 3,
      rot: Math.random() * Math.PI,
      vrot: (Math.random() - 0.5) * 2,
      life: 0.7 + Math.random() * 0.4,
      color,
      alpha: 0.9,
    })
  }
}

function startExtinguish(g: Game, fromX: number, fromY: number, fromRot: number): void {
  if (g.extinguish || g.step !== 'extinguish') return
  g.extinguish = {
    t0: g.time,
    fromX,
    fromY,
    fromRot,
    sipDone: false,
    extinguished: false,
    burstDone: false,
    finaleDone: false,
  }
  g.drag = null
  g.ui.setStatus('The candle dips into the wine, and the Havdalah flame goes out.')
}

function enterFinale(g: Game): void {
  g.stage = 'finale'
  g.ui.setStage('finale')
  g.ui.setWon(true)
  g.ui.setRitualIdx(5)
  g.night.target = 1
  g.lanternMix.target = 1
  g.handsAlpha.target = 0
  g.handsNear.target = 0
  g.handsPos.x.target = HANDS_REST.x
  g.handsPos.y.target = HANDS_HIDDEN_Y
  g.nextShootingAt = g.time + 1.4
  g.nextFireflyAt = g.time
  sfx.eliyahuHaNavi()
  g.ui.setStatus('Havdalah is complete. May it be a good week! Tap restart to play again.')
}

function handleRitualDown(g: Game, pt: Pt): void {
  const t = g.time
  const wick = candleWickPoint(CANDLE_SLOT_POS.x, CANDLE_SLOT_POS.y, 0)
  const mb = { x: g.matchboxPos.x.value, y: g.matchboxPos.y.value }
  const hitMatchbox =
    g.matchboxAlpha.value > 0.15 &&
    Math.hypot(pt.x - mb.x, pt.y - mb.y) <= MATCHBOX_HIT_RADIUS
  const hitCandle =
    Math.hypot(pt.x - CANDLE_SLOT_POS.x, pt.y - CANDLE_SLOT_POS.y) <= CANDLE_HIT_RADIUS ||
    Math.hypot(pt.x - FLAME_TARGET.x, pt.y - FLAME_TARGET.y) <= FLAME_TARGET_HIT_RADIUS ||
    Math.hypot(pt.x - wick.x, pt.y - wick.y) <= 72
  const hitPour = inRect(pt.x, pt.y, POUR_HIT_ZONE)
  const hitBesamim = Math.hypot(pt.x - SLOTS.spices.x, pt.y - SLOTS.spices.y) <= BESAMIM_HIT_RADIUS
  const hc = handsCenter(g)
  const hitHands =
    g.handsAlpha.value > 0.15 && Math.hypot(pt.x - hc.x, pt.y - hc.y) <= HANDS_HIT_RADIUS
  const hitFlame = Math.hypot(pt.x - FLAME_TARGET.x, pt.y - FLAME_TARGET.y) <= FLAME_TARGET_HIT_RADIUS
  const hitPuddle =
    g.puddleSpread.value > 0.3 &&
    Math.hypot(pt.x - CUP_PUDDLE.x, pt.y - CUP_PUDDLE.y) <= CUP_PUDDLE_HIT_RADIUS
  let acted = false

  if (g.step === 'light') {
    if (hitMatchbox) {
      g.matchArc = null
      g.drag = { kind: 'match' }
      g.matchPull = { x: pt.x, y: pt.y }
      sfx.matchStrike()
      acted = true
    }
  } else if (g.step === 'pour') {
    if (hitPour) {
      g.pourHold = true
      g.pourHoldStartT = t
      g.pourNextTickAt = t + 0.2
      acted = true
    }
  } else if (g.step === 'besamim') {
    if (hitBesamim) {
      if (!g.besamim) {
        g.besamim = { t0: t, nextEmit: t }
        sfx.besamimSniff()
      }
      acted = true
    }
  } else if (g.step === 'flame') {
    if ((hitHands || hitFlame) && !g.flameInspect) {
      g.flameInspect = {
        t0: t,
        burstDone: false,
        lowered: false,
        advanced: false,
        nextSparkAt: t,
      }
      sfx.candleInspect()
      acted = true
    } else if (g.flameInspect) {
      acted = true
    }
  } else if (g.step === 'extinguish') {
    if (g.extinguish) {
      acted = true
    } else if (hitPuddle) {
      startExtinguish(g, CANDLE_SLOT_POS.x, CANDLE_SLOT_POS.y, 0)
      acted = true
    } else if (hitCandle) {
      g.drag = {
        kind: 'candle',
        offsetX: CANDLE_SLOT_POS.x - pt.x,
        offsetY: CANDLE_SLOT_POS.y - pt.y,
      }
      const candle = findItem(g, 'braided-candle')
      if (candle) {
        candle.pos.x.stiffness = 520
        candle.pos.y.stiffness = 520
        candle.pos.x.damping = 32
        candle.pos.y.damping = 32
      }
      acted = true
    }
  }

  if (acted) return

  // Tapping another ritual object early: amber hint + flare the real next halo.
  const otherTarget =
    hitMatchbox || hitCandle || hitPour || hitBesamim || hitHands || hitFlame || hitPuddle
  if (otherTarget) showHint(g, pt.x, pt.y)
}

function handleDown(g: Game, pt: Pt): void {
  g.pointer = pt
  if (g.stage === 'stars') {
    let hit = -1
    for (let i = 0; i < STAR_COUNT; i++) {
      if (
        !g.found[i] &&
        Math.hypot(pt.x - STAR_POSITIONS[i].x, pt.y - STAR_POSITIONS[i].y) <= STAR_HIT_RADIUS
      ) {
        hit = i
        break
      }
    }
    if (hit >= 0) {
      discoverStar(g, hit)
    } else {
      g.starHintUntil = g.time + 2.4
      showHint(g, pt.x, pt.y)
      g.ui.setStatus('Tap the twinkling stars in the sky to bring out Shabbat.')
    }
    return
  }
  if (g.stage === 'prepare') {
    const item = pickShelfItem(g, pt)
    if (item) {
      g.drag = {
        kind: 'item',
        id: item.id,
        offsetX: item.pos.x.value - pt.x,
        offsetY: item.pos.y.value - pt.y,
      }
      item.pos.x.stiffness = HELD_STIFF
      item.pos.y.stiffness = HELD_STIFF
      item.pos.x.damping = HELD_DAMP
      item.pos.y.damping = HELD_DAMP
      item.scale.target = 1.12
      item.rot.target = 0
      sfx.pick()
    }
    return
  }
  if (g.stage === 'ritual') handleRitualDown(g, pt)
}

function handleUp(g: Game, pt: Pt, moved: boolean): void {
  g.pointer = pt
  const t = g.time

  if (g.stage === 'prepare') {
    const drag = g.drag
    if (drag?.kind !== 'item') return
    g.drag = null
    const item = findItem(g, drag.id)
    if (!item) return
    item.pos.x.stiffness = REST_STIFF
    item.pos.y.stiffness = REST_STIFF
    item.pos.x.damping = REST_DAMP
    item.pos.y.damping = REST_DAMP
    item.scale.target = 1
    if (!moved) {
      item.pos.x.target = item.home.x
      item.pos.y.target = item.home.y
      item.rot.target = 0
      return
    }
    const x = clamp(pt.x + drag.offsetX, 30, 1250)
    const y = clamp(pt.y + drag.offsetY, 120, 700)
    const res = evaluateTrayDrop(item.id, x, y, g.slots)
    if (res.outcome === 'place') {
      placeItem(g, item, res.slot)
    } else if (res.outcome === 'hint') {
      bounceHome(item)
      showHint(g, x, y)
      if (res.reason === 'single-wick') {
        g.wickHints.push({
          x,
          y: y + singleWickLocalOffset(ITEMS['single-candle'].shelfH),
          t0: t,
        })
        g.ui.setStatus('That candle has only one wick. Find the braided Havdalah candle.')
      } else {
        g.ui.setStatus('Not that spot. Match the kosher item to its place on the tray.')
      }
    } else if (res.outcome === 'bad') {
      bounceHome(item)
      if (res.reason === 'water') {
        sfx.wrong()
        addBurst(g, x, y, 'bad')
        spawnWaterSplash(g, x, y)
        g.ui.setStatus('Water is not for Kiddush. Find the grape bottle.')
      } else if (res.reason === 'stinky') {
        sfx.stinkyBoing()
        addBurst(g, x, y, 'bad')
        g.stinkFx.push({ x, y: y + 10, t0: t })
        g.ui.setStatus('An onion is not besamim. Find the sweet spices.')
      } else {
        sfx.flashlightClick()
        addBurst(g, x, y, 'bad')
        g.flashFx.push({ x, y, angle: -0.72, t0: t })
        g.ui.setStatus('A flashlight is not Shabbat fire. Find the braided candle.')
      }
    } else {
      item.pos.x.target = item.home.x
      item.pos.y.target = item.home.y
      item.rot.target = 0
    }
    return
  }

  if (g.stage !== 'ritual') return

  if (g.step === 'pour' && g.pourHold) {
    const dur = t - g.pourHoldStartT
    g.pourHold = false
    if (!moved && dur <= 0.16) {
      g.pourLevel = clamp(g.pourLevel + 0.36, 0, 1)
      sfx.winePourTick(g.pourLevel)
      g.pourBurstUntil = t + 0.36
      if (g.pourLevel >= 1) completePour(g)
    }
    return
  }

  const drag = g.drag
  if (!drag) return

  if (drag.kind === 'match') {
    g.drag = null
    if (g.step !== 'light' || g.matchArc) {
      g.matchPull = null
      return
    }
    if (!moved) {
      const mb = g.matchboxPos
      g.matchPull = null
      g.matchArc = { t0: t, fromX: mb.x.value, fromY: mb.y.value - 18 }
    } else {
      g.matchPull = null
    }
    return
  }

  if (drag.kind === 'candle') {
    g.drag = null
    const candle = findItem(g, 'braided-candle')
    if (candle) {
      candle.pos.x.stiffness = REST_STIFF
      candle.pos.y.stiffness = REST_STIFF
      candle.pos.x.damping = REST_DAMP
      candle.pos.y.damping = REST_DAMP
    }
    if (!candle || g.step !== 'extinguish' || g.extinguish) {
      if (candle) {
        candle.pos.x.target = CANDLE_SLOT_POS.x
        candle.pos.y.target = CANDLE_SLOT_POS.y
        candle.rot.target = 0
      }
      return
    }
    const curX = candle.pos.x.value
    const curY = candle.pos.y.value
    const curRot = candle.rot.value
    const nearPuddle =
      Math.hypot(pt.x - CUP_PUDDLE.x, pt.y - CUP_PUDDLE.y) <= CUP_PUDDLE_HIT_RADIUS + 28
    if (!moved) {
      candle.pos.snap(CANDLE_SLOT_POS.x, CANDLE_SLOT_POS.y)
      candle.rot.snap(0)
      startExtinguish(g, CANDLE_SLOT_POS.x, CANDLE_SLOT_POS.y, 0)
    } else if (nearPuddle) {
      startExtinguish(g, curX, curY, curRot)
    } else {
      showHint(g, pt.x, pt.y)
      candle.pos.x.target = CANDLE_SLOT_POS.x
      candle.pos.y.target = CANDLE_SLOT_POS.y
      candle.rot.target = 0
    }
  }
}

function handleCancel(g: Game): void {
  if (g.stage === 'prepare' && g.drag?.kind === 'item') {
    const item = findItem(g, g.drag.id)
    if (item) bounceHome(item)
  } else if (g.stage === 'ritual' && g.drag?.kind === 'match') {
    g.matchPull = null
  } else if (g.stage === 'ritual' && g.drag?.kind === 'candle') {
    const candle = findItem(g, 'braided-candle')
    if (candle) {
      candle.pos.x.stiffness = REST_STIFF
      candle.pos.y.stiffness = REST_STIFF
      candle.pos.x.damping = REST_DAMP
      candle.pos.y.damping = REST_DAMP
      candle.pos.x.target = CANDLE_SLOT_POS.x
      candle.pos.y.target = CANDLE_SLOT_POS.y
      candle.rot.target = 0
    }
  }
  g.pourHold = false
  g.drag = null
}

/* --------------------------------------------------------------- Rendering */

function extinguishPose(
  g: Game,
  time: number,
): { x: number; y: number; rot: number; flame: number } {
  const a = g.extinguish
  if (!a) return { x: CANDLE_SLOT_POS.x, y: CANDLE_SLOT_POS.y, rot: 0, flame: g.lightMix.value }
  const e = time - a.t0
  let x: number
  let y: number
  let rot: number
  if (e < 0.95) {
    const p = easeInOutCubic(clamp((e - 0.12) / 0.82, 0, 1))
    x = lerp(a.fromX, CANDLE_DIP_POSE.x, p)
    y = lerp(a.fromY, CANDLE_DIP_POSE.y, p)
    rot = lerp(a.fromRot, CANDLE_DIP_POSE.rot, p)
  } else {
    const p = easeInOutCubic(clamp((e - 0.98) / 0.82, 0, 1))
    x = lerp(CANDLE_DIP_POSE.x, CANDLE_SLOT_POS.x, p)
    y = lerp(CANDLE_DIP_POSE.y, CANDLE_SLOT_POS.y, p)
    rot = lerp(CANDLE_DIP_POSE.rot, 0, p)
  }
  return { x, y, rot, flame: 1 - smoothstep(0.92, 1.15, e) }
}

function renderGame(
  ctx: CanvasRenderingContext2D,
  g: Game,
  imgs: HavdalahImages,
  bounds: WorldBounds,
  time: number,
): void {
  const night = clamp(g.night.value, 0, 1)

  // Backdrop: dusk blending smoothly into full Shabbat night.
  if (imgs.dusk) {
    drawBackdrop(ctx, imgs.dusk, bounds)
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, 720)
    grad.addColorStop(0, '#4b4a84')
    grad.addColorStop(1, '#9a6b5c')
    ctx.fillStyle = grad
    ctx.fillRect(bounds.minX, bounds.minY, bounds.width, bounds.height)
  }
  if (imgs.night && night > 0.003) {
    drawBackdrop(ctx, imgs.night, bounds, { alpha: night })
  }

  // Night sky dressing.
  if (night > 0.7) drawStarryFinaleOverlay(ctx, time, night)
  if (g.shooting) {
    const p = (time - g.shooting.t0) / 0.85
    drawShootingStar(ctx, g.shooting.x0, g.shooting.y0, g.shooting.vx, g.shooting.vy, p)
  }
  drawSkyStars(ctx, time, g.found, g.foundAt, g.starHintUntil)
  drawFinaleFill(ctx, time, g.lanternMix.value, night)

  // Tray, ruby puddle, kiddush cup.
  drawTray(ctx, imgs.tray)
  const puddle = g.puddleSpread.value
  if (puddle > 0.01) drawWinePuddle(ctx, CUP_PUDDLE.x, CUP_PUDDLE.y, puddle, time)
  let cupLift = 0
  let cupTilt = 0
  if (g.stage === 'ritual' && g.step === 'extinguish' && g.extinguish) {
    const e = time - g.extinguish.t0
    if (e < 0.8) {
      const p = clamp(e / 0.7, 0, 1)
      cupLift = Math.sin(p * Math.PI) * 34
      cupTilt = Math.sin(p * Math.PI) * -0.17
    }
  }
  drawCupWithLiquid(ctx, imgs.cup, CUP_ON_TRAY.x, CUP_ON_TRAY.y, CUP_DRAW_H, {
    liquid: g.cupLiquid.value,
    lift: cupLift,
    tilt: cupTilt,
  })

  // Empty spice slot cue.
  if (g.stage === 'prepare' && g.slots.spices === null) {
    drawSpiceSlotCue(ctx, time, g.drag?.kind === 'item')
  }

  // Placed tray items.
  const customCandle =
    g.stage === 'ritual' && g.step === 'extinguish' && g.extinguish !== null
  for (const it of g.items) {
    if (!it.placed) continue
    if (it.pos.y.value > 940) continue
    if (it.id === 'braided-candle') {
      if (customCandle) continue
      softShadow(ctx, it.pos.x.value, it.pos.y.value + CANDLE_DRAW_H * 0.46, 42, 9, 0.22)
      drawCandleWithFlames(
        ctx,
        imgs['braided-candle'],
        it.pos.x.value,
        it.pos.y.value,
        it.rot.value,
        time,
        g.lightMix.value,
        CANDLE_DRAW_H,
      )
    } else {
      softShadow(
        ctx,
        it.pos.x.value,
        it.pos.y.value + ITEMS[it.id].trayH * 0.42,
        ITEMS[it.id].trayH * 0.28,
        8,
        0.22,
      )
      drawPlacedItemSprite(
        ctx,
        imgs[it.id],
        it.id,
        it.pos.x.value,
        it.pos.y.value,
        it.rot.value,
        it.scale.value,
        it.alpha.value,
      )
    }
  }

  // Foreground preparation ledge and its shelf items.
  if (g.shelfAlpha.value > 0.01 && g.stage !== 'stars') {
    drawShelfLedge(ctx, g.shelfAlpha.value)
  }
  for (const it of g.items) {
    if (it.placed || it.alpha.value <= 0.01) continue
    const y = it.pos.y.value
    if (y > 980) continue
    const def = ITEMS[it.id]
    const img = imgs[it.id]
    if (!img) continue
    const s = it.scale.value
    if (y < 720) {
      softShadow(
        ctx,
        it.pos.x.value,
        Math.min(SHELF_Y + 3, y + def.shelfH * 0.5 * s - 2),
        def.shelfH * 0.3 * s,
        8,
        0.24 * it.alpha.value * clamp(g.shelfAlpha.value, 0, 1),
      )
    }
    drawSprite(ctx, img, it.pos.x.value, y, {
      h: def.shelfH,
      rot: it.rot.value,
      scaleX: s,
      scaleY: s,
      alpha: it.alpha.value,
    })
  }

  // Ruby pouring stream from the tilted bottle into the cup.
  if (g.stage === 'ritual' && g.step === 'pour' && g.streamAlpha.value > 0.02) {
    const bottle = findItem(g, 'grape-bottle')
    if (bottle) {
      const from = bottleNeckPoint(
        bottle.pos.x.value,
        bottle.pos.y.value,
        bottle.rot.value,
        ITEMS['grape-bottle'].trayH,
      )
      const to = { x: CUP_ON_TRAY.x, y: CUP_ON_TRAY.y + CUP_RIM_Y_OFFSET }
      drawPourStream(ctx, from, to, time, clamp(g.streamAlpha.value, 0, 1))
    }
  }

  // Besamim scent ribbons.
  if (g.besamim) {
    const p = clamp((time - g.besamim.t0) / BESAMIM_SECONDS, 0, 1)
    drawBesamimRibbons(ctx, SLOTS.spices.x, SLOTS.spices.y - 26, p, time)
  }

  // Extinguish choreography candle + pearly steam.
  if (g.extinguish) {
    const a = g.extinguish
    if (customCandle) {
      const pose = extinguishPose(g, time)
      softShadow(ctx, pose.x, pose.y + CANDLE_DRAW_H * 0.42, 40, 9, 0.2)
      drawCandleWithFlames(
        ctx,
        imgs['braided-candle'],
        pose.x,
        pose.y,
        pose.rot,
        time,
        pose.flame,
        CANDLE_DRAW_H,
      )
    }
    const steamP = clamp((time - (a.t0 + 0.9)) / 1.9, 0, 1)
    if (steamP > 0 && steamP < 1) {
      drawSteamRibbons(ctx, CUP_PUDDLE.x - 4, CUP_PUDDLE.y - 6, steamP, time)
    }
  }

  // Cupped hands inspecting the flame.
  if (g.handsAlpha.value > 0.02) {
    const hc = handsCenter(g)
    const alpha = clamp(g.handsAlpha.value, 0, 1)
    const near = clamp(g.handsNear.value, 0, 1)
    drawSpriteGlow(
      ctx,
      hc.x + 50,
      hc.y - 40,
      70 + 60 * near,
      'gold',
      (0.14 + 0.34 * near) * alpha,
    )
    if (imgs.hands) {
      drawSprite(ctx, imgs.hands, hc.x, hc.y, { w: HANDS_DRAW_W, alpha })
    }
  }

  // Matchbox and struck match.
  if (g.matchboxAlpha.value > 0.01) {
    ctx.save()
    ctx.globalAlpha = clamp(g.matchboxAlpha.value, 0, 1)
    drawMatchbox(ctx, imgs.matchbox, g.matchboxPos.x.value, g.matchboxPos.y.value, time)
    ctx.restore()
  }
  if (g.matchPull && g.stage === 'ritual' && g.step === 'light') {
    drawMatchStick(ctx, g.matchPull.x, g.matchPull.y, time, true)
  }
  if (g.matchArc && g.stage === 'ritual' && g.step === 'light') {
    const u = clamp((time - g.matchArc.t0) / 0.55, 0, 1)
    const wick = candleWickPoint(CANDLE_SLOT_POS.x, CANDLE_SLOT_POS.y, 0)
    const x0 = g.matchArc.fromX
    const y0 = g.matchArc.fromY
    const cx = (x0 + wick.x) / 2
    const cy = Math.min(y0, wick.y) - 86
    const inv = 1 - u
    const mx = inv * inv * x0 + 2 * inv * u * cx + u * u * wick.x
    const my = inv * inv * y0 + 2 * inv * u * cy + u * u * wick.y
    drawMatchStick(ctx, mx, my, time, true)
  }

  // Themed rejection effects.
  for (const fx of g.stinkFx) {
    drawStinkRibbons(ctx, fx.x, fx.y, (time - fx.t0) / STINK_LIFE)
  }
  for (const fx of g.flashFx) {
    drawElectricFlash(ctx, fx.x, fx.y, fx.angle, (time - fx.t0) / FLASH_LIFE)
  }
  for (const fx of g.wickHints) {
    drawSingleWickFlare(ctx, fx.x, fx.y, time, (time - fx.t0) / WICK_HINT_LIFE)
  }

  // Active-step golden halo (only the next target glows).
  if (g.stage === 'ritual') {
    const flare = time < g.haloFlareUntil ? clamp(1 - (time - g.haloFlareAt) / 0.7, 0, 1) : 0
    if (g.step === 'light') {
      if (!g.matchPull && !g.matchArc) {
        drawGoldenHalo(
          ctx,
          g.matchboxPos.x.value,
          g.matchboxPos.y.value,
          68,
          46,
          time,
          { flare },
        )
      } else {
        const wick = candleWickPoint(CANDLE_SLOT_POS.x, CANDLE_SLOT_POS.y, 0)
        drawGoldenHalo(ctx, wick.x, wick.y, 54, 46, time, { flare })
      }
    } else if (g.step === 'pour') {
      drawGoldenHalo(ctx, CUP_ON_TRAY.x, CUP_ON_TRAY.y - 16, 74, 64, time, { flare })
    } else if (g.step === 'besamim') {
      const spice = findItem(g, 'spice-tower') ?? findItem(g, 'mint-cinnamon')
      drawGoldenHalo(
        ctx,
        spice ? spice.pos.x.value : SLOTS.spices.x,
        (spice ? spice.pos.y.value : SLOTS.spices.y) - 4,
        76,
        86,
        time,
        { flare },
      )
    } else if (g.step === 'flame') {
      const hc = handsCenter(g)
      drawGoldenHalo(ctx, hc.x, hc.y - 6, 114, 86, time, {
        flare,
        alpha: clamp(g.handsAlpha.value, 0, 1),
      })
    } else if (g.step === 'extinguish' && !g.extinguish) {
      drawGoldenHalo(ctx, CANDLE_SLOT_POS.x, CANDLE_SLOT_POS.y - 10, 62, 104, time, { flare })
      drawGoldenHalo(ctx, CUP_PUDDLE.x, CUP_PUDDLE.y, 92, 38, time, { flare })
    }
  }

  // Particles and feedback bursts on top.
  g.particles.draw(ctx, time)
  for (const b of g.bursts) {
    drawFeedbackBurst(ctx, b.x, b.y, b.kind, (time - b.t0) / BURST_LIFE)
  }
}

/* ------------------------------------------------------------- HUD pips */

function PipStar({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path
        d="M12 2.6l2.8 5.9 6.4.9-4.6 4.5 1.1 6.4L12 17.3 6.3 20.3l1.1-6.4L2.8 9.4l6.4-.9z"
        fill={filled ? '#ffcf4a' : 'none'}
        stroke={filled ? '#c2801a' : 'currentColor'}
        strokeOpacity={filled ? 1 : 0.42}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function PipFlame({ state }: { state: 'done' | 'active' | 'todo' }) {
  const fill = state === 'todo' ? 'none' : state === 'active' ? '#ffb61e' : '#ffd45a'
  return (
    <svg
      viewBox="0 0 14 18"
      className={`h-4 w-3.5 ${state === 'active' ? 'animate-pulse' : ''}`}
      aria-hidden="true"
    >
      <path
        d="M7 1.4c2.4 3 3.8 5.4 2.9 7.9-.6 1.7-2 2.6-2.9 2.9-1-.3-2.3-1.2-2.9-2.9C3.2 6.8 4.6 4.4 7 1.4z"
        fill={fill}
        stroke={state === 'todo' ? 'currentColor' : 'none'}
        strokeOpacity="0.4"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <rect
        x="5.4"
        y="11.8"
        width="3.2"
        height="4.8"
        rx="1"
        fill={state === 'todo' ? 'none' : '#f6e7b8'}
        stroke={state === 'todo' ? 'currentColor' : 'none'}
        strokeOpacity="0.32"
        strokeWidth="1.1"
      />
    </svg>
  )
}

function HavdalahPips({
  stage,
  stars,
  slots,
  ritual,
  dark,
}: {
  stage: HavdalahStage
  stars: number
  slots: number
  ritual: number
  dark: boolean
}) {
  const tone = dark
    ? 'border-amber-200/35 bg-[#181420]/75 text-amber-50 shadow-[0_6px_18px_rgba(0,0,0,0.4)]'
    : 'border-amber-300/70 bg-[#fff9ee]/90 text-amber-950 shadow-[0_6px_18px_rgba(120,72,18,0.18)]'
  const key =
    stage === 'stars'
      ? `stars-${stars}`
      : stage === 'prepare'
        ? `prepare-${slots}`
        : stage === 'ritual'
          ? `ritual-${ritual}`
          : 'finale'
  const label =
    stage === 'stars'
      ? `${stars} of 3 stars found`
      : stage === 'prepare'
        ? `${slots} of 3 tray items placed`
        : stage === 'ritual'
          ? `Ritual step ${Math.min(5, ritual + 1)} of 5`
          : 'Havdalah complete'
  const dotActive =
    dark
      ? 'border-amber-300 bg-amber-300 shadow-[0_0_8px_rgba(252,211,77,0.85)]'
      : 'border-amber-600 bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.55)]'
  const dotIdle = dark ? 'border-amber-200/30 bg-transparent' : 'border-amber-900/25 bg-transparent'

  return (
    <div
      key={key}
      className={`hud-badge-bump flex items-center gap-1.5 rounded-full border px-3 py-1.5 backdrop-blur-md ${tone}`}
      role="img"
      aria-label={label}
    >
      {stage === 'stars' &&
        Array.from({ length: STAR_COUNT }, (_, i) => (
          <PipStar key={i} filled={i < stars} />
        ))}
      {stage === 'prepare' &&
        Array.from({ length: 3 }, (_, i) => (
          <span
            key={i}
            className={`h-2.5 w-2.5 rounded-full border ${i < slots ? dotActive : dotIdle}`}
          />
        ))}
      {(stage === 'ritual' || stage === 'finale') &&
        Array.from({ length: 5 }, (_, i) => {
          const state: 'done' | 'active' | 'todo' =
            stage === 'finale' || i < ritual ? 'done' : i === ritual ? 'active' : 'todo'
          return <PipFlame key={i} state={state} />
        })}
    </div>
  )
}

/* ----------------------------------------------------------- Main component */

export default function HavdalahGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { viewportRef, getCachedRect } = useViewport(canvasRef)
  const { images, ready } = useImageMap(SOURCES)
  const imagesRef = useRef(images)
  imagesRef.current = images

  const [muted, setMutedState] = useState(() => isSoundMuted())
  const [stageUI, setStageUI] = useState<HavdalahStage>('stars')
  const [darkUI, setDarkUI] = useState(false)
  const [wonUI, setWonUI] = useState(false)
  const [status, setStatus] = useState(INITIAL_STATUS)
  const [starCount, setStarCount] = useState(0)
  const [slotCount, setSlotCount] = useState(0)
  const [ritualIdx, setRitualIdx] = useState(0)

  const bridgeRef = useRef<UiBridge>({
    setStatus,
    setStage: setStageUI,
    setDark: setDarkUI,
    setWon: setWonUI,
    setStarCount,
    setSlotCount,
    setRitualIdx,
  })
  const stateRef = useRef<Game | null>(null)
  if (!stateRef.current) stateRef.current = createInitialGame(bridgeRef.current)

  const toggleMute = useCallback(() => {
    const next = !isSoundMuted()
    setMuted(next)
    setMutedState(next)
  }, [])

  const restart = useCallback(() => {
    stopHavdalahSounds()
    stateRef.current = createInitialGame(bridgeRef.current)
    setStageUI('stars')
    setDarkUI(false)
    setWonUI(false)
    setStarCount(0)
    setSlotCount(0)
    setRitualIdx(0)
    setStatus(INITIAL_STATUS)
  }, [])

  useEffect(() => {
    return () => {
      stopHavdalahSounds()
    }
  }, [])

  // Pointer input.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    return attachCanvasPointer(canvas, () => viewportRef.current, getCachedRect, {
      dragThresholdPx: 8,
      onDown: (pt) => {
        const g = stateRef.current
        if (!g) return
        handleDown(g, pt)
        if (g.drag) canvas.style.cursor = 'grabbing'
      },
      onMove: (pt) => {
        const g = stateRef.current
        if (!g) return
        g.pointer = pt
      },
      onUp: (pt, moved) => {
        const g = stateRef.current
        if (!g) return
        handleUp(g, pt, moved)
        canvas.style.cursor = 'default'
      },
      onHoverMove: (pt) => {
        const g = stateRef.current
        if (!g) return
        if (g.stage === 'stars') {
          let hot = false
          for (let i = 0; i < STAR_COUNT; i++) {
            if (
              !g.found[i] &&
              Math.hypot(pt.x - STAR_POSITIONS[i].x, pt.y - STAR_POSITIONS[i].y) <=
                STAR_HIT_RADIUS
            ) {
              hot = true
              break
            }
          }
          canvas.style.cursor = hot ? 'pointer' : 'default'
        } else if (g.stage === 'prepare') {
          canvas.style.cursor = pickShelfItem(g, pt) ? 'grab' : 'default'
        } else {
          canvas.style.cursor = 'default'
        }
      },
      onCancel: () => {
        const g = stateRef.current
        if (g) handleCancel(g)
        canvas.style.cursor = 'default'
      },
    })
  }, [getCachedRect, viewportRef])

  // Main animation loop.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) return
    let raf = 0
    let last = performance.now()

    const frame = (now: number) => {
      if (document.hidden) return
      raf = requestAnimationFrame(frame)
      const g = stateRef.current
      if (!g) return

      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000))
      last = now
      g.time += dt
      const time = g.time

      // --- stage logic & animation targets ---
      if (g.stage === 'prepare') {
        for (const it of g.items) {
          if (it.placed || it.vanished || it.born) continue
          if (time >= it.bornAt) {
            it.born = true
            it.pos.x.target = it.home.x
            it.pos.y.target = it.home.y
            it.scale.target = 1
          }
        }
      }

      if (g.stage === 'ritual') {
        if (g.step === 'light') {
          if (g.drag?.kind === 'match' && g.matchPull) {
            g.matchPull.x = g.pointer.x
            g.matchPull.y = g.pointer.y
            const wick = candleWickPoint(CANDLE_SLOT_POS.x, CANDLE_SLOT_POS.y, 0)
            if (
              Math.hypot(g.pointer.x - wick.x, g.pointer.y - wick.y) <=
              CANDLE_WICK_HIT_RADIUS
            ) {
              igniteCandle(g)
            }
          }
          if (g.step === 'light' && g.matchArc && time - g.matchArc.t0 >= 0.55) {
            igniteCandle(g)
          }
        } else if (g.step === 'pour') {
          const holding = g.pourHold && time - g.pourHoldStartT > 0.12
          g.streamAlpha.target = holding || time < g.pourBurstUntil ? 1 : 0
          if (holding) {
            g.pourLevel = clamp(g.pourLevel + dt * 0.55, 0, 1)
            if (g.pourLevel < 1 && time >= g.pourNextTickAt) {
              sfx.winePourTick(g.pourLevel)
              g.pourNextTickAt = time + 0.2
            }
          }
          g.cupLiquid.target = g.pourLevel
          if (g.pourLevel >= 1) completePour(g)
        } else if (g.step === 'besamim' && g.besamim) {
          const a = g.besamim
          const e = time - a.t0
          const p = clamp(e / BESAMIM_SECONDS, 0, 1)
          const lift =
            Math.sin(Math.min(1, e / 0.32) * Math.PI * 0.5) * 26 * (1 - smoothstep(0.72, 1, p))
          const sway = Math.sin(e * 8.5) * 0.12 * (1 - smoothstep(0.72, 1, p))
          const spice = findItem(g, 'spice-tower') ?? findItem(g, 'mint-cinnamon')
          if (spice) {
            spice.pos.x.stiffness = 240
            spice.pos.y.stiffness = 240
            spice.pos.x.damping = 22
            spice.pos.y.damping = 22
            spice.rot.stiffness = 160
            spice.rot.damping = 14
            spice.pos.x.target = spice.home.x + Math.sin(e * 7.2) * 5 * (1 - smoothstep(0.7, 1, p))
            spice.pos.y.target = spice.home.y - lift
            spice.rot.target = sway
          }
          while (time >= a.nextEmit && p < 0.88) {
            a.nextEmit += 0.055
            spawnBesamimParticle(g)
          }
          if (p >= 1) {
            if (spice) {
              spice.pos.x.stiffness = 260
              spice.pos.y.stiffness = 260
              spice.pos.x.damping = 20
              spice.pos.y.damping = 20
              spice.pos.x.target = spice.home.x
              spice.pos.y.target = spice.home.y
              spice.rot.target = 0
            }
            g.besamim = null
            addBurst(g, SLOTS.spices.x, SLOTS.spices.y - 46, 'good')
            spawnSparkles(
              g,
              SLOTS.spices.x,
              SLOTS.spices.y - 40,
              14,
              ['#ffe27a', '#8ef0c0', '#fff6cf'],
              140,
            )
            setStep(g, 'flame')
          }
        } else if (g.step === 'flame' && g.flameInspect) {
          const a = g.flameInspect
          const e = time - a.t0
          g.handsNear.target = e < 1.6 ? 1 : 0
          if (e >= 0.55 && !a.burstDone) {
            a.burstDone = true
            addBurst(g, 724, 486, 'good')
            spawnSparkles(g, 722, 480, 16, ['#fff6cf', '#ffe27a', '#fffbe8'], 120)
          }
          if (e < 1.6 && time >= a.nextSparkAt) {
            a.nextSparkAt = time + 0.06
            const f = handsCenter(g)
            g.particles.spawn({
              kind: 'sparkle',
              x: f.x + 46 + (Math.random() - 0.5) * 54,
              y: f.y - 34 + (Math.random() - 0.5) * 42,
              vx: (Math.random() - 0.5) * 22,
              vy: -18 - Math.random() * 28,
              size: 2.4 + Math.random() * 3,
              rot: Math.random() * Math.PI,
              vrot: (Math.random() - 0.5) * 3,
              life: 0.55 + Math.random() * 0.45,
              color: Math.random() < 0.5 ? '#fffbe8' : '#ffe27a',
              alpha: 0.95,
            })
          }
          if (e >= 1.6 && !a.lowered) {
            a.lowered = true
            g.handsPos.x.target = HANDS_REST.x
            g.handsPos.y.target = HANDS_HIDDEN_Y
            g.handsAlpha.target = 0
            g.handsNear.target = 0
          }
          if (e >= 1.95 && !a.advanced) {
            a.advanced = true
            g.flameInspect = null
            setStep(g, 'extinguish')
          }
        } else if (g.step === 'extinguish' && g.extinguish) {
          const a = g.extinguish
          const e = time - a.t0
          if (!a.sipDone && e >= 0.55) {
            a.sipDone = true
            g.cupLiquid.target = 0.78
          }
          if (!a.extinguished && e >= 0.92) {
            a.extinguished = true
            g.lightMix.target = 0
            sfx.candleExtinguish()
          }
          if (!a.burstDone && e >= 1.02) {
            a.burstDone = true
            addBurst(g, CUP_PUDDLE.x - 14, CUP_PUDDLE.y - 22, 'good')
            spawnSparkles(
              g,
              CUP_PUDDLE.x,
              CUP_PUDDLE.y - 20,
              18,
              ['#fffbe6', '#ffe27a', '#fff2d0'],
              170,
            )
            spawnSmokePuffs(g, CUP_PUDDLE.x, CUP_PUDDLE.y - 16)
          }
          if (!a.finaleDone && e >= 1.9) {
            a.finaleDone = true
            const candle = findItem(g, 'braided-candle')
            if (candle) {
              candle.pos.snap(CANDLE_SLOT_POS.x, CANDLE_SLOT_POS.y)
              candle.rot.snap(0)
            }
            enterFinale(g)
          }
        }
      }

      if (g.stage === 'finale') {
        const t = g.time
        if (!g.shooting && t >= g.nextShootingAt) {
          g.shooting = {
            t0: t,
            x0: 160 + Math.random() * 900,
            y0: 40 + Math.random() * 70,
            vx: 300 + Math.random() * 120,
            vy: 80 + Math.random() * 50,
          }
          g.nextShootingAt = t + 1.8 + Math.random() * 1.8
        }
        if (g.shooting && t - g.shooting.t0 > 0.9) g.shooting = null
        if (t >= g.nextFireflyAt) {
          g.nextFireflyAt = t + 0.12 + Math.random() * 0.16
          g.particles.spawn({
            kind: 'firefly',
            x: 40 + Math.random() * 1200,
            y: 260 + Math.random() * 290,
            vx: (Math.random() - 0.5) * 18,
            vy: -8 - Math.random() * 14,
            size: 2.2 + Math.random() * 2.2,
            life: 4 + Math.random() * 3,
            color: '#ffe57f',
            alpha: 0.95,
          })
          if (Math.random() < 0.35) {
            g.particles.spawn({
              kind: 'sparkle',
              x: 80 + Math.random() * 1120,
              y: 220 + Math.random() * 260,
              vx: (Math.random() - 0.5) * 6,
              vy: -4 - Math.random() * 6,
              size: 2.5 + Math.random() * 2.5,
              rot: Math.random() * 3,
              vrot: 0.6,
              life: 2.4 + Math.random() * 1.4,
              color: '#fff0b0',
              alpha: 0.8,
            })
          }
        }
      }

      // --- drag targets ---
      if (g.drag?.kind === 'item') {
        const it = findItem(g, g.drag.id)
        if (it) {
          it.pos.x.target = clamp(g.pointer.x + g.drag.offsetX, 30, 1250)
          it.pos.y.target = clamp(g.pointer.y + g.drag.offsetY, 120, 700)
        }
      } else if (g.drag?.kind === 'candle') {
        const c = findItem(g, 'braided-candle')
        if (c) {
          const tx = clamp(g.pointer.x + g.drag.offsetX, 50, 1230)
          const ty = clamp(g.pointer.y + g.drag.offsetY, 130, 660)
          c.pos.x.target = tx
          c.pos.y.target = ty
          c.rot.target = clamp((tx - CANDLE_SLOT_POS.x) / 300, -1, 1) * 0.45
        }
      }

      // --- springs ---
      g.night.step(dt)
      g.lanternMix.step(dt)
      const isDark = clamp(g.night.value, 0, 1) > 0.5
      if (isDark !== g.dark) {
        g.dark = isDark
        g.ui.setDark(isDark)
      }
      g.cupLiquid.step(dt)
      g.puddleSpread.step(dt)
      g.shelfAlpha.step(dt)
      g.lightMix.step(dt)
      g.streamAlpha.step(dt)
      g.matchboxPos.step(dt)
      g.matchboxAlpha.step(dt)
      g.handsPos.step(dt)
      g.handsNear.step(dt)
      g.handsAlpha.step(dt)
      for (const it of g.items) {
        it.pos.step(dt)
        it.scale.step(dt)
        it.rot.step(dt)
        it.alpha.step(dt)
      }

      compactTimed(g.bursts, time, BURST_LIFE)
      compactTimed(g.wickHints, time, WICK_HINT_LIFE)
      compactTimed(g.stinkFx, time, STINK_LIFE)
      compactTimed(g.flashFx, time, FLASH_LIFE)
      g.particles.update(dt)

      // --- draw ---
      setupCanvas(canvas, ctx, viewportRef.current)
      renderGame(ctx, g, imagesRef.current, viewportRef.current.worldBounds, time)
    }

    const onVisibility = () => {
      cancelAnimationFrame(raf)
      if (document.hidden) return
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }

    document.addEventListener('visibilitychange', onVisibility)
    if (!document.hidden) raf = requestAnimationFrame(frame)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      cancelAnimationFrame(raf)
    }
  }, [viewportRef])

  return (
    <div
      className="fixed inset-0 overflow-hidden bg-[#14111c]"
      style={{ opacity: ready ? 1 : 0.94 }}
    >
      <canvas ref={canvasRef} aria-hidden="true" className="game-canvas-surface" />
      <GameHud
        tone={darkUI ? 'dark' : 'light'}
        muted={muted}
        onToggleMute={toggleMute}
        onRestart={restart}
        won={wonUI}
        leftSlot={
          <HavdalahPips
            stage={stageUI}
            stars={starCount}
            slots={slotCount}
            ritual={ritualIdx}
            dark={darkUI}
          />
        }
        statusMessage={status}
      />
    </div>
  )
}
