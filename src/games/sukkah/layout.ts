import { ITEM_BY_ID, type ItemId, type ItemRole } from './items'

export const WORLD_W = 1280
export const WORLD_H = 720

export type SlotKind = ItemRole

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface SlotDef {
  id: string
  kind: SlotKind
  /** Generous drop zone. */
  hit: Rect
  /** Visual / feedback centre. */
  cx: number
  cy: number
}

export const GROUND_Y = 532
export const EAVE_Y = 262

const WALL_HITS: Array<[string, Rect]> = [
  ['wall-left', { x: 205, y: 285, w: 105, h: 250 }],
  ['wall-back', { x: 290, y: 285, w: 280, h: 250 }],
  ['wall-right', { x: 540, y: 285, w: 110, h: 250 }],
]

export const WALL_SLOTS: readonly SlotDef[] = WALL_HITS.map(([id, hit]) => ({
  id,
  kind: 'wall' as const,
  hit,
  cx: hit.x + hit.w / 2,
  cy: 410,
}))

export const ROOF_X0 = 220
export const ROOF_BAY_W = 105

export const ROOF_SLOTS: readonly SlotDef[] = [0, 1, 2, 3].map((i) => ({
  id: `roof-${i}`,
  kind: 'schach' as const,
  hit: { x: ROOF_X0 + i * ROOF_BAY_W, y: 195, w: ROOF_BAY_W, h: 115 },
  cx: ROOF_X0 + i * ROOF_BAY_W + ROOF_BAY_W / 2,
  cy: 252,
}))

export const SLOTS: readonly SlotDef[] = [...WALL_SLOTS, ...ROOF_SLOTS]
export const SLOT_BY_ID: Readonly<Record<string, SlotDef>> = Object.fromEntries(
  SLOTS.map((s) => [s.id, s]),
)

/** The whole pavilion footprint (invalid junk dropped here is rejected). */
export const PAVILION_RECT: Rect = { x: 195, y: 195, w: 470, h: 345 }

/** Balcony overhang up high + its cast shadow on the patio below (clear of the yard row). */
export const BALCONY_SHADOW: readonly Rect[] = [
  { x: 735, y: 30, w: 330, h: 225 },
  { x: 645, y: 495, w: 395, h: 96 },
]

export function inRect(r: Rect, x: number, y: number): boolean {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h
}

export function inBalconyShadow(x: number, y: number): boolean {
  return BALCONY_SHADOW.some((r) => inRect(r, x, y))
}

export function inPavilion(x: number, y: number): boolean {
  return inRect(PAVILION_RECT, x, y)
}

/** Nearest slot of `kind` whose drop zone contains the point. */
export function hitSlot(x: number, y: number, kind: SlotKind): SlotDef | null {
  let best: SlotDef | null = null
  let bestD = Infinity
  for (const s of SLOTS) {
    if (s.kind !== kind || !inRect(s.hit, x, y)) continue
    const d = (x - s.cx) ** 2 + (y - s.cy) ** 2
    if (d < bestD) {
      bestD = d
      best = s
    }
  }
  return best
}

export interface DropState {
  /** slotId -> itemId (or null / missing when empty). */
  slots: Readonly<Record<string, string | null | undefined>>
}

export type DropOutcome = 'place' | 'hint' | 'wrong' | 'outside'

export interface DropResult {
  outcome: DropOutcome
  slotId?: string
  slotKind?: SlotKind
}

export function emptySlots(): Record<string, string | null> {
  const out: Record<string, string | null> = {}
  for (const s of SLOTS) out[s.id] = null
  return out
}

export function allSlotsFilled(state: DropState): boolean {
  return SLOTS.every((s) => !!state.slots[s.id])
}

/** Pure rules engine for a drop at world point (x, y). */
export function evaluateDrop(
  itemId: ItemId,
  x: number,
  y: number,
  state: DropState,
): DropResult {
  const item = ITEM_BY_ID[itemId]
  if (!item) return { outcome: 'outside' }

  const onPavilion = inPavilion(x, y)
  const inShadow = inBalconyShadow(x, y)

  if (!item.valid) {
    return onPavilion || inShadow ? { outcome: 'wrong' } : { outcome: 'outside' }
  }

  const own = hitSlot(x, y, item.role)
  if (own) {
    if (state.slots[own.id]) return { outcome: 'outside' }
    return { outcome: 'place', slotId: own.id, slotKind: own.kind }
  }

  const otherRole: SlotKind = item.role === 'wall' ? 'schach' : 'wall'
  if (item.role === 'schach' && inShadow) return { outcome: 'hint' }
  const other = hitSlot(x, y, otherRole)
  if (other) return { outcome: 'hint', slotId: other.id, slotKind: other.kind }
  return { outcome: 'outside' }
}

/** Yard tray: neat staggered row on the sunlit foreground. */
export const YARD_ORDER: readonly ItemId[] = [
  'palm',
  'metal',
  'stone',
  'bucket',
  'bamboo',
  'wood-panels',
  'box',
  'pine',
  'bricks',
  'log',
]

export const ITEM_DRAW_W = 108
export const ITEM_DRAW_H = 81
export const ITEM_HIT_R = 58

export interface YardSpot {
  id: ItemId
  x: number
  y: number
}

export const YARD_SPOTS: readonly YardSpot[] = YARD_ORDER.map((id, i) => ({
  id,
  x: 95 + (i * (1185 - 95)) / (YARD_ORDER.length - 1),
  y: i % 2 === 0 ? 618 : 642,
}))

export const YARD_SPOT_BY_ID: Readonly<Record<ItemId, YardSpot>> = Object.fromEntries(
  YARD_SPOTS.map((s) => [s.id, s]),
) as Record<ItemId, YardSpot>
