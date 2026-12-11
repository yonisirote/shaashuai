import { ShabbatScene } from '../shabbat/ShabbatScene'
import { SHABBAT_STAGE, type RunnerState } from '../shabbat/model'

/**
 * A calm mid-run glimpse: the boy, the shul ahead, one ground obstacle and one
 * high challah that is clearly a jump away. The still uses a representative
 * slice of the much wider open street between course features.
 */
const PREVIEW_STATE: RunnerState = {
  distance: 90,
  elapsed: 0,
  jumpTime: -1,
  stumbleTime: 0,
  objects: [
    {
      id: 1,
      type: 'obstacle',
      kind: 'phone',
      distance: 134,
      elevation: 'low',
      status: 'upcoming',
    },
    {
      id: 2,
      type: 'reward',
      kind: 'challah',
      distance: 230,
      elevation: 'high',
      status: 'upcoming',
    },
  ],
  collected: [],
  finished: false,
}

export function ShabbatPreview({ className = '' }: { className?: string }) {
  return (
    <div
      className={`relative w-full overflow-hidden ${className}`}
      style={{ aspectRatio: `${SHABBAT_STAGE.w} / ${SHABBAT_STAGE.h}` }}
    >
      <ShabbatScene state={PREVIEW_STATE} preview />
    </div>
  )
}
