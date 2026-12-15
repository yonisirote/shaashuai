import { mulberry32 } from '../../engine/painter'
import {
  CAR_HEIGHT,
  FINISH_SPEED,
  HIGH_OBSTACLE_HEIGHT,
  HIGH_REWARD_HEIGHT,
  HIGH_WALLET_HEIGHT,
  JUMP_BUFFER,
  JUMP_DURATION,
  LOW_OBSTACLE_HEIGHT,
  LOW_REWARD_MAX_HEIGHT,
  LOW_WALLET_HEIGHT,
  OBSTACLE_HALF_WIDTH,
  OBSTACLE_IDS,
  REWARD_HALF_WIDTH,
  REWARD_IDS,
  START_SPEED,
  STUMBLE_DURATION,
  STUMBLE_SPEED_FACTOR,
  TRACK_LENGTH,
  runnerHeight,
  type CourseFeature,
  type FeatureBand,
  type ObstacleId,
  type RewardId,
  type RunnerState,
  type RunnerStepResult,
  type StepEvent,
} from './model'

export { mulberry32 }

const COURSE_START = 160
const COURSE_END = TRACK_LENGTH - 150
const MIN_GAP = 140
const MAX_GAP = 170
const GAP_AFTER_HIGH_REWARD = 150
const FEATURE_COUNT = 13
const MAX_DT = 0.05
const STEP_DISTANCE = 6

export function obstacleClearance(id: ObstacleId, band: FeatureBand): number {
  if (id === 'car') return CAR_HEIGHT
  if (id === 'wallet') return band === 'high' ? HIGH_WALLET_HEIGHT : LOW_WALLET_HEIGHT
  return band === 'high' ? HIGH_OBSTACLE_HEIGHT : LOW_OBSTACLE_HEIGHT
}

type Slot =
  | { kind: 'reward'; id: RewardId; band: FeatureBand }
  | { kind: 'obstacle'; id: ObstacleId; band: FeatureBand }

function shuffle<T>(items: T[], rng: () => number): T[] {
  const out = items.slice()
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const t = out[i]
    out[i] = out[j]
    out[j] = t
  }
  return out
}

/** Deterministic course: all 12 core features appear, plus one balanced extra. */
export function createCourse(seed: number): CourseFeature[] {
  const rng = mulberry32(seed)
  const slots: Slot[] = []
  for (const id of REWARD_IDS) {
    slots.push({ kind: 'reward', id, band: 'low' })
    slots.push({ kind: 'reward', id, band: 'high' })
  }
  for (const id of OBSTACLE_IDS) slots.push({ kind: 'obstacle', id, band: 'low' })

  // Extras balance the mix: a high obstacle (never a car) or a repeat reward.
  const extraObstacle: ObstacleId[] = ['wallet', 'phone', 'laptop']
  for (let i = slots.length; i < FEATURE_COUNT; i++) {
    if (rng() < 0.5) {
      slots.push({
        kind: 'obstacle',
        id: extraObstacle[Math.floor(rng() * extraObstacle.length)],
        band: 'high',
      })
    } else {
      slots.push({
        kind: 'reward',
        id: REWARD_IDS[Math.floor(rng() * REWARD_IDS.length)],
        band: rng() < 0.5 ? 'low' : 'high',
      })
    }
  }

  // Keep two obstacles from landing back-to-back where possible.
  let order = shuffle(slots, rng)
  for (let attempt = 0; attempt < 24; attempt++) {
    let bad = false
    for (let i = 1; i < order.length; i++) {
      if (order[i].kind === 'obstacle' && order[i - 1].kind === 'obstacle' && order[i].id === order[i - 1].id) bad = true
    }
    if (!bad) break
    order = shuffle(slots, rng)
  }

  const lowerGap = (i: number) => {
    const prev = order[i]
    return prev.kind === 'reward' && prev.band === 'high' ? GAP_AFTER_HIGH_REWARD : MIN_GAP
  }
  const gaps: number[] = []
  const budget = COURSE_END - COURSE_START
  for (let attempt = 0; attempt < 80; attempt++) {
    gaps.length = 0
    let sum = 0
    for (let i = 0; i < order.length - 1; i++) {
      const lo = lowerGap(i)
      const g = lo + rng() * (MAX_GAP - lo)
      gaps.push(g)
      sum += g
    }
    if (sum <= budget) break
    gaps.length = 0
  }
  if (gaps.length === 0) {
    for (let i = 0; i < order.length - 1; i++) gaps.push(lowerGap(i))
  }

  const course: CourseFeature[] = []
  let x = COURSE_START
  for (let i = 0; i < order.length; i++) {
    const s = order[i]
    if (s.kind === 'reward') {
      course.push({
        kind: 'reward',
        id: s.id,
        band: s.band,
        x,
        clearance: s.band === 'high' ? HIGH_REWARD_HEIGHT : LOW_REWARD_MAX_HEIGHT,
      })
    } else {
      course.push({ kind: 'obstacle', id: s.id, band: s.band, x, clearance: obstacleClearance(s.id, s.band) })
    }
    x += gaps[i] ?? 0
  }
  return course
}

export function createInitialRunner(seed = 1): RunnerState {
  return {
    seed,
    x: 0,
    speed: START_SPEED,
    jumpTime: -1,
    jumpBuffer: 0,
    stumbleTimer: 0,
    time: 0,
    stepAccum: 0,
    collected: [],
    uniqueRewards: [],
    consumed: [],
    finished: false,
    finishTime: 0,
  }
}

/** Starts a jump, or buffers the press for 100ms if still airborne. Returns true if takeoff happened. */
export function jumpRunner(state: RunnerState): boolean {
  if (state.finished) return false
  if (state.jumpTime >= 0) {
    state.jumpBuffer = JUMP_BUFFER
    return false
  }
  state.jumpTime = 0
  state.jumpBuffer = 0
  return true
}

export function runnerSpeed(state: RunnerState): number {
  const base = START_SPEED + (FINISH_SPEED - START_SPEED) * Math.min(1, state.x / TRACK_LENGTH)
  return state.stumbleTimer > 0 ? base * STUMBLE_SPEED_FACTOR : base
}

export function stepRunner(state: RunnerState, course: readonly CourseFeature[], dtRaw: number): RunnerStepResult {
  const events: StepEvent[] = []
  const dt = Math.min(Math.max(dtRaw, 0), MAX_DT)
  state.time += dt

  if (state.finished) {
    state.finishTime += dt
    state.speed = 0
    return { events }
  }

  if (state.jumpBuffer > 0) state.jumpBuffer = Math.max(0, state.jumpBuffer - dt)
  if (state.stumbleTimer > 0) state.stumbleTimer = Math.max(0, state.stumbleTimer - dt)

  // Jump arc.
  if (state.jumpTime >= 0) {
    state.jumpTime += dt
    if (state.jumpTime >= JUMP_DURATION) {
      state.jumpTime = -1
      events.push({ type: 'land' })
      if (state.jumpBuffer > 0) {
        state.jumpBuffer = 0
        state.jumpTime = 0
        events.push({ type: 'jump' })
      }
    }
  }

  // Advance (never blocked, only slowed).
  state.speed = runnerSpeed(state)
  const prevX = state.x
  state.x = Math.min(TRACK_LENGTH, state.x + state.speed * dt)
  if (state.jumpTime < 0) {
    state.stepAccum += state.x - prevX
    if (state.stepAccum >= STEP_DISTANCE) {
      state.stepAccum -= STEP_DISTANCE
      events.push({ type: 'step' })
    }
  }

  const h = runnerHeight(state)
  for (let i = 0; i < course.length; i++) {
    const f = course[i]
    if (f.x > state.x + 8) break
    if (state.consumed.includes(i)) continue
    if (f.kind === 'reward') {
      if (Math.abs(f.x - state.x) > REWARD_HALF_WIDTH) continue
      const reachable = f.band === 'high' ? h >= HIGH_REWARD_HEIGHT : h <= LOW_REWARD_MAX_HEIGHT
      if (!reachable) continue
      state.consumed.push(i)
      state.collected.push(f.id)
      if (!state.uniqueRewards.includes(f.id)) state.uniqueRewards.push(f.id)
      events.push({ type: 'collect', reward: f.id, featureIndex: i })
    } else {
      if (Math.abs(f.x - state.x) > OBSTACLE_HALF_WIDTH[f.id]) continue
      if (h >= f.clearance) continue
      state.consumed.push(i)
      state.stumbleTimer = STUMBLE_DURATION
      events.push({ type: 'stumble', obstacle: f.id, featureIndex: i })
    }
  }

  if (state.x >= TRACK_LENGTH) {
    state.x = TRACK_LENGTH
    state.finished = true
    state.finishTime = 0
    state.speed = 0
    state.jumpTime = -1
    state.jumpBuffer = 0
    state.stumbleTimer = 0
    events.push({ type: 'finish' })
  }

  return { events }
}
