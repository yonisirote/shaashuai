import { ITEM_BY_ID, SCHACH_ITEMS, WALL_ITEMS, type ItemId, type ItemRole, type RejectKind } from './items'

export const WORLD_W = 1280
export const WORLD_H = 720

export type SukkahStage = 'spot' | 'walls' | 'schach' | 'finale'
export type SlotKind = ItemRole
export type BuildSpotId = 'under-tree' | 'sunny-left' | 'sunny-right' | 'under-porch'

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface BuildSpot {
  id: BuildSpotId
  /** Center X of the sukkah ground pad. */
  cx: number
  /** Ground Y of the front posts. */
  groundY: number
  /** Kosher open-sky spot? */
  valid: boolean
  /** What overhead structure blocks the sky on invalid spots. */
  blocker?: 'tree' | 'porch'
  /** Y coordinate where the overhead obstruction blocks sky rays. */
  blockerY?: number
  /** Accessible label only. */
  label: string
}

/**
 * 4 courtyard spots for Step 1 (Pick where to build):
 * - 2 blocked spots: under the left olive tree & under the right wooden balcony/porch.
 * - 2 kosher open-sky spots: sunlit left-center meadow & sunlit right-center garden clearing.
 */
export const BUILD_SPOTS: readonly BuildSpot[] = [
  {
    id: 'under-tree',
    cx: 148,
    groundY: 544,
    valid: false,
    blocker: 'tree',
    blockerY: 272,
    label: 'Under the olive tree branches',
  },
  {
    id: 'sunny-left',
    cx: 355,
    groundY: 536,
    valid: true,
    label: 'Open sunny lawn on the left',
  },
  {
    id: 'sunny-right',
    cx: 545,
    groundY: 516,
    valid: true,
    label: 'Open sunny lawn by the garden wall',
  },
  {
    id: 'under-porch',
    cx: 855,
    groundY: 552,
    valid: false,
    blocker: 'porch',
    blockerY: 318,
    label: 'Under the wooden balcony roof',
  },
] as const

export const BUILD_SPOT_BY_ID: Readonly<Record<BuildSpotId, BuildSpot>> = Object.fromEntries(
  BUILD_SPOTS.map((s) => [s.id, s]),
) as Record<BuildSpotId, BuildSpot>

export interface SlotDef {
  id: string
  kind: SlotKind
  /** Generous drop zone. */
  hit: Rect
  /** Visual / feedback centre. */
  cx: number
  cy: number
}

export type Pt = [number, number]

export interface PavilionGeometry {
  cx: number
  groundY: number
  eaveY: number
  frontLeftX: number
  frontRightX: number
  backLeftX: number
  backRightX: number
  backTopY: number
  backBottomY: number
  bayW: number
  wallSlots: readonly SlotDef[]
  roofSlots: readonly SlotDef[]
  slots: readonly SlotDef[]
  wallQuads: Readonly<Record<string, Pt[]>>
  pavilionRect: Rect
}

/** Base pavilion dimensions centered on (cx, groundY) — fits both kosher spots cleanly! */
const FRONT_HALF_W = 194
const BACK_HALF_W = 122
const PAVILION_H = 266
const BACK_TOP_DROP = 28
const BACK_BOTTOM_RISE = 18

export function getPavilionGeometry(cx: number, groundY: number): PavilionGeometry {
  const eaveY = groundY - PAVILION_H
  const frontLeftX = cx - FRONT_HALF_W
  const frontRightX = cx + FRONT_HALF_W
  const backLeftX = cx - BACK_HALF_W
  const backRightX = cx + BACK_HALF_W
  const backTopY = eaveY + BACK_TOP_DROP
  const backBottomY = groundY - BACK_BOTTOM_RISE
  const bayW = (FRONT_HALF_W * 2) / 4

  const wallQuads: Record<string, Pt[]> = {
    'wall-left': [
      [frontLeftX, eaveY + 4],
      [backLeftX, backTopY],
      [backLeftX, backBottomY],
      [frontLeftX, groundY],
    ],
    'wall-back': [
      [backLeftX, backTopY],
      [backRightX, backTopY],
      [backRightX, backBottomY],
      [backLeftX, backBottomY],
    ],
    'wall-right': [
      [backRightX, backTopY],
      [frontRightX, eaveY + 4],
      [frontRightX, groundY],
      [backRightX, backBottomY],
    ],
  }

  const wallHits: Array<[string, Rect]> = [
    ['wall-left', { x: frontLeftX - 18, y: eaveY + 18, w: backLeftX - frontLeftX + 34, h: PAVILION_H - 12 }],
    ['wall-back', { x: backLeftX - 8, y: backTopY - 6, w: backRightX - backLeftX + 16, h: backBottomY - backTopY + 24 }],
    ['wall-right', { x: backRightX - 16, y: eaveY + 18, w: frontRightX - backRightX + 34, h: PAVILION_H - 12 }],
  ]

  const wallSlots: SlotDef[] = wallHits.map(([id, hit]) => ({
    id,
    kind: 'wall' as const,
    hit,
    cx: hit.x + hit.w / 2,
    cy: eaveY + PAVILION_H * 0.56,
  }))

  const roofSlots: SlotDef[] = [0, 1, 2, 3].map((i) => ({
    id: `roof-${i}`,
    kind: 'schach' as const,
    hit: { x: frontLeftX + i * bayW - 6, y: eaveY - 64, w: bayW + 12, h: 118 },
    cx: frontLeftX + i * bayW + bayW / 2,
    cy: eaveY - 4,
  }))

  return {
    cx,
    groundY,
    eaveY,
    frontLeftX,
    frontRightX,
    backLeftX,
    backRightX,
    backTopY,
    backBottomY,
    bayW,
    wallSlots,
    roofSlots,
    slots: [...wallSlots, ...roofSlots],
    wallQuads,
    pavilionRect: {
      x: frontLeftX - 24,
      y: eaveY - 66,
      w: FRONT_HALF_W * 2 + 48,
      h: PAVILION_H + 80,
    },
  }
}

export const WALL_SLOT_IDS = ['wall-left', 'wall-back', 'wall-right'] as const
export const ROOF_SLOT_IDS = ['roof-0', 'roof-1', 'roof-2', 'roof-3'] as const

export function emptySlots(): Record<string, ItemId | null> {
  const out: Record<string, ItemId | null> = {}
  for (const id of WALL_SLOT_IDS) out[id] = null
  for (const id of ROOF_SLOT_IDS) out[id] = null
  return out
}

export function wallsFilledCount(slots: Readonly<Record<string, ItemId | null | undefined>>): number {
  return WALL_SLOT_IDS.reduce((n, id) => n + (slots[id] ? 1 : 0), 0)
}

export function schachFilledCount(slots: Readonly<Record<string, ItemId | null | undefined>>): number {
  return ROOF_SLOT_IDS.reduce((n, id) => n + (slots[id] ? 1 : 0), 0)
}

export function wallsComplete(slots: Readonly<Record<string, ItemId | null | undefined>>): boolean {
  return wallsFilledCount(slots) === WALL_SLOT_IDS.length
}

export function schachComplete(slots: Readonly<Record<string, ItemId | null | undefined>>): boolean {
  return schachFilledCount(slots) === ROOF_SLOT_IDS.length
}

export function inRect(r: Rect, x: number, y: number): boolean {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h
}

export function hitBuildSpot(x: number, y: number): BuildSpot | null {
  let best: BuildSpot | null = null
  let bestD = Infinity
  for (const spot of BUILD_SPOTS) {
    // Generous ground pad ellipse hit area + slight upward reach
    const nx = (x - spot.cx) / 92
    const ny = (y - (spot.groundY - 12)) / 52
    const d = nx * nx + ny * ny
    if (d <= 1.25 && d < bestD) {
      bestD = d
      best = spot
    }
  }
  return best
}

function hitSlot(geo: PavilionGeometry, x: number, y: number, kind: SlotKind): SlotDef | null {
  let best: SlotDef | null = null
  let bestD = Infinity
  const list = kind === 'wall' ? geo.wallSlots : geo.roofSlots
  for (const s of list) {
    if (!inRect(s.hit, x, y)) continue
    const d = (x - s.cx) ** 2 + (y - s.cy) ** 2
    if (d < bestD) {
      bestD = d
      best = s
    }
  }
  return best
}

export type DropOutcome = 'place' | 'wind' | 'wrong' | 'hint' | 'outside'

export interface DropResult {
  outcome: DropOutcome
  slotId?: string
  slotKind?: SlotKind
  rejectKind?: RejectKind
}

/** Pure drop rules for Stages 2 (walls) & 3 (schach). */
export function evaluateDrop(
  stage: SukkahStage,
  itemId: ItemId,
  x: number,
  y: number,
  slots: Readonly<Record<string, ItemId | null | undefined>>,
  geo: PavilionGeometry,
): DropResult {
  if (stage !== 'walls' && stage !== 'schach') return { outcome: 'outside' }
  const item = ITEM_BY_ID[itemId]
  if (!item) return { outcome: 'outside' }

  const onPavilion = inRect(geo.pavilionRect, x, y)
  if (!onPavilion) return { outcome: 'outside' }

  if (!item.valid) {
    if (item.rejectKind === 'wind') {
      return { outcome: 'wind', rejectKind: 'wind' }
    }
    return { outcome: 'wrong', rejectKind: item.rejectKind }
  }

  const own = hitSlot(geo, x, y, item.role)
  if (own) {
    if (slots[own.id]) {
      // If the exact slot is filled, smoothly snap to the nearest remaining empty slot of the same kind inside the pavilion!
      const fallback = (item.role === 'wall' ? geo.wallSlots : geo.roofSlots)
        .filter((s) => !slots[s.id])
        .sort((a, b) => (a.cx - x) ** 2 + (a.cy - y) ** 2 - ((b.cx - x) ** 2 + (b.cy - y) ** 2))[0]
      if (fallback) return { outcome: 'place', slotId: fallback.id, slotKind: fallback.kind }
      return { outcome: 'outside' }
    }
    return { outcome: 'place', slotId: own.id, slotKind: own.kind }
  }

  // If dropped anywhere on the pavilion during the active stage, guide gently or snap if very close
  const otherRole: SlotKind = item.role === 'wall' ? 'schach' : 'wall'
  const other = hitSlot(geo, x, y, otherRole)
  if (other) return { outcome: 'hint', slotId: other.id, slotKind: other.kind }
  return { outcome: 'outside' }
}

export const ITEM_DRAW_W = 122
export const ITEM_DRAW_H = 92
export const ITEM_HIT_R = 64

export interface YardSpot {
  id: ItemId
  x: number
  y: number
}

function layoutTray(ids: readonly ItemId[]): YardSpot[] {
  const n = ids.length
  const left = 135
  const right = 1145
  return ids.map((id, i) => ({
    id,
    x: left + (i * (right - left)) / Math.max(1, n - 1),
    y: i % 2 === 0 ? 620 : 636,
  }))
}

export const WALL_TRAY_SPOTS: readonly YardSpot[] = layoutTray(WALL_ITEMS.map((it) => it.id))
export const SCHACH_TRAY_SPOTS: readonly YardSpot[] = layoutTray(SCHACH_ITEMS.map((it) => it.id))

export function getTraySpotsForStage(stage: SukkahStage): readonly YardSpot[] {
  if (stage === 'walls') return WALL_TRAY_SPOTS
  if (stage === 'schach') return SCHACH_TRAY_SPOTS
  return []
}
