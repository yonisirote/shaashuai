/** Shared model for the side-scrolling Shabbat runner. */

export const SHABBAT_STAGE = { w: 1200, h: 760 } as const

/** The boy stays pinned near the left of the stage while the world scrolls by. */
export const RUNNER_X = 250
export const PLAYER_GROUND_Y = 610

/** How much of the road ahead is visible, in track units. */
export const VIEW_DISTANCE = 230
/** A long, floaty jump arc: the boy stays airborne for 2.1 seconds. */
export const JUMP_DURATION = 2.1

export type ObstacleKind = 'phone' | 'wallet' | 'laptop' | 'car'
export type RewardKind = 'siddur' | 'candles' | 'challah' | 'kiddush'
export type TrackObjectKind = ObstacleKind | RewardKind
export type TrackObjectStatus = 'upcoming' | 'cleared' | 'hit' | 'collected' | 'missed'

/** Low objects are run-through/ground-level; high objects are raised or jump-height. */
export type Elevation = 'low' | 'high'

export interface TrackObject {
  id: number
  type: 'obstacle' | 'reward'
  kind: TrackObjectKind
  /** Absolute distance along the side-scrolling course, in RunnerState.distance units. */
  distance: number
  elevation: Elevation
  status: TrackObjectStatus
}

export interface RunnerState {
  distance: number
  elapsed: number
  /** Seconds since the jump began; -1 means both feet are on the ground. */
  jumpTime: number
  /** Seconds left in a gentle, no-fail stumble. */
  stumbleTime: number
  objects: TrackObject[]
  /** Unique rewards, in first-collection order. */
  collected: RewardKind[]
  finished: boolean
}

export type RunnerEvent =
  | { type: 'collect'; kind: RewardKind }
  | { type: 'stumble'; kind: ObstacleKind }
  | { type: 'finish' }

/**
 * A sine arc: the boy rises quickly off the ground and floats back down for a
 * soft landing. A negative jump time means he is standing still.
 */
export function jumpHeight(state: Pick<RunnerState, 'jumpTime'>) {
  if (state.jumpTime < 0 || state.jumpTime >= JUMP_DURATION) return 0
  return Math.max(0, Math.sin((state.jumpTime / JUMP_DURATION) * Math.PI))
}
