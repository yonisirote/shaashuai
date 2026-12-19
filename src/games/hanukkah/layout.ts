/**
 * Light the Menorah — pure layout, geometry and rules (no canvas, no React).
 * All coordinates are in the 1280x720 logical world shared by the artwork.
 */

export const LAST_NIGHT = 8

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

/** The `n` rightmost branch cups out of 0..7: night 1 -> [7], night 3 -> [5, 6, 7]. */
export function cupsForNight(n: number): number[] {
  const count = Math.max(0, Math.min(LAST_NIGHT, Math.round(n)))
  return Array.from({ length: count }, (_, i) => LAST_NIGHT - count + i)
}

/** Nine distinct, vibrant wax colours: red, orange, yellow, green, teal, blue, purple, pink, white. */
export const CANDLE_COLORS: readonly string[] = [
  '#e0453a',
  '#f28a2a',
  '#f6d238',
  '#46b04f',
  '#1fb5a6',
  '#3a7fe0',
  '#8a52d6',
  '#ee6fa6',
  '#f6f1e4',
]

/* ------------------------------------------------------------------ Room */

export type SpotId = 'windowA' | 'windowB' | 'door'
export type DropResult = SpotId | 'interior' | 'outside'

export interface Spot {
  id: SpotId
  kind: 'window' | 'door'
  /** Glass / doorway opening in the room picture. */
  opening: Rect
  /** Generous drop zone (pointer must be released inside). */
  zone: Rect
  /** Where the menorah's base sits once snapped (sill / porch stool). */
  anchor: Pt
  /** Camera focus point during the zoom. */
  focus: Pt
  /** Menorah scale in the room picture once placed. */
  roomScale: number
}

export const SPOTS: readonly Spot[] = [
  {
    id: 'windowA',
    kind: 'window',
    opening: { x: 312, y: 170, w: 186, h: 268 },
    zone: { x: 298, y: 150, w: 214, h: 300 },
    anchor: { x: 405, y: 438 },
    focus: { x: 405, y: 330 },
    roomScale: 0.31,
  },
  {
    id: 'windowB',
    kind: 'window',
    opening: { x: 788, y: 170, w: 188, h: 268 },
    zone: { x: 774, y: 150, w: 216, h: 300 },
    anchor: { x: 882, y: 438 },
    focus: { x: 882, y: 330 },
    roomScale: 0.31,
  },
  {
    id: 'door',
    kind: 'door',
    opening: { x: 545, y: 196, w: 187, h: 360 },
    zone: { x: 540, y: 210, w: 196, h: 360 },
    anchor: { x: 678, y: 548 },
    focus: { x: 650, y: 400 },
    roomScale: 0.22,
  },
]

export const SPOT_BY_ID: Record<SpotId, Spot> = {
  windowA: SPOTS[0],
  windowB: SPOTS[1],
  door: SPOTS[2],
}

/** Where the Hanukkiah waits (top surface of the sideboard), bottom-centre of its base. */
export const MENORAH_START: Pt = { x: 142, y: 428 }
export const MENORAH_ROOM_SCALE = 0.34

/** Left jamb of the doorway as seen from inside the room (the entrant's right). */
export const MEZUZAH_ROOM: Pt = { x: 540, y: 336 }
/** Porch stool just outside the threshold (entrant's left). */
export const STOOL_ROOM: Pt = { x: 678, y: 548 }

/** Furniture, used only for "wrong place" feedback and drawing hints. */
export const SIDEBOARD: Rect = { x: 35, y: 428, w: 210, h: 250 }
export const TABLE: Rect = { x: 278, y: 455, w: 207, h: 110 }
export const SOFA: Rect = { x: 900, y: 410, w: 360, h: 290 }

function inRect(x: number, y: number, r: Rect): boolean {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h
}

/**
 * Where was the menorah released in the room?
 * Interior places (table, sofa, sideboard, wall, floor) are always a gentle amber
 * "not here" hint — never a failure.
 */
export function evaluateRoomDrop(x: number, y: number): DropResult {
  for (const spot of SPOTS) {
    if (inRect(x, y, spot.zone)) return spot.id
  }
  if (
    inRect(x, y, TABLE) ||
    inRect(x, y, SOFA) ||
    inRect(x, y, SIDEBOARD) ||
    (x >= 0 && x <= 1280 && y >= 0 && y <= 720)
  ) {
    return 'interior'
  }
  return 'outside'
}

/* --------------------------------------------------------------- Closeup */

/** Which close-up picture belongs to each spot. */
export function closeupKind(id: SpotId): 'window' | 'door' {
  return SPOT_BY_ID[id].kind
}

export const CLOSEUP_BASE: Record<SpotId, Pt> = {
  windowA: { x: 640, y: 624 },
  windowB: { x: 640, y: 624 },
  door: { x: 626, y: 584 },
}

/** Panes where snow may fall in the window close-up (centre pane plus the two side panes). */
export const WINDOW_PANES: readonly Rect[] = [
  { x: 218, y: 85, w: 130, h: 452 },
  { x: 405, y: 85, w: 470, h: 452 },
  { x: 933, y: 85, w: 130, h: 452 },
]
export const GLASS_WINDOW: Rect = { x: 165, y: 52, w: 950, h: 536 }
export const GLASS_DOOR: Rect = { x: 75, y: 0, w: 810, h: 550 }
/** Mezuzah on the upper third of the left jamb in the door close-up (above the strike plate). */
export const MEZUZAH_CLOSEUP: Pt = { x: 40, y: 214 }

/** Drawn dimensions of the painted brass Hanukkiah in closeup world units. */
export const MENORAH_DRAW_W = 408
export const MENORAH_DRAW_H = 356
/** Normalized X centers of the 8 branch cups measured from menorah.webp. */
export const MENORAH_CUP_RATIOS: readonly number[] = [
  0.0514, 0.1594, 0.2666, 0.3739, 0.6254, 0.7334, 0.8414, 0.9494,
]
export const MENORAH_CENTER_X = 640
export const CUP_X: readonly number[] = MENORAH_CUP_RATIOS.map(
  (r) => MENORAH_CENTER_X + (r - 0.5) * MENORAH_DRAW_W,
)
export const SHAMASH_X = MENORAH_CENTER_X
/** Cup rim offsets from the base y (aligned to measured brass cup rims in menorah.webp). */
export const CUP_DY = -Math.round(MENORAH_DRAW_H * (1 - 0.084))
export const SHAMASH_DY = -Math.round(MENORAH_DRAW_H * (1 - 0.022))
export const CANDLE_H = 88
export const WICK_DY = -(CANDLE_H + 8)
/** Generous touch radius around a wick (tuned to 44px cup spacing). */
export const WICK_RADIUS = 42

export interface CloseupLayout {
  base: Pt
  cups: Pt[]
  shamashCup: Pt
  wicks: Pt[]
  shamashWick: Pt
}

export function closeupLayout(id: SpotId): CloseupLayout {
  const base = CLOSEUP_BASE[id]
  const dx = base.x - MENORAH_CENTER_X
  const cups = CUP_X.map((x) => ({ x: x + dx, y: base.y + CUP_DY }))
  const shamashCup = { x: SHAMASH_X + dx, y: base.y + SHAMASH_DY }
  return {
    base,
    cups,
    shamashCup,
    wicks: cups.map((c) => ({ x: c.x, y: c.y + WICK_DY })),
    shamashWick: { x: shamashCup.x, y: shamashCup.y + WICK_DY },
  }
}

/** Vintage wooden matchbox, bottom-left (aligned to painted matchbox.webp). */
export const MATCHBOX: Rect = { x: 56, y: 586, w: 204, h: 128 }

/** Carved nine-candle wooden tray, bottom-right ({x, y, w} aligns 1:1 with the 9 painted candles). */
export const TRAY: Rect & { wells: number } = { x: 934, y: 540, w: 268, h: 170, wells: 9 }

export function trayWellCenter(i: number): Pt {
  const wellW = TRAY.w / TRAY.wells
  return { x: TRAY.x + wellW * (i + 0.5), y: TRAY.y + TRAY.h * 0.5 }
}

/** Index of the tray well under (x, y) (generous vertical grab box covering candles + tray). */
export function trayWellAt(x: number, y: number): number | null {
  if (x < TRAY.x - 10 || x > TRAY.x + TRAY.w + 10) return null
  if (y < TRAY.y - 34 || y > TRAY.y + TRAY.h + 12) return null
  const clamped = Math.max(0, Math.min(TRAY.w - 0.01, x - TRAY.x))
  const i = Math.floor((clamped / TRAY.w) * TRAY.wells)
  return i >= 0 && i < TRAY.wells ? i : null
}

export function inMatchbox(x: number, y: number): boolean {
  return inRect(x, y, {
    x: MATCHBOX.x - 16,
    y: MATCHBOX.y - 24,
    w: MATCHBOX.w + 32,
    h: MATCHBOX.h + 40,
  })
}
