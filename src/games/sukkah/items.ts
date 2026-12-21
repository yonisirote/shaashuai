import palm from '../../assets/art/sukkah/palm.webp'
import bamboo from '../../assets/art/sukkah/bamboo.webp'
import pine from '../../assets/art/sukkah/pine.webp'
import reedMat from '../../assets/art/sukkah/reed-mat.webp'
import woodPanels from '../../assets/art/sukkah/wood-panels.webp'
import stone from '../../assets/art/sukkah/stone.webp'
import bricks from '../../assets/art/sukkah/bricks.webp'
import tiedCurtain from '../../assets/art/sukkah/tied-curtain.webp'
import metal from '../../assets/art/sukkah/metal.webp'
import looseTowel from '../../assets/art/sukkah/loose-towel.webp'
import balloons from '../../assets/art/sukkah/balloons.webp'
import plasticTarp from '../../assets/art/sukkah/plastic-tarp.webp'
import woodenStool from '../../assets/art/sukkah/wooden-stool.webp'

export type ItemId =
  // Kosher sturdy walls (any sturdy material that stands in the wind)
  | 'wood-panels'
  | 'bricks'
  | 'stone'
  | 'tied-curtain'
  | 'metal-wall'
  // Non-kosher flimsy walls (blow away in the wind)
  | 'loose-towel'
  | 'balloons'
  // Kosher natural cut schach (grows from ground, cut, not a utensil)
  | 'palm'
  | 'bamboo'
  | 'pine'
  | 'reed-mat'
  // Non-kosher schach (metal, plastic tarp, finished wooden utensil)
  | 'metal-schach'
  | 'plastic-tarp'
  | 'wooden-stool'

export type ItemRole = 'wall' | 'schach'
export type RejectKind = 'wind' | 'not-plant' | 'blocks-sky' | 'utensil'

export interface SukkahItem {
  id: ItemId
  role: ItemRole
  /** Halachically kosher for this role. */
  valid: boolean
  /** Accessible description for screen readers only. */
  label: string
  /** Why an invalid item is rejected (drives visual feedback like wind gusts). */
  rejectKind?: RejectKind
  /** Pre-baked 640x480 sprite. */
  src: string
}

export const WALL_ITEMS: readonly SukkahItem[] = [
  { id: 'wood-panels', role: 'wall', valid: true, label: 'Wood planks', src: woodPanels },
  { id: 'loose-towel', role: 'wall', valid: false, rejectKind: 'wind', label: 'Unsecured hanging towel', src: looseTowel },
  { id: 'bricks', role: 'wall', valid: true, label: 'Bricks', src: bricks },
  { id: 'tied-curtain', role: 'wall', valid: true, label: 'Tightly tied canvas wall', src: tiedCurtain },
  { id: 'balloons', role: 'wall', valid: false, rejectKind: 'wind', label: 'Balloons', src: balloons },
  { id: 'stone', role: 'wall', valid: true, label: 'Stone blocks', src: stone },
  { id: 'metal-wall', role: 'wall', valid: true, label: 'Sturdy metal panel', src: metal },
]

export const SCHACH_ITEMS: readonly SukkahItem[] = [
  { id: 'palm', role: 'schach', valid: true, label: 'Palm fronds', src: palm },
  { id: 'metal-schach', role: 'schach', valid: false, rejectKind: 'not-plant', label: 'Metal bars', src: metal },
  { id: 'bamboo', role: 'schach', valid: true, label: 'Bamboo poles', src: bamboo },
  { id: 'plastic-tarp', role: 'schach', valid: false, rejectKind: 'blocks-sky', label: 'Plastic tarp', src: plasticTarp },
  { id: 'pine', role: 'schach', valid: true, label: 'Pine branches', src: pine },
  { id: 'wooden-stool', role: 'schach', valid: false, rejectKind: 'utensil', label: 'Wooden stool', src: woodenStool },
  { id: 'reed-mat', role: 'schach', valid: true, label: 'Woven reed schach mat', src: reedMat },
]

export const ITEMS: readonly SukkahItem[] = [...WALL_ITEMS, ...SCHACH_ITEMS]

export const ITEM_BY_ID: Readonly<Record<ItemId, SukkahItem>> = Object.fromEntries(
  ITEMS.map((it) => [it.id, it]),
) as Record<ItemId, SukkahItem>

export const SPRITE_W = 640
export const SPRITE_H = 480
