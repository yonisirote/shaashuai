import type { CoverKind } from './covers'

export const CHAMETZ_FOODS = [
  'bread',
  'challah',
  'bagel',
  'pita',
  'pretzel',
  'cracker',
  'cookie',
  'cake',
  'donut',
  'pizza',
] as const

export const KOSHER_FOODS = [
  'matzah',
  'apple',
  'banana',
  'egg',
  'potato',
  'carrot',
  'cheese',
  'grapes',
  'orange',
  'cucumber',
] as const

export type ChametzFoodId = (typeof CHAMETZ_FOODS)[number]
export type KosherFoodId = (typeof KOSHER_FOODS)[number]
export type FoodId = ChametzFoodId | KosherFoodId

export interface FoodInfo {
  id: FoodId
  /** Accessibility-only label. Never rendered visibly. */
  label: string
  chametz: boolean
}

function buildFoods(): Record<FoodId, FoodInfo> {
  const out = {} as Record<FoodId, FoodInfo>
  for (const id of CHAMETZ_FOODS) out[id] = { id, label: id, chametz: true }
  for (const id of KOSHER_FOODS) out[id] = { id, label: id, chametz: false }
  return out
}

export const FOODS: Record<FoodId, FoodInfo> = buildFoods()

export function isChametz(id: FoodId): id is ChametzFoodId {
  return FOODS[id].chametz
}

export const LIGHT_RADIUS = 188

const foodUrls = import.meta.glob('../../assets/art/pesach/food-*.webp', {
  eager: true,
  import: 'default',
  query: '?url',
}) as Record<string, string>
const roomUrls = import.meta.glob('../../assets/art/pesach/room-*.webp', {
  eager: true,
  import: 'default',
  query: '?url',
}) as Record<string, string>
const coverUrls = import.meta.glob('../../assets/art/pesach/cover-*.webp', {
  eager: true,
  import: 'default',
  query: '?url',
}) as Record<string, string>
import finaleUrl from '../../assets/art/pesach-finale-morning.webp'
import candleToolUrl from '../../assets/art/pesach/tool-candle.webp'
import featherToolUrl from '../../assets/art/pesach/tool-feather.webp'

export const FOOD_SRC = {} as Record<FoodId, string>
for (const id of [...CHAMETZ_FOODS, ...KOSHER_FOODS] as FoodId[]) {
  FOOD_SRC[id] = foodUrls[`../../assets/art/pesach/food-${id}.webp`]
}
export const COVER_SRC: Partial<Record<CoverKind, string>> = {}
for (const [key, url] of Object.entries(coverUrls)) {
  const match = key.match(/cover-([a-z]+)\.webp$/)
  if (match) COVER_SRC[match[1] as CoverKind] = url
}
export const CANDLE_TOOL_SRC: string = candleToolUrl
export const FEATHER_TOOL_SRC: string = featherToolUrl
export const FINALE_SRC: string = finaleUrl

export type RoomId =
  | 'living'
  | 'kitchen'
  | 'dining'
  | 'bedroom'
  | 'playroom'
  | 'laundry'
  | 'hallway'
  | 'storage'
  | 'garage'
  | 'car'

export interface Spot {
  id: string
  kind: CoverKind
  /** Center, in 1280x720 world units. */
  x: number
  y: number
  w: number
  h: number
  openByDefault?: boolean
}

export interface Room {
  id: RoomId
  src: string
  spots: Spot[]
}

export interface DealtSpot extends Spot {
  food: FoodId | null
}

const SIZE: Record<CoverKind, [number, number]> = {
  cushion: [140, 84],
  blanket: [120, 76],
  tablecloth: [100, 50],
  plate: [64, 40],
  cabinet: [84, 100],
  drawer: [96, 54],
  hatbox: [80, 70],
  basket: [84, 64],
  coat: [80, 130],
  bench: [120, 60],
  chest: [120, 80],
  suitcase: [96, 74],
  toolbox: [90, 60],
  cooler: [100, 70],
  glovebox: [90, 56],
  backpack: [80, 84],
  floormat: [110, 44],
  washer: [96, 96],
  bin: [80, 70],
  towelpile: [90, 56],
  tin: [70, 50],
}

type SpotDef = [kind: CoverKind, x: number, y: number, open?: boolean, w?: number, h?: number]

function spots(roomId: string, defs: SpotDef[]): Spot[] {
  return defs.map(([kind, x, y, open, w, h], i) => ({
    id: `${roomId}-${i}`,
    kind,
    x,
    y,
    w: w ?? SIZE[kind][0],
    h: h ?? SIZE[kind][1],
    openByDefault: open ? true : undefined,
  }))
}

function roomSrc(file: string): string {
  return roomUrls[`../../assets/art/pesach/${file}.webp`]
}

export const ROOMS: Room[] = [
  {
    id: 'living',
    src: roomSrc('room-01-living'),
    spots: spots('living', [
      ['cushion', 230, 480],
      ['blanket', 420, 485],
      ['plate', 575, 504, true, 56, 36],
      ['tablecloth', 688, 520, false, 88, 46],
      ['cabinet', 754, 466, false, 108, 114],
      ['cushion', 1035, 480, false, 120, 78],
      ['floormat', 875, 625],
    ]),
  },
  {
    id: 'kitchen',
    src: roomSrc('room-02-kitchen'),
    spots: spots('kitchen', [
      ['cabinet', 436, 214, false, 104, 114],
      ['cabinet', 834, 206, false, 118, 120],
      ['bin', 492, 366, false, 78, 62],
      ['plate', 962, 382, true],
      ['drawer', 636, 478, false, 108, 62],
      ['tin', 910, 456, false, 70, 48],
      ['drawer', 895, 558, false, 116, 56],
    ]),
  },
  {
    id: 'dining',
    src: roomSrc('room-03-dining'),
    spots: spots('dining', [
      ['drawer', 206, 444, false, 82, 42],
      ['tablecloth', 505, 468],
      ['plate', 645, 452, true],
      ['tin', 772, 446],
      ['cushion', 904, 496, false, 86, 52],
      ['cabinet', 1084, 476, false, 116, 118],
      ['floormat', 640, 620],
    ]),
  },
  {
    id: 'bedroom',
    src: roomSrc('room-04-bedroom'),
    spots: spots('bedroom', [
      ['cushion', 284, 454, false, 120, 72],
      ['blanket', 465, 465],
      ['drawer', 678, 495, false, 90, 50],
      ['plate', 678, 424, true, 56, 36],
      ['hatbox', 1085, 286],
      ['drawer', 1085, 455, false, 108, 56],
      ['floormat', 670, 620],
    ]),
  },
  {
    id: 'playroom',
    src: roomSrc('room-05-playroom'),
    spots: spots('playroom', [
      ['bin', 312, 306],
      ['basket', 312, 392, false, 88, 62],
      ['tablecloth', 558, 462, false, 92, 44],
      ['plate', 676, 454, true, 60, 36],
      ['cabinet', 965, 468, false, 118, 116],
      ['floormat', 640, 626],
    ]),
  },
  {
    id: 'laundry',
    src: roomSrc('room-06-laundry'),
    spots: spots('laundry', [
      ['cabinet', 312, 232, false, 110, 106],
      ['washer', 464, 472, false, 104, 104],
      ['towelpile', 546, 344],
      ['plate', 660, 354, true, 56, 36],
      ['basket', 774, 338],
      ['cabinet', 962, 220, false, 110, 106],
      ['floormat', 635, 625],
    ]),
  },
  {
    id: 'hallway',
    src: roomSrc('room-07-hallway'),
    spots: spots('hallway', [
      ['coat', 232, 370],
      ['backpack', 376, 356],
      ['cushion', 340, 452, false, 118, 52],
      ['floormat', 640, 626],
      ['plate', 975, 410, true],
      ['basket', 975, 524, false, 92, 62],
    ]),
  },
  {
    id: 'storage',
    src: roomSrc('room-08-storage'),
    spots: spots('storage', [
      ['bin', 295, 290],
      ['chest', 312, 404, false, 100, 70],
      ['basket', 508, 526],
      ['chest', 654, 514],
      ['hatbox', 965, 290],
      ['suitcase', 965, 404],
    ]),
  },
  {
    id: 'garage',
    src: roomSrc('room-09-garage'),
    spots: spots('garage', [
      ['toolbox', 275, 370],
      ['drawer', 368, 434, false, 116, 44],
      ['tablecloth', 480, 382, false, 90, 46],
      ['bin', 920, 296],
      ['tin', 1015, 416],
      ['cooler', 680, 532],
    ]),
  },
  {
    id: 'car',
    src: roomSrc('room-10-car'),
    spots: spots('car', [
      ['glovebox', 402, 452, false, 88, 56],
      ['bin', 585, 468, false, 74, 64],
      ['floormat', 675, 502, false, 102, 38],
      ['plate', 775, 488, true, 60, 36],
      ['backpack', 834, 442, false, 76, 78],
      ['blanket', 1012, 474, false, 114, 68],
    ]),
  },
]

function shuffled<T>(arr: readonly T[], rng: () => number): T[] {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const t = a[i]
    a[i] = a[j]
    a[j] = t
  }
  return a
}

/**
 * Deal foods into a room: exactly one chametz under a closed cover, 2-3 kosher
 * foods (all open spots first), every other spot empty.
 */
export function dealRoom(roomId: RoomId, rng: () => number = Math.random): DealtSpot[] {
  const room = ROOMS.find((r) => r.id === roomId) ?? ROOMS[0]
  const dealt: DealtSpot[] = room.spots.map((s) => ({ ...s, food: null }))

  const closed = shuffled(
    dealt.filter((s) => !s.openByDefault),
    rng,
  )
  const open = shuffled(
    dealt.filter((s) => s.openByDefault),
    rng,
  )

  const chametz = CHAMETZ_FOODS[Math.floor(rng() * CHAMETZ_FOODS.length)]
  const chametzSpot = closed.shift()
  if (chametzSpot) chametzSpot.food = chametz

  const kosherCount = 2 + (rng() < 0.5 ? 0 : 1)
  const kosher = shuffled(KOSHER_FOODS, rng).slice(0, kosherCount)
  for (const spot of open) {
    const f = kosher.shift()
    if (!f) break
    spot.food = f
  }
  for (const spot of closed) {
    const f = kosher.shift()
    if (!f) break
    spot.food = f
  }
  return dealt
}
