import brachotBgUrl from '../../assets/art/brachot-bg.webp'
import plateUrl from '../../assets/art/pesach/cover-plate.webp'
import kiddushUrl from '../../assets/art/shabbat/kiddush.webp'

const pesachFoodUrls = import.meta.glob('../../assets/art/pesach/food-*.webp', {
  eager: true,
  import: 'default',
  query: '?url',
}) as Record<string, string>

const brachotFoodUrls = import.meta.glob('../../assets/art/brachot/food-*.webp', {
  eager: true,
  import: 'default',
  query: '?url',
}) as Record<string, string>

export type BrachaId = 'hamotzi' | 'mezonot' | 'hagafen' | 'haetz' | 'haadama' | 'shehakol'

export interface BrachaDef {
  id: BrachaId
  /** Hebrew blessing name with full nikud (displayed on the card). */
  hebrew: string
  /** Plain Hebrew spelling for speech synthesis clarity. */
  spokenHe: string
  /** English transliteration for accessible labels only. */
  translit: string
  /** Accent hex color for card highlight & particle sparkles. */
  accent: string
  /** Soft card tint background. */
  tint: string
  /** Rich border / text contrast tone. */
  ink: string
}

export const BRACHOT: readonly BrachaDef[] = [
  {
    id: 'hamotzi',
    hebrew: 'הַמּוֹצִיא',
    spokenHe: 'הַמּוֹצִיא לֶחֶם מִן הָאָרֶץ',
    translit: 'Hamotzi',
    accent: '#d97706',
    tint: '#fef3c7',
    ink: '#78350f',
  },
  {
    id: 'mezonot',
    hebrew: 'מְזוֹנוֹת',
    spokenHe: 'בּוֹרֵא מִינֵי מְזוֹנוֹת',
    translit: 'Mezonot',
    accent: '#c2410c',
    tint: '#ffedd5',
    ink: '#7c2d12',
  },
  {
    id: 'hagafen',
    hebrew: 'הַגֶּפֶן',
    spokenHe: 'בּוֹרֵא פְּרִי הַגָּפֶן',
    translit: 'Hagafen',
    accent: '#7e22ce',
    tint: '#f3e8ff',
    ink: '#4c1d95',
  },
  {
    id: 'haetz',
    hebrew: 'הָעֵץ',
    spokenHe: 'בּוֹרֵא פְּרִי הָעֵץ',
    translit: "Ha'etz",
    accent: '#15803d',
    tint: '#dcfce7',
    ink: '#14532d',
  },
  {
    id: 'haadama',
    hebrew: 'הָאֲדָמָה',
    spokenHe: 'בּוֹרֵא פְּרִי הָאֲדָמָה',
    translit: "Ha'adama",
    accent: '#65a30d',
    tint: '#ecfccb',
    ink: '#365314',
  },
  {
    id: 'shehakol',
    hebrew: 'שֶׁהַכֹּל',
    spokenHe: 'שֶׁהַכֹּל נִהְיָה בִּדְבָרוֹ',
    translit: 'Shehakol',
    accent: '#0284c7',
    tint: '#e0f2fe',
    ink: '#0c4a6e',
  },
] as const

export const BRACHA_BY_ID: Record<BrachaId, BrachaDef> = Object.fromEntries(
  BRACHOT.map((b) => [b.id, b]),
) as Record<BrachaId, BrachaDef>

export interface BrachotFood {
  id: string
  bracha: BrachaId
  /** Accessibility-only label. */
  label: string
  src: string
  /** True for solid foods served on a plate; false for drinks seated directly on the table. */
  onPlate: boolean
  /** Relative display scale tweak so tall bottles and wide plates feel naturally balanced. */
  scale?: number
}

function pesachFood(name: string): string {
  return pesachFoodUrls[`../../assets/art/pesach/food-${name}.webp`] ?? ''
}

function brachotFood(name: string): string {
  return brachotFoodUrls[`../../assets/art/brachot/food-${name}.webp`] ?? ''
}

export const BRACHOT_BG_SRC: string = brachotBgUrl
export const BRACHOT_PLATE_SRC: string = plateUrl

export const BRACHOT_FOODS: readonly BrachotFood[] = [
  // Hamotzi (breads — 6)
  { id: 'challah', bracha: 'hamotzi', label: 'Challah', src: pesachFood('challah'), onPlate: true, scale: 1.06 },
  { id: 'bread', bracha: 'hamotzi', label: 'Bread', src: pesachFood('bread'), onPlate: true, scale: 1.02 },
  { id: 'pita', bracha: 'hamotzi', label: 'Pita', src: pesachFood('pita'), onPlate: true, scale: 0.98 },
  { id: 'bagel', bracha: 'hamotzi', label: 'Bagel', src: pesachFood('bagel'), onPlate: true, scale: 0.96 },
  { id: 'baguette', bracha: 'hamotzi', label: 'Baguette', src: brachotFood('baguette'), onPlate: true, scale: 1.04 },
  { id: 'roll', bracha: 'hamotzi', label: 'Dinner roll', src: brachotFood('roll'), onPlate: true, scale: 0.96 },

  // Mezonot (grain pastries & snacks — 8)
  { id: 'cake', bracha: 'mezonot', label: 'Cake', src: pesachFood('cake'), onPlate: true, scale: 1.0 },
  { id: 'cookie', bracha: 'mezonot', label: 'Cookie', src: pesachFood('cookie'), onPlate: true, scale: 0.92 },
  { id: 'pretzel', bracha: 'mezonot', label: 'Pretzel', src: pesachFood('pretzel'), onPlate: true, scale: 0.98 },
  { id: 'cracker', bracha: 'mezonot', label: 'Cracker', src: pesachFood('cracker'), onPlate: true, scale: 0.94 },
  { id: 'donut', bracha: 'mezonot', label: 'Donut', src: pesachFood('donut'), onPlate: true, scale: 0.96 },
  { id: 'pasta', bracha: 'mezonot', label: 'Pasta', src: brachotFood('pasta'), onPlate: false, scale: 1.04 },
  { id: 'cupcake', bracha: 'mezonot', label: 'Cupcake', src: brachotFood('cupcake'), onPlate: true, scale: 0.98 },
  { id: 'cinnamonroll', bracha: 'mezonot', label: 'Cinnamon roll', src: brachotFood('cinnamonroll'), onPlate: true, scale: 0.96 },

  // Hagafen (wine & grape juice — 4)
  { id: 'kiddush', bracha: 'hagafen', label: 'Kiddush cup', src: kiddushUrl, onPlate: false, scale: 1.04 },
  { id: 'grapejuice', bracha: 'hagafen', label: 'Grape juice', src: brachotFood('grapejuice'), onPlate: false, scale: 1.02 },
  { id: 'wine', bracha: 'hagafen', label: 'Grape juice bottle and goblet', src: brachotFood('wine'), onPlate: false, scale: 1.08 },
  { id: 'carafe', bracha: 'hagafen', label: 'Grape juice pitcher and cup', src: brachotFood('carafe'), onPlate: false, scale: 1.06 },

  // Ha'etz (tree fruits — 8; note: banana & strawberry are Ha'adama!)
  { id: 'apple', bracha: 'haetz', label: 'Apple', src: pesachFood('apple'), onPlate: true, scale: 0.94 },
  { id: 'orange', bracha: 'haetz', label: 'Orange', src: pesachFood('orange'), onPlate: true, scale: 0.94 },
  { id: 'grapes', bracha: 'haetz', label: 'Grapes', src: pesachFood('grapes'), onPlate: true, scale: 1.0 },
  { id: 'pear', bracha: 'haetz', label: 'Pear', src: brachotFood('pear'), onPlate: true, scale: 0.96 },
  { id: 'peach', bracha: 'haetz', label: 'Peach', src: brachotFood('peach'), onPlate: true, scale: 0.94 },
  { id: 'cherries', bracha: 'haetz', label: 'Cherries', src: brachotFood('cherries'), onPlate: true, scale: 0.98 },
  { id: 'pomegranate', bracha: 'haetz', label: 'Pomegranate', src: brachotFood('pomegranate'), onPlate: true, scale: 0.96 },
  { id: 'plum', bracha: 'haetz', label: 'Plum', src: brachotFood('plum'), onPlate: true, scale: 0.94 },

  // Ha'adama (vegetables & ground produce — 9)
  { id: 'carrot', bracha: 'haadama', label: 'Carrot', src: pesachFood('carrot'), onPlate: true, scale: 1.02 },
  { id: 'cucumber', bracha: 'haadama', label: 'Cucumber', src: pesachFood('cucumber'), onPlate: true, scale: 1.02 },
  { id: 'potato', bracha: 'haadama', label: 'Potato', src: pesachFood('potato'), onPlate: true, scale: 0.96 },
  { id: 'banana', bracha: 'haadama', label: 'Banana', src: pesachFood('banana'), onPlate: true, scale: 1.02 },
  { id: 'watermelon', bracha: 'haadama', label: 'Watermelon', src: brachotFood('watermelon'), onPlate: true, scale: 1.02 },
  { id: 'tomato', bracha: 'haadama', label: 'Tomato', src: brachotFood('tomato'), onPlate: true, scale: 0.94 },
  { id: 'strawberry', bracha: 'haadama', label: 'Strawberry', src: brachotFood('strawberry'), onPlate: true, scale: 0.94 },
  { id: 'corn', bracha: 'haadama', label: 'Corn on the cob', src: brachotFood('corn'), onPlate: true, scale: 1.02 },
  { id: 'broccoli', bracha: 'haadama', label: 'Broccoli', src: brachotFood('broccoli'), onPlate: true, scale: 0.98 },

  // Shehakol (water, dairy, eggs, sweets, meat — 8)
  { id: 'water', bracha: 'shehakol', label: 'Glass of water', src: brachotFood('water'), onPlate: false, scale: 1.02 },
  { id: 'cheese', bracha: 'shehakol', label: 'Cheese', src: pesachFood('cheese'), onPlate: true, scale: 0.96 },
  { id: 'egg', bracha: 'shehakol', label: 'Egg', src: pesachFood('egg'), onPlate: true, scale: 0.88 },
  { id: 'chocolate', bracha: 'shehakol', label: 'Chocolate bar', src: brachotFood('chocolate'), onPlate: true, scale: 0.98 },
  { id: 'milk', bracha: 'shehakol', label: 'Glass of milk', src: brachotFood('milk'), onPlate: false, scale: 1.02 },
  { id: 'icecream', bracha: 'shehakol', label: 'Bowl of ice cream', src: brachotFood('icecream'), onPlate: false, scale: 1.02 },
  { id: 'lollipop', bracha: 'shehakol', label: 'Lollipop', src: brachotFood('lollipop'), onPlate: true, scale: 0.98 },
  { id: 'chicken', bracha: 'shehakol', label: 'Chicken drumstick', src: brachotFood('chicken'), onPlate: true, scale: 1.0 },
] as const

export const BATCH_SIZE = 12

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const arr = items.slice()
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = arr[i]
    arr[i] = arr[j]
    arr[j] = tmp
  }
  return arr
}

/**
 * Deal a balanced batch of 12 distinct foods (2 per bracha), shuffled so the same
 * bracha avoids appearing back-to-back (including across batch boundaries).
 */
export function dealBrachotDeck(
  rng: () => number = Math.random,
  prevFood?: BrachotFood,
): BrachotFood[] {
  const picked: BrachotFood[] = []
  for (const bracha of BRACHOT) {
    const pool = shuffle(
      BRACHOT_FOODS.filter((f) => f.bracha === bracha.id),
      rng,
    )
    picked.push(pool[0], pool[1])
  }

  const deck = shuffle(picked, rng)
  if (prevFood && (deck[0].id === prevFood.id || deck[0].bracha === prevFood.bracha)) {
    const swapIdx = deck.findIndex((f) => f.id !== prevFood.id && f.bracha !== prevFood.bracha)
    if (swapIdx > 0) {
      const tmp = deck[0]
      deck[0] = deck[swapIdx]
      deck[swapIdx] = tmp
    }
  }

  // Soft pass to separate adjacent foods with the same bracha.
  for (let pass = 0; pass < 3; pass++) {
    let swapped = false
    for (let i = 1; i < deck.length; i++) {
      if (deck[i].bracha === deck[i - 1].bracha) {
        const alt = deck.findIndex(
          (cand, idx) =>
            idx !== i &&
            idx !== i - 1 &&
            cand.bracha !== deck[i - 1].bracha &&
            (idx > 0 || !prevFood || (deck[i].id !== prevFood.id && deck[i].bracha !== prevFood.bracha)) &&
            (idx === 0 || deck[idx - 1].bracha !== deck[i].bracha) &&
            (idx === deck.length - 1 || deck[idx + 1].bracha !== deck[i].bracha),
        )
        if (alt >= 0) {
          const tmp = deck[i]
          deck[i] = deck[alt]
          deck[alt] = tmp
          swapped = true
        }
      }
    }
    if (!swapped) break
  }

  return deck
}
