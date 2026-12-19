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
      ['cushion', 230, 486],
      ['blanket', 420, 492],
      ['plate', 566, 506, true, 56, 36],
      ['tablecloth', 662, 526, false, 82, 44],
      ['cabinet', 754, 464, false, 126, 124],
      ['cushion', 1035, 484, false, 120, 78],
      ['basket', 896, 616, false, 88, 62],
    ]),
  },
  {
    id: 'kitchen',
    src: roomSrc('room-02-kitchen'),
    spots: spots('kitchen', [
      ['cabinet', 436, 214, false, 104, 114],
      ['cabinet', 834, 206, false, 118, 120],
      ['bin', 492, 372, false, 78, 62],
      ['plate', 962, 388, true],
      ['cabinet', 630, 484, false, 116, 110],
      ['tin', 910, 460, false, 70, 48],
      ['drawer', 895, 534, false, 140, 50],
    ]),
  },
  {
    id: 'dining',
    src: roomSrc('room-03-dining'),
    spots: spots('dining', [
      ['hatbox', 180, 382, false, 74, 62],
      ['tablecloth', 505, 472],
      ['plate', 645, 460, true],
      ['tin', 772, 456],
      ['cushion', 904, 500, false, 86, 52],
      ['cabinet', 1084, 476, false, 132, 130],
      ['basket', 350, 608, false, 88, 62],
    ]),
  },
  {
    id: 'bedroom',
    src: roomSrc('room-04-bedroom'),
    spots: spots('bedroom', [
      ['cushion', 284, 460, false, 120, 72],
      ['blanket', 465, 472],
      ['drawer', 678, 486, false, 96, 50],
      ['plate', 678, 430, true, 56, 36],
      ['hatbox', 1085, 290],
      ['cabinet', 1085, 460, false, 136, 174],
      ['suitcase', 865, 594, false, 96, 74],
    ]),
  },
  {
    id: 'playroom',
    src: roomSrc('room-05-playroom'),
    spots: spots('playroom', [
      ['bin', 312, 310],
      ['basket', 312, 400, false, 88, 62],
      ['tablecloth', 558, 466, false, 92, 44],
      ['plate', 676, 458, true, 60, 36],
      ['cabinet', 965, 470, false, 132, 128],
      ['backpack', 452, 578, false, 80, 84],
    ]),
  },
  {
    id: 'laundry',
    src: roomSrc('room-06-laundry'),
    spots: spots('laundry', [
      ['cabinet', 356, 230, false, 86, 94],
      ['washer', 464, 472, false, 104, 104],
      ['towelpile', 546, 344],
      ['plate', 660, 356, true, 56, 36],
      ['basket', 774, 340],
      ['cabinet', 912, 220, false, 86, 94],
      ['bin', 990, 562, false, 86, 74],
    ]),
  },
  {
    id: 'hallway',
    src: roomSrc('room-07-hallway'),
    spots: spots('hallway', [
      ['coat', 232, 366],
      ['backpack', 376, 350],
      ['cushion', 340, 456, false, 118, 52],
      ['suitcase', 492, 526, false, 96, 76],
      ['plate', 975, 418, true],
      ['basket', 975, 544, false, 92, 62],
    ]),
  },
  {
    id: 'storage',
    src: roomSrc('room-08-storage'),
    spots: spots('storage', [
      ['bin', 295, 296],
      ['chest', 312, 408, false, 100, 70],
      ['basket', 508, 532],
      ['chest', 654, 522],
      ['hatbox', 965, 296],
      ['suitcase', 965, 408],
    ]),
  },
  {
    id: 'garage',
    src: roomSrc('room-09-garage'),
    spots: spots('garage', [
      ['toolbox', 275, 374],
      ['drawer', 368, 430, false, 116, 44],
      ['towelpile', 482, 376, false, 84, 52],
      ['bin', 920, 302],
      ['tin', 1015, 420],
      ['cooler', 680, 538],
    ]),
  },
  {
    id: 'car',
    src: roomSrc('room-10-car'),
    spots: spots('car', [
      ['glovebox', 402, 454, false, 88, 56],
      ['bin', 585, 480, false, 74, 64],
      ['floormat', 675, 502, false, 102, 38],
      ['plate', 775, 496, true, 60, 36],
      ['backpack', 834, 454, false, 76, 78],
      ['blanket', 1026, 458, false, 106, 64],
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
