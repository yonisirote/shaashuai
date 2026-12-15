import palm from '../../assets/art/sukkah/palm.webp'
import bamboo from '../../assets/art/sukkah/bamboo.webp'
import pine from '../../assets/art/sukkah/pine.webp'
import log from '../../assets/art/sukkah/log.webp'
import woodPanels from '../../assets/art/sukkah/wood-panels.webp'
import stone from '../../assets/art/sukkah/stone.webp'
import bricks from '../../assets/art/sukkah/bricks.webp'
import metal from '../../assets/art/sukkah/metal.webp'
import bucket from '../../assets/art/sukkah/bucket.webp'
import box from '../../assets/art/sukkah/box.webp'

export type ItemId =
  | 'palm'
  | 'bamboo'
  | 'pine'
  | 'log'
  | 'wood-panels'
  | 'stone'
  | 'bricks'
  | 'metal'
  | 'bucket'
  | 'box'

export type ItemRole = 'wall' | 'schach'

export interface SukkahItem {
  id: ItemId
  role: ItemRole
  /** Halachically kosher for this role. */
  valid: boolean
  /** Pre-baked 640x480 sprite. */
  src: string
}

export const ITEMS: readonly SukkahItem[] = [
  { id: 'palm', role: 'schach', valid: true, src: palm },
  { id: 'bamboo', role: 'schach', valid: true, src: bamboo },
  { id: 'pine', role: 'schach', valid: true, src: pine },
  { id: 'log', role: 'schach', valid: true, src: log },
  { id: 'wood-panels', role: 'wall', valid: true, src: woodPanels },
  { id: 'stone', role: 'wall', valid: true, src: stone },
  { id: 'bricks', role: 'wall', valid: true, src: bricks },
  { id: 'metal', role: 'schach', valid: false, src: metal },
  { id: 'bucket', role: 'schach', valid: false, src: bucket },
  { id: 'box', role: 'wall', valid: false, src: box },
]

export const ITEM_BY_ID: Readonly<Record<ItemId, SukkahItem>> = Object.fromEntries(
  ITEMS.map((it) => [it.id, it]),
) as Record<ItemId, SukkahItem>

export const SPRITE_W = 640
export const SPRITE_H = 480
