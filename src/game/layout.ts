/**
 * Scene geometry for the Yard / Sukkah stage.
 *
 * The sukkah is drawn as a one-point-perspective room: you stand at the open
 * front looking in, so all three walls are visible at once (back, left, right)
 * and the schach is the ceiling above you. Everything is in "stage units" on a
 * fixed 1200x760 canvas that gets scaled to fit the screen.
 *
 * Walls and roof sections are SVG polygons, so they are stored as point lists.
 */

export const STAGE = { w: 1200, h: 760 }

/** Where the grass meets the sky. The sukkah and the house both stand on this line. */
export const GROUND_Y = 560

/** Depth factor: how much smaller the far wall is than the near opening. */
const K = 0.62
/** Vanishing point for the perspective. Lower on screen = camera looking up more. */
const VANISH_X = 505
const VANISH_Y = 480

export const NEAR = { left: 250, right: 760, top: 215, bottom: GROUND_Y }
export const FAR = {
  left: VANISH_X + (NEAR.left - VANISH_X) * K,
  right: VANISH_X + (NEAR.right - VANISH_X) * K,
  top: VANISH_Y + (NEAR.top - VANISH_Y) * K,
  bottom: VANISH_Y + (NEAR.bottom - VANISH_Y) * K,
}

export type Poly = [number, number][]

export const toPoints = (poly: Poly) => poly.map(([x, y]) => `${x},${y}`).join(' ')

export const bbox = (poly: Poly) => {
  const xs = poly.map((p) => p[0])
  const ys = poly.map((p) => p[1])
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }
}

export const polyCenter = (poly: Poly) => {
  const b = bbox(poly)
  return { x: b.x + b.w / 2, y: b.y + b.h / 2 }
}

// ---------------------------------------------------------------- walls

export interface WallSlot {
  id: string
  polygon: Poly
}

/** Left, back and right — the three sides you can see from the open front. */
export const WALL_SLOTS: WallSlot[] = [
  {
    id: 'wall-left',
    polygon: [
      [NEAR.left, NEAR.top],
      [FAR.left, FAR.top],
      [FAR.left, FAR.bottom],
      [NEAR.left, NEAR.bottom],
    ],
  },
  {
    id: 'wall-back',
    polygon: [
      [FAR.left, FAR.top],
      [FAR.right, FAR.top],
      [FAR.right, FAR.bottom],
      [FAR.left, FAR.bottom],
    ],
  },
  {
    id: 'wall-right',
    polygon: [
      [NEAR.right, NEAR.top],
      [FAR.right, FAR.top],
      [FAR.right, FAR.bottom],
      [NEAR.right, NEAR.bottom],
    ],
  },
]

export const FLOOR: Poly = [
  [NEAR.left, NEAR.bottom],
  [NEAR.right, NEAR.bottom],
  [FAR.right, FAR.bottom],
  [FAR.left, FAR.bottom],
]

// ---------------------------------------------------------------- ceiling

export interface RoofSection {
  id: string
  polygon: Poly
}

/** The ceiling plane, split into 4 strips of schach. */
export const ROOF_SECTIONS: RoofSection[] = Array.from({ length: 4 }, (_, i) => {
  const nearA = NEAR.left + ((NEAR.right - NEAR.left) * i) / 4
  const nearB = NEAR.left + ((NEAR.right - NEAR.left) * (i + 1)) / 4
  const farA = VANISH_X + (nearA - VANISH_X) * K
  const farB = VANISH_X + (nearB - VANISH_X) * K
  return {
    id: `roof-${i}`,
    polygon: [
      [nearA, NEAR.top],
      [nearB, NEAR.top],
      [farB, FAR.top],
      [farA, FAR.top],
    ],
  }
})

/** Whole sukkah footprint, for the broad "did they drop it in the sukkah" test. */
export const SUKKAH_AREA = {
  x: NEAR.left - 20,
  y: NEAR.top - 20,
  w: NEAR.right - NEAR.left + 40,
  h: NEAR.bottom - NEAR.top + 40,
}

/** Generous catch area for the ceiling, so the thin strip is easy to hit. */
export const ROOF_BAND = {
  x: NEAR.left - 40,
  y: NEAR.top - 50,
  w: NEAR.right - NEAR.left + 80,
  h: FAR.top - NEAR.top + 110,
}

// ---------------------------------------------------------------- house + balcony

export const HOUSE = { x: 985, y: 112, w: 215, h: GROUND_Y - 112 }
/** High second-floor porch/balcony overhanging the right side of the yard (flush with NEAR.right = 760). */
export const BALCONY = { x: 760, y: 174, w: 225, h: 24 }

/** 3D underside bevel of the balcony slab (above NEAR.top = 215 so the overhang gap is visible). */
export const PORCH_SOFFIT: Poly = [
  [BALCONY.x, BALCONY.y + BALCONY.h],
  [HOUSE.x, BALCONY.y + BALCONY.h],
  [HOUSE.x, BALCONY.y + BALCONY.h + 12],
  [BALCONY.x + 12, BALCONY.y + BALCONY.h + 12],
]

/** Shadow cast on the grass directly under the porch. */
export const PORCH_GROUND_SHADOW: Poly = [
  [BALCONY.x, GROUND_Y],
  [HOUSE.x, GROUND_Y],
  [HOUSE.x, GROUND_Y + 34],
  [BALCONY.x + 14, GROUND_Y + 34],
]

/** The strip of yard under the balcony. Schach dropped here is not under open sky. */
export const BALCONY_SHADOW = {
  x: NEAR.right - 4,
  y: BALCONY.y,
  w: HOUSE.x - (NEAR.right - 4),
  h: GROUND_Y - BALCONY.y,
}

// ---------------------------------------------------------------- yard objects

/** Big enough to read at a glance: ten objects instead of twelve, each drawn
 *  ~15% larger, and spread across two rows of five. */
export const ITEM_SIZE = { w: 148, h: 96 }

/** Where each object starts out, in the same order as ITEMS. Slight rotations
 *  keep the yard looking like things were dropped there, not laid out in a grid. */
export const SCATTER: { x: number; y: number; rot: number }[] = [
  { x: 54, y: 548, rot: -6 },
  { x: 322, y: 560, rot: 3 },
  { x: 508, y: 548, rot: -2 },
  { x: 800, y: 558, rot: 5 },
  { x: 1004, y: 546, rot: -7 },
  { x: 24, y: 654, rot: 4 },
  { x: 238, y: 662, rot: -3 },
  { x: 468, y: 650, rot: 2 },
  { x: 726, y: 660, rot: -5 },
  { x: 968, y: 652, rot: 6 },
]

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export function inRect(r: Rect, x: number, y: number) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h
}

export function distanceSq(a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = a.x - b.x
  const dy = a.y - b.y
  return dx * dx + dy * dy
}
