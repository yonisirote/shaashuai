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
import finaleUrl from '../../assets/art/pesach-finale-morning.webp'

export const FOOD_SRC = {} as Record<FoodId, string>
for (const id of [...CHAMETZ_FOODS, ...KOSHER_FOODS] as FoodId[]) {
  FOOD_SRC[id] = foodUrls[`../../assets/art/pesach/food-${id}.webp`]
}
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
      ['tablecloth', 650, 515, false, 72, 46],
      ['plate', 600, 505, true, 56, 36],
      ['cabinet', 755, 445],
      ['cushion', 1035, 480, false, 120, 78],
      ['floormat', 875, 625],
    ]),
  },
  {
    id: 'kitchen',
    src: roomSrc('room-02-kitchen'),
    spots: spots('kitchen', [
      ['cabinet', 437, 212],
      ['cabinet', 840, 210],
      ['plate', 960, 385, true],
      ['drawer', 462, 482, false, 110, 70],
      ['drawer', 775, 482],
      ['tin', 900, 468],
      ['bin', 238, 420],
    ]),
  },
  {
    id: 'dining',
    src: roomSrc('room-03-dining'),
    spots: spots('dining', [
      ['drawer', 165, 465],
      ['tablecloth', 505, 468],
      ['plate', 645, 462, true],
      ['tin', 760, 460],
      ['cushion', 900, 492, false, 110, 72],
      ['cabinet', 1085, 455],
      ['floormat', 640, 620],
    ]),
  },
  {
    id: 'bedroom',
    src: roomSrc('room-04-bedroom'),
    spots: spots('bedroom', [
      ['cushion', 280, 415],
      ['blanket', 465, 465],
      ['drawer', 678, 495, false, 90, 50],
      ['plate', 678, 428, true, 56, 36],
      ['hatbox', 1085, 315],
      ['drawer', 1085, 450],
      ['floormat', 670, 620],
    ]),
  },
  {
    id: 'playroom',
    src: roomSrc('room-05-playroom'),
    spots: spots('playroom', [
      ['bin', 312, 310],
      ['basket', 312, 465],
      ['plate', 635, 458, true],
      ['tablecloth', 545, 462, false, 90, 46],
      ['chest', 965, 445],
      ['floormat', 640, 626],
    ]),
  },
  {
    id: 'laundry',
    src: roomSrc('room-06-laundry'),
    spots: spots('laundry', [
      ['cabinet', 312, 232],
      ['washer', 465, 472],
      ['towelpile', 565, 345],
      ['basket', 760, 342],
      ['plate', 660, 355, true, 56, 36],
      ['cabinet', 962, 218],
      ['floormat', 635, 625],
    ]),
  },
  {
    id: 'hallway',
    src: roomSrc('room-07-hallway'),
    spots: spots('hallway', [
      ['coat', 235, 375],
      ['backpack', 385, 375],
      ['bench', 320, 495],
      ['floormat', 640, 626],
      ['drawer', 975, 495],
      ['plate', 975, 412, true],
    ]),
  },
  {
    id: 'storage',
    src: roomSrc('room-08-storage'),
    spots: spots('storage', [
      ['bin', 295, 285],
      ['chest', 312, 395, false, 100, 70],
      ['chest', 640, 505],
      ['basket', 520, 520],
      ['hatbox', 965, 290],
      ['suitcase', 965, 405],
    ]),
  },
  {
    id: 'garage',
    src: roomSrc('room-09-garage'),
    spots: spots('garage', [
      ['toolbox', 275, 378],
      ['drawer', 415, 465],
      ['tablecloth', 480, 380, false, 90, 50],
      ['bin', 920, 298],
      ['tin', 1015, 385],
      ['cooler', 680, 525],
    ]),
  },
  {
    id: 'car',
    src: roomSrc('room-10-car'),
    spots: spots('car', [
      ['glovebox', 405, 455],
      ['bin', 555, 445, false, 70, 64],
      ['floormat', 595, 502, false, 90, 40],
      ['plate', 725, 490, true],
      ['backpack', 880, 435],
      ['blanket', 1015, 455],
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
