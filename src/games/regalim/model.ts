export type RegelId = 'pesach' | 'shavuot' | 'sukkot'

/** Cardinal direction bitmasks matching 90° clockwise rotation order. */
export const DIR_N = 1
export const DIR_E = 2
export const DIR_S = 4
export const DIR_W = 8

export type Dir = typeof DIR_N | typeof DIR_E | typeof DIR_S | typeof DIR_W

export type TileKind = 'straight' | 'elbow' | 'tee' | 'cross' | 'scenic'

export type ScenicKind =
  | 'wildflowers'
  | 'pond'
  | 'wheat'
  | 'vineyard'
  | 'sukkah'
  | 'olive'

export interface TileDef {
  kind: TileKind
  /** Solved rotation in quarter-turns clockwise (0..3). */
  solutionRot: number
  /** Non-rotatable scenic landmark type when kind === 'scenic'. */
  scenic?: ScenicKind
  /** Whether a stream runs underneath this road tile (renders a stone bridge). */
  bridge?: boolean
  /** Optional fixed road tile (e.g. village gate or landmark archway). */
  locked?: boolean
}

export interface PortSpec {
  row: number
  col: number
  /** Side of the board edge this external port connects to. */
  side: Dir
}

export interface LevelVariant {
  cols: number
  rows: number
  /** One or more village starting entries on the left edge (side = DIR_W). */
  villages: readonly PortSpec[]
  /** Jerusalem gate exit on the right edge (side = DIR_E). */
  jerusalem: PortSpec
  /** Row-major grid of length rows * cols. */
  tiles: readonly TileDef[]
  /** Optional decorative river columns/cells drawn beneath bridges/ponds. */
  streamCells?: readonly [number, number][]
}

export interface RegelLevelSpec {
  id: RegelId
  index: 0 | 1 | 2
  ariaName: string
  variants: readonly LevelVariant[]
}

export interface GridTile {
  row: number
  col: number
  kind: TileKind
  /** Current logical quarter-turns clockwise (0..3). */
  rot: number
  /** Cumulative clockwise turns for smooth continuous spring rotation. */
  turns: number
  solutionRot: number
  scenic?: ScenicKind
  bridge?: boolean
  locked?: boolean
}

export interface PathStep {
  row: number
  col: number
  enterFrom: Dir
  exitTo: Dir
}

export interface ConnectivityResult {
  /** Tiles reachable from any village gate (keys: "r,c"). */
  connected: Set<string>
  /** Hop distance from nearest village for each connected tile. */
  depth: Map<string, number>
  /** Which village indices currently have a complete path to Jerusalem. */
  villageReached: boolean[]
  /** Shortest tile-by-tile path from each village to Jerusalem (null if not connected). */
  paths: (PathStep[] | null)[]
  /** True when EVERY village on the level connects to Jerusalem. */
  solved: boolean
  /** Maximum hop distance reached from any village (used for rising connect chimes). */
  maxDepth: number
}

export function tileKey(row: number, col: number): string {
  return `${row},${col}`
}

export function oppositeDir(d: Dir): Dir {
  if (d === DIR_N) return DIR_S
  if (d === DIR_E) return DIR_W
  if (d === DIR_S) return DIR_N
  return DIR_E
}

export function dirDelta(d: Dir): [number, number] {
  if (d === DIR_N) return [-1, 0]
  if (d === DIR_E) return [0, 1]
  if (d === DIR_S) return [1, 0]
  return [0, -1]
}

const BASE_MASK: Record<TileKind, number> = {
  straight: DIR_E | DIR_W,
  elbow: DIR_N | DIR_E,
  tee: DIR_N | DIR_E | DIR_W,
  cross: DIR_N | DIR_E | DIR_S | DIR_W,
  scenic: 0,
}

export function rotateMask(mask: number, quarterTurnsCW: number): number {
  const steps = ((quarterTurnsCW % 4) + 4) % 4
  let m = mask
  for (let i = 0; i < steps; i++) {
    let next = 0
    if (m & DIR_N) next |= DIR_E
    if (m & DIR_E) next |= DIR_S
    if (m & DIR_S) next |= DIR_W
    if (m & DIR_W) next |= DIR_N
    m = next
  }
  return m
}

export function tileOpenings(kind: TileKind, rot: number): number {
  return rotateMask(BASE_MASK[kind], rot)
}

export function isRotatable(tile: Pick<GridTile, 'kind' | 'locked'>): boolean {
  return tile.kind !== 'scenic' && !tile.locked
}

/* ---------------------------------------------------------- Shorthand DSL */

// Base masks:
// straight: rot 0 = E-W, rot 1 = N-S
// elbow:    rot 0 = N-E, rot 1 = E-S, rot 2 = S-W, rot 3 = W-N
// tee:      rot 0 = W-N-E, rot 1 = N-E-S, rot 2 = E-S-W, rot 3 = S-W-N
// cross:    rot 0 = N-E-S-W

const H = (bridge = false): TileDef => ({ kind: 'straight', solutionRot: 0, bridge })
const V = (bridge = false): TileDef => ({ kind: 'straight', solutionRot: 1, bridge })
const NE = (): TileDef => ({ kind: 'elbow', solutionRot: 0 })
const ES = (): TileDef => ({ kind: 'elbow', solutionRot: 1 })
const SW = (): TileDef => ({ kind: 'elbow', solutionRot: 2 })
const WN = (): TileDef => ({ kind: 'elbow', solutionRot: 3 })
const T_E = (): TileDef => ({ kind: 'tee', solutionRot: 1 }) // N-E-S
const SC = (scenic: ScenicKind): TileDef => ({ kind: 'scenic', solutionRot: 0, scenic })

/* ---------------------------------------------------------- 3 Regalim Levels */

/**
 * Level 1 — Pesach (Spring, 5x3, Easy+)
 * Bright Galilean spring hills, wildflowers, babbling brook bridge, winding path.
 */
const PESACH_VARIANT_A: LevelVariant = {
  cols: 5,
  rows: 3,
  villages: [{ row: 1, col: 0, side: DIR_W }],
  jerusalem: { row: 0, col: 4, side: DIR_E },
  streamCells: [
    [0, 2],
    [1, 2],
    [2, 2],
  ],
  // Solution path (12 tiles):
  // (1,0) W->S [SW] -> (2,0) N->E [NE] -> (2,1) W->N [WN] -> (1,1) S->N [V]
  // -> (0,1) S->E [ES] -> (0,2) W->E [H bridge] -> (0,3) W->S [SW] -> (1,3) N->S [V]
  // -> (2,3) N->E [NE] -> (2,4) W->N [WN] -> (1,4) S->N [V] -> (0,4) S->E [ES] -> Jerusalem!
  tiles: [
    SC('wildflowers'), ES(), H(true), SW(), ES(),
    SW(), V(), SC('pond'), V(), V(),
    NE(), WN(), SC('pond'), NE(), WN(),
  ],
}

const PESACH_VARIANT_B: LevelVariant = {
  cols: 5,
  rows: 3,
  villages: [{ row: 0, col: 0, side: DIR_W }],
  jerusalem: { row: 2, col: 4, side: DIR_E },
  streamCells: [
    [0, 2],
    [1, 2],
    [2, 2],
  ],
  // Solution path (11 tiles):
  // (0,0) W->E [H] -> (0,1) W->S [SW] -> (1,1) N->W [WN] -> (1,0) E->S [ES]
  // -> (2,0) N->E [NE] -> (2,1) W->E [H] -> (2,2) W->E [H bridge] -> (2,3) W->N [WN]
  // -> (1,3) S->E [ES] -> (1,4) W->S [SW] -> (2,4) N->E [NE] -> Jerusalem!
  tiles: [
    H(), SW(), SC('pond'), ES(), SC('wildflowers'),
    ES(), WN(), SC('pond'), ES(), SW(),
    NE(), H(), H(true), WN(), NE(),
  ],
}

/**
 * Level 2 — Shavuot / Bikkurim (Summer, 6x4, Medium+)
 * Golden wheat fields, grape vineyards, river crossing, winding 17-tile hillside road.
 */
const SHAVUOT_VARIANT_A: LevelVariant = {
  cols: 6,
  rows: 4,
  villages: [{ row: 1, col: 0, side: DIR_W }],
  jerusalem: { row: 2, col: 5, side: DIR_E },
  streamCells: [
    [0, 3],
    [1, 3],
    [2, 3],
    [3, 3],
  ],
  // Solution path (17 tiles):
  // (1,0) W->N [WN] -> (0,0) S->E [ES] -> (0,1) W->S [SW] -> (1,1) N->E [NE]
  // -> (1,2) W->S [SW] -> (2,2) N->W [WN] -> (2,1) E->S [ES] -> (3,1) N->E [NE]
  // -> (3,2) W->E [H] -> (3,3) W->E [H bridge] -> (3,4) W->N [WN] -> (2,4) S->N [V]
  // -> (1,4) S->N [V] -> (0,4) S->E [ES] -> (0,5) W->S [SW] -> (1,5) N->S [V]
  // -> (2,5) N->E [NE] -> Jerusalem!
  tiles: [
    ES(), SW(), SC('wheat'), SC('pond'), ES(), SW(),
    WN(), NE(), SW(), SC('pond'), V(), V(),
    SC('vineyard'), ES(), WN(), SC('pond'), V(), NE(),
    ES(), NE(), H(), H(true), WN(), SC('wheat'),
  ],
}

const SHAVUOT_VARIANT_B: LevelVariant = {
  cols: 6,
  rows: 4,
  villages: [{ row: 3, col: 0, side: DIR_W }],
  jerusalem: { row: 0, col: 5, side: DIR_E },
  streamCells: [
    [0, 2],
    [1, 2],
    [2, 2],
    [3, 2],
  ],
  // Solution path (17 tiles):
  // (3,0) W->N [WN] -> (2,0) S->E [ES] -> (2,1) W->N [WN] -> (1,1) S->W [SW]
  // -> (1,0) E->N [NE] -> (0,0) S->E [ES] -> (0,1) W->E [H] -> (0,2) W->E [H bridge]
  // -> (0,3) W->S [SW] -> (1,3) N->S [V] -> (2,3) N->E [NE] -> (2,4) W->S [SW]
  // -> (3,4) N->E [NE] -> (3,5) W->N [WN] -> (2,5) S->N [V] -> (1,5) S->N [V]
  // -> (0,5) S->E [ES] -> Jerusalem!
  tiles: [
    ES(), H(), H(true), SW(), SC('wheat'), ES(),
    NE(), SW(), SC('pond'), V(), SC('vineyard'), V(),
    ES(), WN(), SC('pond'), NE(), SW(), V(),
    WN(), SC('wheat'), SC('pond'), SC('vineyard'), NE(), WN(),
  ],
}

/**
 * Level 3 — Sukkot (Autumn Harvest, 7x5, Hard+)
 * Two pilgrim villages (upper & lower) must BOTH connect via a T-junction
 * through olive groves, roadside sukkot, and stream bridges to Jerusalem!
 */
const SUKKOT_VARIANT_A: LevelVariant = {
  cols: 7,
  rows: 5,
  villages: [
    { row: 0, col: 0, side: DIR_W },
    { row: 4, col: 0, side: DIR_W },
  ],
  jerusalem: { row: 2, col: 6, side: DIR_E },
  streamCells: [
    [0, 3],
    [1, 3],
    [2, 3],
    [3, 3],
    [4, 3],
  ],
  // Upper village (10 tiles to merge):
  // (0,0) H -> (0,1) SW -> (1,1) WN -> (1,0) ES -> (2,0) NE -> (2,1) H
  // -> (2,2) WN -> (1,2) ES -> (1,3) H bridge -> (1,4) SW -> (2,4) T_E
  // Lower village (8 tiles to merge):
  // (4,0) WN -> (3,0) ES -> (3,1) SW -> (4,1) NE -> (4,2) H -> (4,3) H bridge
  // -> (4,4) WN -> (3,4) V -> (2,4) T_E
  // Combined from (2,4) T_E -> E:
  // (2,5) WN -> (1,5) V -> (0,5) ES -> (0,6) SW -> (1,6) V -> (2,6) NE -> Jerusalem!
  tiles: [
    H(), SW(), SC('olive'), SC('pond'), SC('sukkah'), ES(), SW(),
    ES(), WN(), ES(), H(true), SW(), V(), V(),
    NE(), H(), WN(), SC('pond'), T_E(), WN(), NE(),
    ES(), SW(), SC('sukkah'), SC('pond'), V(), SC('olive'), H(),
    WN(), NE(), H(), H(true), WN(), SC('sukkah'), SC('olive'),
  ],
}

const SUKKOT_VARIANT_B: LevelVariant = {
  cols: 7,
  rows: 5,
  villages: [
    { row: 0, col: 0, side: DIR_W },
    { row: 4, col: 0, side: DIR_W },
  ],
  jerusalem: { row: 1, col: 6, side: DIR_E },
  streamCells: [
    [0, 3],
    [1, 3],
    [2, 3],
    [3, 3],
    [4, 3],
  ],
  // Upper village (6 tiles to merge):
  // (0,0) SW -> (1,0) NE -> (1,1) WN -> (0,1) ES -> (0,2) SW -> (1,2) V -> (2,2) T_E
  // Lower village (8 tiles to merge):
  // (4,0) WN -> (3,0) V -> (2,0) ES -> (2,1) SW -> (3,1) V -> (4,1) NE -> (4,2) WN -> (3,2) V -> (2,2) T_E
  // Combined from (2,2) T_E -> E:
  // (2,3) H bridge -> (2,4) SW -> (3,4) V -> (4,4) NE -> (4,5) WN -> (3,5) ES
  // -> (3,6) WN -> (2,6) V -> (1,6) ES -> Jerusalem!
  tiles: [
    SW(), ES(), SW(), SC('pond'), SC('olive'), SC('sukkah'), SC('olive'),
    NE(), WN(), V(), SC('pond'), SC('sukkah'), SC('olive'), ES(),
    ES(), SW(), T_E(), H(true), SW(), SC('sukkah'), V(),
    V(), V(), V(), SC('pond'), V(), ES(), WN(),
    WN(), NE(), WN(), SC('pond'), NE(), WN(), SC('olive'),
  ],
}

export const REGALIM_LEVELS: readonly RegelLevelSpec[] = [
  {
    id: 'pesach',
    index: 0,
    ariaName: 'Pesach — Spring Road to Jerusalem',
    variants: [PESACH_VARIANT_A, PESACH_VARIANT_B],
  },
  {
    id: 'shavuot',
    index: 1,
    ariaName: 'Shavuot — Summer Bikkurim Road to Jerusalem',
    variants: [SHAVUOT_VARIANT_A, SHAVUOT_VARIANT_B],
  },
  {
    id: 'sukkot',
    index: 2,
    ariaName: 'Sukkot — Autumn Harvest Road to Jerusalem',
    variants: [SUKKOT_VARIANT_A, SUKKOT_VARIANT_B],
  },
]

/* ----------------------------------------------------- Connectivity & BFS */

const ALL_DIRS: readonly Dir[] = [DIR_N, DIR_E, DIR_S, DIR_W]

function getTile(grid: readonly GridTile[], cols: number, rows: number, r: number, c: number): GridTile | null {
  if (r < 0 || r >= rows || c < 0 || c >= cols) return null
  return grid[r * cols + c] ?? null
}

/**
 * Computes live connected road tiles starting from each village gate,
 * whether each village reaches Jerusalem, and the exact shortest path
 * for the pilgrim procession animation.
 */
export function evaluateGrid(variant: LevelVariant, grid: readonly GridTile[]): ConnectivityResult {
  const { cols, rows, villages, jerusalem } = variant
  const connected = new Set<string>()
  const depth = new Map<string, number>()
  const villageReached: boolean[] = villages.map(() => false)
  const paths: (PathStep[] | null)[] = villages.map(() => null)

  let maxDepth = 0

  villages.forEach((village, vIdx) => {
    const startTile = getTile(grid, cols, rows, village.row, village.col)
    if (!startTile) return
    const startOpen = tileOpenings(startTile.kind, startTile.rot)
    if ((startOpen & village.side) === 0) return

    const localVisited = new Set<string>()
    const parent = new Map<string, { prevKey: string | null; enterFrom: Dir }>()
    const queue: Array<{ r: number; c: number; dist: number }> = []

    const sKey = tileKey(village.row, village.col)
    localVisited.add(sKey)
    parent.set(sKey, { prevKey: null, enterFrom: village.side })
    queue.push({ r: village.row, c: village.col, dist: 1 })

    let head = 0
    while (head < queue.length) {
      const cur = queue[head++]
      const cKey = tileKey(cur.r, cur.c)
      connected.add(cKey)
      const prevBest = depth.get(cKey)
      if (prevBest === undefined || cur.dist < prevBest) {
        depth.set(cKey, cur.dist)
      }
      if (cur.dist > maxDepth) maxDepth = cur.dist

      const curTile = getTile(grid, cols, rows, cur.r, cur.c)!
      const curMask = tileOpenings(curTile.kind, curTile.rot)

      for (const dir of ALL_DIRS) {
        if ((curMask & dir) === 0) continue
        const [dr, dc] = dirDelta(dir)
        const nr = cur.r + dr
        const nc = cur.c + dc
        const nextTile = getTile(grid, cols, rows, nr, nc)
        if (!nextTile) continue
        const opp = oppositeDir(dir)
        const nextMask = tileOpenings(nextTile.kind, nextTile.rot)
        if ((nextMask & opp) === 0) continue

        const nKey = tileKey(nr, nc)
        if (localVisited.has(nKey)) continue
        localVisited.add(nKey)
        parent.set(nKey, { prevKey: cKey, enterFrom: opp })
        queue.push({ r: nr, c: nc, dist: cur.dist + 1 })
      }
    }

    // Check if Jerusalem's exit tile was reached AND opens toward Jerusalem's gate.
    const jKey = tileKey(jerusalem.row, jerusalem.col)
    const jTile = getTile(grid, cols, rows, jerusalem.row, jerusalem.col)
    if (localVisited.has(jKey) && jTile) {
      const jMask = tileOpenings(jTile.kind, jTile.rot)
      if ((jMask & jerusalem.side) !== 0) {
        villageReached[vIdx] = true

        // Reconstruct ordered PathStep[] from village to Jerusalem.
        const revNodes: Array<{ r: number; c: number; enterFrom: Dir }> = []
        let walkKey: string | null = jKey
        while (walkKey) {
          const [rStr, cStr] = walkKey.split(',')
          const info: { prevKey: string | null; enterFrom: Dir } | undefined = parent.get(walkKey)
          if (!info) break
          revNodes.push({ r: Number(rStr), c: Number(cStr), enterFrom: info.enterFrom })
          walkKey = info.prevKey
        }
        revNodes.reverse()

        const built: PathStep[] = revNodes.map((node, idx) => {
          let exitTo: Dir = jerusalem.side
          if (idx + 1 < revNodes.length) {
            const nxt = revNodes[idx + 1]
            exitTo = oppositeDir(nxt.enterFrom)
          }
          return {
            row: node.r,
            col: node.c,
            enterFrom: node.enterFrom,
            exitTo,
          }
        })
        paths[vIdx] = built
      }
    }
  })

  const solved = villageReached.length > 0 && villageReached.every(Boolean)
  return { connected, depth, villageReached, paths, solved, maxDepth }
}

/* ----------------------------------------------------- Board Scramble */

function validOffsetChoices(kind: TileKind): number[] {
  if (kind === 'straight') return [1]
  if (kind === 'elbow' || kind === 'tee') return [1, 2, 3]
  return [0] // cross & scenic are rotationally symmetric or fixed
}

/**
 * Instantiates a fresh scrambled GridTile array for a variant, guaranteed to be
 * solvable (by construction) and strictly unsolved at start, with a kid-friendly
 * rotation count scaled to the Regel level.
 */
export function createScrambledGrid(
  variant: LevelVariant,
  levelIndex: 0 | 1 | 2,
  rng: () => number,
): GridTile[] {
  // First verify the canonical solution paths to know which tiles sit on the solution.
  const solvedGrid: GridTile[] = variant.tiles.map((def, idx) => ({
    row: Math.floor(idx / variant.cols),
    col: idx % variant.cols,
    kind: def.kind,
    rot: def.solutionRot,
    turns: def.solutionRot,
    solutionRot: def.solutionRot,
    scenic: def.scenic,
    bridge: def.bridge,
    locked: def.locked,
  }))
  const solvedEval = evaluateGrid(variant, solvedGrid)
  const solutionKeys = new Set<string>()
  for (const p of solvedEval.paths) {
    if (!p) continue
    for (const step of p) solutionKeys.add(tileKey(step.row, step.col))
  }

  // How much of the solution path should start rotated away from solved.
  const scrambleChance = levelIndex === 0 ? 0.85 : levelIndex === 1 ? 0.9 : 0.95
  const minScrambled = Math.ceil(solutionKeys.size * 0.72)

  for (let attempt = 0; attempt < 25; attempt++) {
    let scrambledOnPath = 0
    const grid: GridTile[] = variant.tiles.map((def, idx) => {
      const row = Math.floor(idx / variant.cols)
      const col = idx % variant.cols
      let rot = def.solutionRot

      if (def.kind !== 'scenic' && !def.locked && def.kind !== 'cross') {
        const offsets = validOffsetChoices(def.kind)
        const onSolution = solutionKeys.has(tileKey(row, col))
        if (onSolution) {
          if (rng() < scrambleChance) {
            const off = offsets[Math.floor(rng() * offsets.length)]
            rot = (def.solutionRot + off) % 4
            scrambledOnPath++
          }
        } else {
          // Scramble decoy tiles freely for visual variety.
          rot = Math.floor(rng() * (def.kind === 'straight' ? 2 : 4))
        }
      }

      return {
        row,
        col,
        kind: def.kind,
        rot,
        turns: rot,
        solutionRot: def.solutionRot,
        scenic: def.scenic,
        bridge: def.bridge,
        locked: def.locked,
      }
    })

    // Ensure the Jerusalem entrance tile itself is turned away so the finale pops cleanly.
    const jIdx = variant.jerusalem.row * variant.cols + variant.jerusalem.col
    const jTile = grid[jIdx]
    if (jTile.kind !== 'scenic' && jTile.kind !== 'cross' && !jTile.locked && jTile.rot === jTile.solutionRot) {
      const offsets = validOffsetChoices(jTile.kind)
      const off = offsets[Math.floor(rng() * offsets.length)]
      jTile.rot = (jTile.solutionRot + off) % 4
      jTile.turns = jTile.rot
      scrambledOnPath++
    }

    const check = evaluateGrid(variant, grid)
    if (!check.solved && scrambledOnPath >= minScrambled) {
      return grid
    }
  }

  // Deterministic fallback if random attempts somehow stayed solved.
  const fallback = solvedGrid.map((t) => ({ ...t }))
  for (const t of fallback) {
    if (t.kind === 'straight') {
      t.rot = (t.solutionRot + 1) % 4
      t.turns = t.rot
    } else if (t.kind === 'elbow' || t.kind === 'tee') {
      t.rot = (t.solutionRot + 1) % 4
      t.turns = t.rot
    }
  }
  return fallback
}
