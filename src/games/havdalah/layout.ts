/**
 * Make Havdalah — pure layout, geometry and rules (no canvas, no React).
 * All coordinates live in the shared 1280x720 logical world.
 */

export interface Pt {
  x: number
  y: number
}

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export type HavdalahStage = 'stars' | 'prepare' | 'ritual' | 'finale'

export type HavdalahItemId =
  | 'grape-bottle'
  | 'water-pitcher'
  | 'spice-tower'
  | 'mint-cinnamon'
  | 'onion'
  | 'braided-candle'
  | 'single-candle'
  | 'flashlight'

export type TraySlotId = 'cup' | 'spices' | 'candle'
export type ItemRole = 'drink' | 'spices' | 'candle'
export type RejectKind = 'water' | 'stinky' | 'single-wick' | 'electric'
export type RitualStep = 'light' | 'pour' | 'besamim' | 'flame' | 'extinguish'

export interface HavdalahItemDef {
  id: HavdalahItemId
  /** Screen-reader / status label. */
  label: string
  role: ItemRole
  kosher: boolean
  reject?: RejectKind
  /** Sprite height while resting on the preparation shelf. */
  shelfH: number
  /** Sprite height once snapped onto the silver tray. */
  trayH: number
  hitRadius: number
}

export const ITEM_IDS: readonly HavdalahItemId[] = [
  'grape-bottle',
  'water-pitcher',
  'spice-tower',
  'mint-cinnamon',
  'onion',
  'braided-candle',
  'single-candle',
  'flashlight',
]

export const ITEMS: Record<HavdalahItemId, HavdalahItemDef> = {
  'grape-bottle': {
    id: 'grape-bottle',
    label: 'grape bottle',
    role: 'drink',
    kosher: true,
    shelfH: 126,
    trayH: 128,
    hitRadius: 46,
  },
  'water-pitcher': {
    id: 'water-pitcher',
    label: 'water pitcher',
    role: 'drink',
    kosher: false,
    reject: 'water',
    shelfH: 118,
    trayH: 118,
    hitRadius: 52,
  },
  'spice-tower': {
    id: 'spice-tower',
    label: 'spice tower',
    role: 'spices',
    kosher: true,
    shelfH: 154,
    trayH: 148,
    hitRadius: 54,
  },
  'mint-cinnamon': {
    id: 'mint-cinnamon',
    label: 'mint and cinnamon',
    role: 'spices',
    kosher: true,
    shelfH: 96,
    trayH: 102,
    hitRadius: 72,
  },
  onion: {
    id: 'onion',
    label: 'onion',
    role: 'spices',
    kosher: false,
    reject: 'stinky',
    shelfH: 96,
    trayH: 100,
    hitRadius: 72,
  },
  'braided-candle': {
    id: 'braided-candle',
    label: 'braided candle',
    role: 'candle',
    kosher: true,
    shelfH: 158,
    trayH: 170,
    hitRadius: 52,
  },
  'single-candle': {
    id: 'single-candle',
    label: 'single-wick candle',
    role: 'candle',
    kosher: false,
    reject: 'single-wick',
    shelfH: 112,
    trayH: 112,
    hitRadius: 62,
  },
  flashlight: {
    id: 'flashlight',
    label: 'flashlight',
    role: 'candle',
    kosher: false,
    reject: 'electric',
    shelfH: 88,
    trayH: 88,
    hitRadius: 68,
  },
}

export const KOSHER_IDS: readonly HavdalahItemId[] = [
  'grape-bottle',
  'spice-tower',
  'mint-cinnamon',
  'braided-candle',
]

/* ------------------------------------------------------------------ Stars */

export const STAR_POSITIONS: readonly Pt[] = [
  { x: 390, y: 134 },
  { x: 640, y: 96 },
  { x: 890, y: 146 },
]
export const STAR_HIT_RADIUS = 56
export const STAR_COUNT = 3
/** Night overlay alpha after 0, 1, 2, 3 stars have been found. */
export const STAR_NIGHT_MIX: readonly number[] = [0.06, 0.32, 0.62, 0.9]
export const FINALE_NIGHT_MIX = 1
export const TABLE_HINT_ZONE: Rect = { x: 140, y: 390, w: 1000, h: 310 }

/* ------------------------------------------------------------------- Tray */

export const TRAY_CENTER: Pt = { x: 640, y: 526 }
export const TRAY_DRAW_W = 490
export const TRAY_DRAW_H = (TRAY_DRAW_W * 298) / 640
export const TRAY_ZONE: Rect = { x: 336, y: 342, w: 608, h: 208 }

export const CUP_ON_TRAY: Pt = { x: 512, y: 496 }
export const CUP_DRAW_H = 138

export const SLOTS: Record<TraySlotId, Pt> = {
  cup: { x: 512, y: 496 },
  spices: { x: 642, y: 504 },
  candle: { x: 772, y: 496 },
}
export const SLOT_ORDER: readonly TraySlotId[] = ['cup', 'spices', 'candle']
export const SLOT_DROP_RADIUS = 98

/** Final resting sprite centers once a kosher item snaps onto its tray slot. */
export const ITEM_SNAP_POSITIONS: Partial<Record<HavdalahItemId, Pt>> = {
  'grape-bottle': { x: 446, y: 499 },
  'spice-tower': { x: 642, y: 504 },
  'mint-cinnamon': { x: 642, y: 504 },
  'braided-candle': { x: 772, y: 496 },
}

export type TrayDropResult =
  | { outcome: 'outside' }
  | { outcome: 'place'; slot: TraySlotId }
  | { outcome: 'hint'; reason: 'wrong-slot' | 'slot-filled' | 'single-wick' }
  | { outcome: 'bad'; reason: 'water' | 'stinky' | 'electric' }

export const EMPTY_SLOTS: Readonly<Record<TraySlotId, HavdalahItemId | null>> = {
  cup: null,
  spices: null,
  candle: null,
}

export function emptySlots(): Record<TraySlotId, HavdalahItemId | null> {
  return { cup: null, spices: null, candle: null }
}

export function slotForRole(role: ItemRole): TraySlotId {
  if (role === 'drink') return 'cup'
  if (role === 'spices') return 'spices'
  return 'candle'
}

export function filledSlotCount(slots: Record<TraySlotId, HavdalahItemId | null>): number {
  let n = 0
  for (const id of SLOT_ORDER) {
    if (slots[id]) n++
  }
  return n
}

export function inRect(x: number, y: number, r: Rect): boolean {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h
}

export function pointInTray(x: number, y: number): boolean {
  // The drop zone covers the tray's dish area only, well above the foreground
  // shelf strip (y >= 573) so nudging a shelf item never counts as a drop.
  return inRect(x, y, TRAY_ZONE)
}

/**
 * Stage 2 drop grading.
 * - outside the tray / away from slots: quiet spring home, no error burst.
 * - single-wick candle: amber hint (glowing ring on its wick in the game).
 * - water / onion / flashlight: red "bad" with a themed effect.
 * - kosher items: matching empty slot snaps; anything else on the tray hints.
 */
export function evaluateTrayDrop(
  itemId: HavdalahItemId,
  x: number,
  y: number,
  slots: Record<TraySlotId, HavdalahItemId | null>,
): TrayDropResult {
  if (!pointInTray(x, y)) return { outcome: 'outside' }
  const def = ITEMS[itemId]

  if (def.reject === 'single-wick') return { outcome: 'hint', reason: 'single-wick' }
  if (def.reject === 'water' || def.reject === 'stinky' || def.reject === 'electric') {
    return { outcome: 'bad', reason: def.reject }
  }

  const slot = slotForRole(def.role)
  const target = SLOTS[slot]
  const nearTarget = Math.hypot(x - target.x, y - target.y) <= SLOT_DROP_RADIUS
  if (nearTarget) {
    if (slots[slot] === null) return { outcome: 'place', slot }
    return { outcome: 'hint', reason: 'slot-filled' }
  }
  return { outcome: 'hint', reason: 'wrong-slot' }
}

/* ------------------------------------------------------------------ Shelf */

export const SHELF_Y = 652
export const SHELF_LEFT_X = 138
export const SHELF_RIGHT_X = 1142
export const SHELF_LEDGE: Rect = { x: 72, y: 650, w: 1136, h: 27 }
export const SHELF_FALL_TARGET_Y = 830

export function shelfSlotX(index: number): number {
  const t = index / Math.max(1, ITEM_IDS.length - 1)
  return SHELF_LEFT_X + (SHELF_RIGHT_X - SHELF_LEFT_X) * t
}

export function shelfHomeCenter(id: HavdalahItemId, index: number): Pt {
  return { x: shelfSlotX(index), y: SHELF_Y - ITEMS[id].shelfH * 0.5 }
}

/** Fresh random shelf order for every run / restart. */
export function shuffledShelfOrder(): HavdalahItemId[] {
  const out = [...ITEM_IDS]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = out[i]
    out[i] = out[j]
    out[j] = tmp
  }
  return out
}

export function isNonKosherSpiceOther(
  placed: HavdalahItemId,
  other: HavdalahItemId,
): boolean {
  if (placed === other) return false
  const a = ITEMS[placed]
  const b = ITEMS[other]
  return (
    a.role === 'spices' &&
    a.kosher &&
    b.role === 'spices' &&
    b.kosher &&
    placed !== other
  )
}

/* ---------------------------------------------------------------- Ritual */

export const RITUAL_STEPS: readonly RitualStep[] = [
  'light',
  'pour',
  'besamim',
  'flame',
  'extinguish',
]

export function ritualStepIndex(step: RitualStep): number {
  return RITUAL_STEPS.indexOf(step)
}

export function nextRitualStep(step: RitualStep): RitualStep | null {
  const i = ritualStepIndex(step)
  return i >= 0 && i < RITUAL_STEPS.length - 1 ? RITUAL_STEPS[i + 1] : null
}

export const NIGHT_MIX_FOR_STARS = (found: number): number =>
  STAR_NIGHT_MIX[Math.max(0, Math.min(STAR_COUNT, Math.round(found)))]

/* ----------------------------------------------------------- Stage 3 poses */

export const LANTERNS: readonly Pt[] = [
  { x: 118, y: 174 },
  { x: 1157, y: 164 },
]

export const MATCHBOX_REST: Pt = { x: 1045, y: 562 }
export const MATCHBOX_DRAW_W = 106
export const MATCHBOX_DRAW_H = (MATCHBOX_DRAW_W * 276) / 439
export const MATCHBOX_HIT_RADIUS = 66

export const CANDLE_SLOT_POS: Pt = { x: 772, y: 496 }
export const CANDLE_DRAW_H = 170
/** Wick cluster local height fraction from sprite center. */
export const CANDLE_WICK_FRAC = -0.466
export const CANDLE_WICK_HIT_RADIUS = 98

export const POUR_HOVER_POSE = { x: 430, y: 372, rot: 1.98 }
export const POUR_HIT_ZONE: Rect = { x: 356, y: 315, w: 265, h: 325 }
export const CUP_STREAM_START_FRAC = -0.44
export const CUP_RIM_Y_OFFSET = -CUP_DRAW_H * 0.405
export const CUP_LIQUID_BOTTOM_FRAC = 0.535

export const BESAMIM_HIT_RADIUS = 106

export const HANDS_DRAW_W = 236
export const HANDS_DRAW_H = (HANDS_DRAW_W * 416) / 480
export const HANDS_REST: Pt = { x: 566, y: 574 }
export const HANDS_NEAR: Pt = { x: 660, y: 520 }
export const HANDS_HIDDEN_Y = 884
export const HANDS_HIT_RADIUS = 138
export const FLAME_TARGET: Pt = { x: 772, y: 408 }
export const FLAME_TARGET_HIT_RADIUS = 100

export const CUP_PUDDLE: Pt = { x: 512, y: 548 }
export const CUP_PUDDLE_HIT_RADIUS = 138
export const CANDLE_DIP_POSE = { x: 590, y: 550, rot: -1.48 }
export const CANDLE_HIT_RADIUS = 112

/** World position of the candle's wick cluster for a given pose. */
export function candleWickPoint(
  x: number,
  y: number,
  rot: number,
  drawH = CANDLE_DRAW_H,
): Pt {
  const ly = CANDLE_WICK_FRAC * drawH
  return {
    x: x - ly * Math.sin(rot),
    y: y + ly * Math.cos(rot),
  }
}

/** World position of the grape bottle's neck for a given pose. */
export function bottleNeckPoint(
  x: number,
  y: number,
  rot: number,
  drawH = ITEMS['grape-bottle'].trayH,
): Pt {
  const ly = CUP_STREAM_START_FRAC * drawH
  return {
    x: x - ly * Math.sin(rot),
    y: y + ly * Math.cos(rot),
  }
}
