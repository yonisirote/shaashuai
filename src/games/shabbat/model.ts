import { clamp } from '../../engine/physics'

export const TRACK_LENGTH = 2100
export const START_SPEED = 26
export const FINISH_SPEED = 36
export const JUMP_DURATION = 2.1
export const STUMBLE_DURATION = 0.7
export const STUMBLE_SPEED_FACTOR = 0.55
/** Window (seconds) in which a jump pressed just before landing is remembered. */
export const JUMP_BUFFER = 0.1

/** Normalised clearances (fraction of the jump arc, 1 = apex). */
export const LOW_OBSTACLE_HEIGHT = 0.3
export const HIGH_OBSTACLE_HEIGHT = 0.62
export const LOW_WALLET_HEIGHT = 0.12
export const HIGH_WALLET_HEIGHT = 0.42
export const CAR_HEIGHT = 0.52
export const HIGH_REWARD_HEIGHT = 0.38
/** Low rewards are scooped up only while the boy is still near the ground. */
export const LOW_REWARD_MAX_HEIGHT = 0.3

export const REWARD_IDS = ['challah', 'candles', 'kiddush', 'siddur'] as const
export const OBSTACLE_IDS = ['wallet', 'phone', 'laptop', 'car'] as const
export type RewardId = (typeof REWARD_IDS)[number]
export type ObstacleId = (typeof OBSTACLE_IDS)[number]
export type FeatureBand = 'low' | 'high'

/** Half-width (track units) of the collision/pickup window around a feature. */
export const OBSTACLE_HALF_WIDTH: Record<ObstacleId, number> = {
  wallet: 2.6,
  phone: 2.4,
  laptop: 3.2,
  car: 4.8,
}
export const REWARD_HALF_WIDTH = 4

export type CourseFeature =
  | { kind: 'reward'; id: RewardId; band: FeatureBand; x: number; clearance: number }
  | { kind: 'obstacle'; id: ObstacleId; band: FeatureBand; x: number; clearance: number }

export interface RunnerState {
  seed: number
  x: number
  speed: number
  /** Seconds since takeoff, or -1 when grounded. */
  jumpTime: number
  /** Remaining seconds of the buffered jump press. */
  jumpBuffer: number
  stumbleTimer: number
  time: number
  stepAccum: number
  /** Every collected reward in pickup order (may repeat ids). */
  collected: RewardId[]
  /** Distinct rewards in first-collected order. */
  uniqueRewards: RewardId[]
  /** Indices of features already collected / bumped. */
  consumed: number[]
  finished: boolean
  finishTime: number
}

export type StepEvent =
  | { type: 'jump' }
  | { type: 'land' }
  | { type: 'step' }
  | { type: 'collect'; reward: RewardId; featureIndex: number }
  | { type: 'stumble'; obstacle: ObstacleId; featureIndex: number }
  | { type: 'finish' }

export interface RunnerStepResult {
  events: StepEvent[]
}

export function jumpHeight(progress: number): number {
  return Math.sin(Math.PI * clamp(progress, 0, 1))
}

export function isAirborne(state: RunnerState): boolean {
  return state.jumpTime >= 0
}

export function runnerJumpProgress(state: RunnerState): number {
  return state.jumpTime < 0 ? 0 : clamp(state.jumpTime / JUMP_DURATION, 0, 1)
}

export function runnerHeight(state: RunnerState): number {
  return state.jumpTime < 0 ? 0 : jumpHeight(runnerJumpProgress(state))
}
