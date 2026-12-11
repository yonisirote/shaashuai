/**
 * Deterministic, no-fail Shabbat runner simulation.
 *
 * The runner is fixed near the left edge of the stage and the world scrolls
 * past from right to left. This module owns the seeded course, the jump arc and
 * all collision/reward resolution. It is intentionally framework-free so React
 * can simply render the returned state. Every exported mutator takes a state
 * and returns a new state (or the same state when an action is not allowed).
 */

import {
  JUMP_DURATION,
  jumpHeight,
  type Elevation,
  type ObstacleKind,
  type RewardKind,
  type RunnerEvent,
  type RunnerState,
  type TrackObject,
  type TrackObjectKind,
} from './model'

/** Total route length in track units. At the speeds below a clean run takes ~68s. */
export const TRACK_LENGTH = 2100

/** A gentle auto-run ramp: 26 units/s at the start up to 36 at the finish. */
const START_SPEED = 26
const FINISH_SPEED = 36

/** Loading a stalled browser tab must not teleport the boy through the course. */
const MAX_DELTA_SECONDS = 0.1

/** A collision triggers one short, no-fail slowdown. */
const STUMBLE_DURATION = 0.7
const STUMBLE_SPEED_FACTOR = 0.55

/** Jump heights needed to clear each kind of object. */
const LOW_OBSTACLE_HEIGHT = 0.3
const HIGH_OBSTACLE_HEIGHT = 0.62
const LOW_WALLET_HEIGHT = 0.12
const HIGH_WALLET_HEIGHT = 0.42
const CAR_HEIGHT = 0.52
const HIGH_REWARD_HEIGHT = 0.38

/**
 * Course generation: start distance, calm run-out and beat spacing.
 *
 * Beats are 140–170 units apart (700–850px at the scene's 5px per unit), which
 * spreads the objects out visually while leaving the 2.1-second jump arc room
 * to land between features.
 */
const COURSE_START = 110
const COURSE_END_PADDING = 80
const BEAT_MIN_SPACING = 140
const BEAT_MAX_SPACING = 170
/** A high reward needs a jump, so leave extra room to land before the next beat. */
const HIGH_REWARD_FOLLOW_UP_SPACING = 150
const DEFAULT_SEED = 7

const OBSTACLE_KINDS: ObstacleKind[] = ['phone', 'wallet', 'laptop', 'car']
const REWARD_KINDS: RewardKind[] = ['siddur', 'candles', 'challah', 'kiddush']

interface CourseFeature {
  type: TrackObject['type']
  kind: TrackObjectKind
  elevation: Elevation
}

/**
 * Guaranteed content for every seeded course:
 *
 * - Each reward has one low and one high placement, so every kind can be picked
 *   up both by simply running through it and by timing a jump (8 features).
 * - Each obstacle kind, including the car, has one ground-level placement (4
 *   features). Cars are always ground-based, and every obstacle is still
 *   jumpable because there is no sideways movement in this side-scrolling
 *   runner.
 *
 * All 12 guaranteed features fit before the run-out even at the widest beat
 * spacing, so every seed includes the full set.
 */
const GUARANTEED_FEATURES: CourseFeature[] = [
  ...REWARD_KINDS.flatMap((kind) => [
    { type: 'reward' as const, kind, elevation: 'low' as const },
    { type: 'reward' as const, kind, elevation: 'high' as const },
  ]),
  ...OBSTACLE_KINDS.map((kind) => ({
    type: 'obstacle' as const,
    kind,
    elevation: 'low' as const,
  })),
]

/* -------------------------------------------------------------------------- */
/* Seeded course generation                                                   */
/* -------------------------------------------------------------------------- */

/** Small, fast, deterministic PRNG (mulberry32). */
function makeRandom(seed: number): () => number {
  let value = Number.isFinite(seed) ? seed >>> 0 : DEFAULT_SEED
  return () => {
    value = (value + 0x6d2b79f5) >>> 0
    let t = value
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffled<T>(items: T[], random: () => number): T[] {
  const copy = items.slice()
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const swap = copy[i]
    copy[i] = copy[j]
    copy[j] = swap
  }
  return copy
}

function pickOne<T>(items: T[], random: () => number): T {
  return items[Math.floor(random() * items.length)]
}

/** Extra features after the guaranteed bag is empty keep the course lively. */
function randomFeature(random: () => number): CourseFeature {
  if (random() < 0.5) {
    return {
      type: 'reward',
      kind: pickOne(REWARD_KINDS, random),
      elevation: random() < 0.5 ? 'low' : 'high',
    }
  }

  const kind = pickOne(OBSTACLE_KINDS, random)
  return {
    type: 'obstacle',
    kind,
    elevation: kind === 'car' ? 'low' : random() < 0.5 ? 'low' : 'high',
  }
}

/**
 * Build a deterministic, varied side-scrolling course.
 *
 * Features sit on evenly paced beats, one feature per beat, with 140–170 units
 * between beats (700–850px). That cadence spreads the objects out while still
 * giving the 2.1-second jump arc room to land before the next feature, including
 * after a high reward that required jumping. The guaranteed bag guarantees one
 * low and one high placement for every reward kind plus one placement for every
 * obstacle kind, and its 12 features still fit before the run-out even at
 * maximum spacing: the last guaranteed beat lands at most at
 * COURSE_START + 11 * BEAT_MAX_SPACING = 110 + 11 * 170 = 1980, inside the
 * TRACK_LENGTH - COURSE_END_PADDING = 2100 - 80 = 2020 cutoff with 40 units to
 * spare. (High rewards force only 150-unit minimum follow-ups, whose 170-unit
 * maximum still matches the worst case, so this bound covers every shuffled
 * order.)
 */
function createCourse(seed: number): TrackObject[] {
  const random = makeRandom(seed)

  // Shuffle the guaranteed content so its order varies by seed. Once the bag
  // is empty, random extras keep the course varied.
  const featureBag = shuffled(GUARANTEED_FEATURES, random)

  const objects: TrackObject[] = []
  let beatDistance = COURSE_START
  while (beatDistance <= TRACK_LENGTH - COURSE_END_PADDING) {
    const feature = featureBag.pop() ?? randomFeature(random)
    objects.push({
      id: objects.length + 1,
      type: feature.type,
      kind: feature.kind,
      distance: beatDistance,
      elevation: feature.elevation,
      status: 'upcoming',
    })

    // Normal beats are 140–170 units apart. After a high reward we hold the
    // follow-up to at least 150 units so the runner can land again before the
    // next feature even when the random spacing would have been tighter.
    const highReward =
      feature.type === 'reward' && feature.elevation === 'high'
    const minSpacing = highReward
      ? HIGH_REWARD_FOLLOW_UP_SPACING
      : BEAT_MIN_SPACING
    beatDistance +=
      minSpacing + random() * (BEAT_MAX_SPACING - minSpacing)
  }

  // Beats are generated in ascending distance order; stable ids keep resolution
  // and debugging repeatable.
  return objects
}

/* -------------------------------------------------------------------------- */
/* Public API                                                                 */
/* -------------------------------------------------------------------------- */

/**
 * Create a fresh run. The optional seed makes the whole course reproducible;
 * the same seed always produces the same objects.
 */
export function createRunnerState(seed: number = DEFAULT_SEED): RunnerState {
  return {
    distance: 0,
    elapsed: 0,
    jumpTime: -1,
    stumbleTime: 0,
    objects: createCourse(seed),
    collected: [],
    finished: false,
  }
}

/**
 * Start a jump only from the ground. The jump cannot be interrupted or queued
 * mid-air, and does nothing after the finish.
 */
export function startJump(state: RunnerState): RunnerState {
  if (state.finished || state.jumpTime >= 0) return state
  return { ...state, jumpTime: 0 }
}

/** Current forward speed, easing gently from START_SPEED to FINISH_SPEED. */
function forwardSpeed(distance: number): number {
  const progress = Math.min(1, Math.max(0, distance / TRACK_LENGTH))
  return START_SPEED + (FINISH_SPEED - START_SPEED) * progress
}

/** Height needed to clear an obstacle, based on its kind and elevation. */
function obstacleClearance(object: TrackObject): number {
  if (object.kind === 'car') return CAR_HEIGHT
  // Wallet and car art is shorter than the phone/laptop at the same scale.
  if (object.kind === 'wallet') {
    return object.elevation === 'high' ? HIGH_WALLET_HEIGHT : LOW_WALLET_HEIGHT
  }
  return object.elevation === 'high' ? HIGH_OBSTACLE_HEIGHT : LOW_OBSTACLE_HEIGHT
}

/**
 * Advance the side-scrolling simulation by `deltaSeconds`.
 *
 * Returns the next state plus any events that happened during this step. Each
 * track object resolves at most once (its status stops being "upcoming"), the
 * collected list stays unique, and the finish event is emitted exactly once.
 * The returned state is always a new object unless the run is already finished.
 */
export function advanceRunner(
  state: RunnerState,
  deltaSeconds: number,
): { state: RunnerState; events: RunnerEvent[] } {
  // Frozen after the finish: no distance, no actions, no repeated finish event.
  if (state.finished) return { state, events: [] }
  if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) {
    return { state, events: [] }
  }

  // Clamp stalls so a backgrounded tab cannot skip features or the finish.
  const dt = Math.min(deltaSeconds, MAX_DELTA_SECONDS)
  const events: RunnerEvent[] = []

  // A stumble briefly softens forward progress, then recovers on its own.
  const speed =
    forwardSpeed(state.distance) *
    (state.stumbleTime > 0 ? STUMBLE_SPEED_FACTOR : 1)
  const distance = Math.min(TRACK_LENGTH, state.distance + speed * dt)

  // Advance the jump arc; -1 means the boy is grounded again.
  let jumpTime = state.jumpTime
  if (jumpTime >= 0) {
    jumpTime += dt
    if (jumpTime >= JUMP_DURATION) jumpTime = -1
  }

  const stumbleTime = Math.max(0, state.stumbleTime - dt)
  const height = jumpHeight({ jumpTime })

  // Resolve every object the runner has reached this frame. Spacing and the dt
  // clamp normally resolve one beat at a time, but this also handles catch-up
  // safely: objects already resolved no longer have "upcoming" status.
  let nextObjects: TrackObject[] | null = null
  let nextCollected: RewardKind[] | null = null
  let hitThisFrame = false

  for (let index = 0; index < state.objects.length; index++) {
    const object = state.objects[index]
    if (object.status !== 'upcoming' || object.distance > distance) continue

    let status: TrackObject['status']

    if (object.type === 'reward') {
      // Low rewards can be run straight through; high rewards need a jump.
      const requiredHeight =
        object.elevation === 'high' ? HIGH_REWARD_HEIGHT : 0
      if (height >= requiredHeight) {
        status = 'collected'
        events.push({ type: 'collect', kind: object.kind as RewardKind })
        if (nextCollected === null) {
          nextCollected = state.collected.slice()
        }
        // Collected rewards stay unique and keep first-collection order.
        if (!nextCollected.includes(object.kind as RewardKind)) {
          nextCollected.push(object.kind as RewardKind)
        }
      } else {
        status = 'missed'
      }
    } else {
      // Every obstacle is jumpable in this side-scrolling course.
      if (height >= obstacleClearance(object)) {
        status = 'cleared'
      } else {
        status = 'hit'
        hitThisFrame = true
        events.push({ type: 'stumble', kind: object.kind as ObstacleKind })
      }
    }

    if (nextObjects === null) nextObjects = state.objects.slice()
    nextObjects[index] = { ...object, status }
  }

  const objects = nextObjects ?? state.objects
  const collected = nextCollected ?? state.collected

  // One collision means one stumble and one stumble event. A fresh hit while
  // already stumbling simply refreshes the gentle slowdown window.
  const nextStumbleTime = hitThisFrame
    ? Math.max(stumbleTime, STUMBLE_DURATION)
    : stumbleTime

  const finished = distance >= TRACK_LENGTH
  if (finished) events.push({ type: 'finish' })

  return {
    state: {
      distance,
      elapsed: state.elapsed + dt,
      jumpTime,
      stumbleTime: nextStumbleTime,
      objects,
      collected,
      finished,
    },
    events,
  }
}
