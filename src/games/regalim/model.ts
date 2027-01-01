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

/** Converts an active connection bitmask (2..4 bits) to its canonical TileKind + solutionRot. */
function maskToTileDef(mask: number, bridge = false): TileDef {
  // Straight
  if (mask === (DIR_E | DIR_W)) return { kind: 'straight', solutionRot: 0, bridge }
  if (mask === (DIR_N | DIR_S)) return { kind: 'straight', solutionRot: 1 }
  // Elbows
  if (mask === (DIR_N | DIR_E)) return { kind: 'elbow', solutionRot: 0 }
  if (mask === (DIR_E | DIR_S)) return { kind: 'elbow', solutionRot: 1 }
  if (mask === (DIR_S | DIR_W)) return { kind: 'elbow', solutionRot: 2 }
  if (mask === (DIR_W | DIR_N)) return { kind: 'elbow', solutionRot: 3 }
  // Tees
  if (mask === (DIR_W | DIR_N | DIR_E)) return { kind: 'tee', solutionRot: 0 }
  if (mask === (DIR_N | DIR_E | DIR_S)) return { kind: 'tee', solutionRot: 1 }
  if (mask === (DIR_E | DIR_S | DIR_W)) return { kind: 'tee', solutionRot: 2 }
  if (mask === (DIR_S | DIR_W | DIR_N)) return { kind: 'tee', solutionRot: 3 }
  // Cross
  return { kind: 'cross', solutionRot: 0 }
}

/* ---------------------------------------------------------- Shorthand DSL */

const H = (bridge = false): TileDef => ({ kind: 'straight', solutionRot: 0, bridge })
const V = (bridge = false): TileDef => ({ kind: 'straight', solutionRot: 1, bridge })
const NE = (): TileDef => ({ kind: 'elbow', solutionRot: 0 })
const ES = (): TileDef => ({ kind: 'elbow', solutionRot: 1 })
const SW = (): TileDef => ({ kind: 'elbow', solutionRot: 2 })
const WN = (): TileDef => ({ kind: 'elbow', solutionRot: 3 })
const T_E = (): TileDef => ({ kind: 'tee', solutionRot: 1 }) // N-E-S
const SC = (scenic: ScenicKind): TileDef => ({ kind: 'scenic', solutionRot: 0, scenic })

/* ------------------------------------ Fallback Handcrafted Variants */

const PESACH_FALLBACK: LevelVariant = {
  cols: 5,
  rows: 3,
  villages: [{ row: 1, col: 0, side: DIR_W }],
  jerusalem: { row: 0, col: 4, side: DIR_E },
  streamCells: [
    [0, 2],
    [1, 2],
    [2, 2],
  ],
  tiles: [
    SC('wildflowers'), ES(), H(true), SW(), ES(),
    SW(), V(), SC('pond'), V(), V(),
    NE(), WN(), SC('pond'), NE(), WN(),
  ],
}

const SHAVUOT_FALLBACK: LevelVariant = {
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
  tiles: [
    ES(), SW(), SC('wheat'), SC('pond'), ES(), SW(),
    WN(), NE(), SW(), SC('pond'), V(), V(),
    SC('vineyard'), ES(), WN(), SC('pond'), V(), NE(),
    ES(), NE(), H(), H(true), WN(), SC('wheat'),
  ],
}

const SUKKOT_FALLBACK: LevelVariant = {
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
  tiles: [
    H(), SW(), SC('olive'), SC('pond'), SC('sukkah'), ES(), SW(),
    ES(), WN(), ES(), H(true), SW(), V(), V(),
    NE(), H(), WN(), SC('pond'), T_E(), WN(), NE(),
    ES(), SW(), SC('sukkah'), SC('pond'), V(), SC('olive'), H(),
    WN(), NE(), H(), H(true), WN(), SC('sukkah'), SC('olive'),
  ],
}

export const REGALIM_LEVELS: readonly RegelLevelSpec[] = [
  {
    id: 'pesach',
    index: 0,
    ariaName: 'Pesach — Spring Road to Jerusalem',
    variants: [PESACH_FALLBACK],
  },
  {
    id: 'shavuot',
    index: 1,
    ariaName: 'Shavuot — Summer Bikkurim Road to Jerusalem',
    variants: [SHAVUOT_FALLBACK],
  },
  {
    id: 'sukkot',
    index: 2,
    ariaName: 'Sukkot — Autumn Harvest Road to Jerusalem',
    variants: [SUKKOT_FALLBACK],
  },
]

/* ------------------------------------------- Procedural Random Generator */

const ALL_DIRS: readonly Dir[] = [DIR_N, DIR_E, DIR_S, DIR_W]

function shuffle<T>(arr: T[], rng: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = arr[i]
    arr[i] = arr[j]
    arr[j] = tmp
  }
  return arr
}

function randInt(min: number, max: number, rng: () => number): number {
  return min + Math.floor(rng() * (max - min + 1))
}

function dirBetween(r1: number, c1: number, r2: number, c2: number): Dir {
  if (r2 === r1 - 1 && c2 === c1) return DIR_N
  if (r2 === r1 + 1 && c2 === c1) return DIR_S
  if (r2 === r1 && c2 === c1 + 1) return DIR_E
  return DIR_W
}

/**
 * Finds a randomized self-avoiding path within a column window [colMin..colMax]
 * from (sr, sc) to (tr, tc) whose length is between minLen and maxLen.
 */
function findRandomSubpath(
  rows: number,
  colMin: number,
  colMax: number,
  sr: number,
  sc: number,
  tr: number,
  tc: number,
  minLen: number,
  maxLen: number,
  blocked: ReadonlySet<string>,
  rng: () => number,
  maxNodes = 1600,
): Array<[number, number]> | null {
  const visited = new Set<string>(blocked)
  visited.add(tileKey(sr, sc))
  const path: Array<[number, number]> = [[sr, sc]]
  let explored = 0

  const dfs = (r: number, c: number): boolean => {
    if (++explored > maxNodes) return false
    if (r === tr && c === tc) {
      return path.length >= minLen && path.length <= maxLen
    }
    const remDist = Math.abs(tr - r) + Math.abs(tc - c)
    if (path.length + remDist > maxLen) return false

    const dirs = shuffle([...ALL_DIRS], rng)
    for (const d of dirs) {
      const [dr, dc] = dirDelta(d)
      const nr = r + dr
      const nc = c + dc
      if (nr < 0 || nr >= rows || nc < colMin || nc > colMax) continue
      const k = tileKey(nr, nc)
      if (visited.has(k)) continue
      if (nr === tr && nc === tc && path.length + 1 < minLen) continue

      visited.add(k)
      path.push([nr, nc])
      if (dfs(nr, nc)) return true
      path.pop()
      visited.delete(k)
    }
    return false
  }

  return dfs(sr, sc) ? path : null
}

function buildRandomSingleVillageVariant(
  cols: number,
  rows: number,
  riverCols: readonly number[],
  minLeftLen: number,
  maxLeftLen: number,
  minRightLen: number,
  maxRightLen: number,
  scenicPool: readonly ScenicKind[],
  decoyChance: number,
  rng: () => number,
): LevelVariant | null {
  for (let attempt = 0; attempt < 80; attempt++) {
    const riverCol = riverCols[Math.floor(rng() * riverCols.length)]
    const vRow = randInt(0, rows - 1, rng)
    const jRow = randInt(0, rows - 1, rng)
    const bridgeRow = randInt(0, rows - 1, rng)

    // Left half: (vRow, 0) -> (bridgeRow, riverCol - 1)
    const leftPath = findRandomSubpath(
      rows,
      0,
      riverCol - 1,
      vRow,
      0,
      bridgeRow,
      riverCol - 1,
      minLeftLen,
      maxLeftLen,
      new Set(),
      rng,
    )
    if (!leftPath) continue

    // Right half: (bridgeRow, riverCol + 1) -> (jRow, cols - 1)
    const rightPath = findRandomSubpath(
      rows,
      riverCol + 1,
      cols - 1,
      bridgeRow,
      riverCol + 1,
      jRow,
      cols - 1,
      minRightLen,
      maxRightLen,
      new Set(),
      rng,
    )
    if (!rightPath) continue

    const fullPath: Array<[number, number]> = [...leftPath, [bridgeRow, riverCol], ...rightPath]
    const masks = new Int32Array(rows * cols)

    // Connect external village & Jerusalem edges
    masks[vRow * cols + 0] |= DIR_W
    masks[jRow * cols + (cols - 1)] |= DIR_E

    for (let i = 0; i + 1 < fullPath.length; i++) {
      const [r1, c1] = fullPath[i]
      const [r2, c2] = fullPath[i + 1]
      const d = dirBetween(r1, c1, r2, c2)
      masks[r1 * cols + c1] |= d
      masks[r2 * cols + c2] |= oppositeDir(d)
    }

    const streamCells: Array<[number, number]> = []
    for (let r = 0; r < rows; r++) streamCells.push([r, riverCol])

    // Populate tiles: path tiles, open river tiles, scenic landmarks, and occasional decoys
    const emptyCells: Array<[number, number]> = []
    const tiles: TileDef[] = new Array(rows * cols)

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c
        if (masks[idx] !== 0) {
          tiles[idx] = maskToTileDef(masks[idx], c === riverCol)
        } else if (c === riverCol) {
          tiles[idx] = SC('pond')
        } else {
          emptyCells.push([r, c])
        }
      }
    }

    shuffle(emptyCells, rng)
    emptyCells.forEach(([r, c], i) => {
      const idx = r * cols + c
      // Guarantee at least one of each seasonal scenic landmark before spawning decoys
      if (i < scenicPool.length || rng() >= decoyChance) {
        const kind = scenicPool[i % scenicPool.length]
        tiles[idx] = SC(kind)
      } else {
        // Playful rotatable decoy tile (elbows/straights that don't trivialize the path)
        tiles[idx] = rng() < 0.72 ? { kind: 'elbow', solutionRot: randInt(0, 3, rng) } : { kind: 'straight', solutionRot: randInt(0, 1, rng) }
      }
    })

    const variant: LevelVariant = {
      cols,
      rows,
      villages: [{ row: vRow, col: 0, side: DIR_W }],
      jerusalem: { row: jRow, col: cols - 1, side: DIR_E },
      streamCells,
      tiles,
    }

    // Verify canonical solved layout passes cleanly
    const solvedGrid = tilesToSolvedGrid(variant)
    if (evaluateGrid(variant, solvedGrid).solved) {
      return variant
    }
  }
  return null
}

function buildRandomSukkotVariant(rng: () => number): LevelVariant | null {
  const cols = 7
  const rows = 5
  const scenicPool: readonly ScenicKind[] = ['sukkah', 'olive']

  for (let attempt = 0; attempt < 100; attempt++) {
    const riverCol = rng() < 0.7 ? 3 : rng() < 0.5 ? 2 : 4
    const v0Row = rng() < 0.72 ? 0 : 1
    const v1Row = rng() < 0.72 ? 4 : 3
    if (v1Row - v0Row < 2) continue

    const jRow = randInt(0, rows - 1, rng)
    const bridgeRow = randInt(0, rows - 1, rng)

    // Keep v1 start cell untouched during Path A
    const blockedForA = new Set<string>([tileKey(v1Row, 0)])

    // Path A left half: (v0Row, 0) -> (bridgeRow, riverCol - 1)
    const leftA = findRandomSubpath(
      rows,
      0,
      riverCol - 1,
      v0Row,
      0,
      bridgeRow,
      riverCol - 1,
      Math.max(4, riverCol + 2),
      Math.min(rows * riverCol - 2, riverCol * 3 + 1),
      blockedForA,
      rng,
    )
    if (!leftA) continue

    // Path A right half: (bridgeRow, riverCol + 1) -> (jRow, cols - 1)
    const rightWidth = cols - 1 - riverCol
    const rightA = findRandomSubpath(
      rows,
      riverCol + 1,
      cols - 1,
      bridgeRow,
      riverCol + 1,
      jRow,
      cols - 1,
      Math.max(5, rightWidth + 3),
      Math.min(rows * rightWidth - 1, rightWidth * 3 + 2),
      new Set(),
      rng,
    )
    if (!rightA) continue

    const pathA: Array<[number, number]> = [...leftA, [bridgeRow, riverCol], ...rightA]
    const usedByA = new Set(pathA.map(([r, c]) => tileKey(r, c)))

    // Decide whether Village 1 merges BEFORE the river (into leftA) OR crosses a 2nd bridge and merges into rightA!
    const useSecondBridge = rng() < 0.5
    let pathB: Array<[number, number]> | null = null
    let secondBridgeRow: number | null = null

    if (useSecondBridge) {
      const candidateBridgeRows = shuffle(
        [0, 1, 2, 3, 4].filter((r) => r !== bridgeRow),
        rng,
      )
      for (const b2 of candidateBridgeRows) {
        if (usedByA.has(tileKey(b2, riverCol - 1)) || usedByA.has(tileKey(b2, riverCol + 1))) {
          continue
        }
        const bLeft = findRandomSubpath(
          rows,
          0,
          riverCol - 1,
          v1Row,
          0,
          b2,
          riverCol - 1,
          Math.max(3, riverCol),
          riverCol * 2 + 2,
          usedByA,
          rng,
          900,
        )
        if (!bLeft) continue

        // From (b2, riverCol + 1), walk through unused right-side cells to merge onto an interior cell of rightA!
        const mergeTargets = shuffle(
          rightA.filter(([r, c]) => !(r === jRow && c === cols - 1) && !(r === bridgeRow && c === riverCol + 1)),
          rng,
        )
        for (const [mr, mc] of mergeTargets) {
          const blockedForB2 = new Set<string>(usedByA)
          blockedForB2.delete(tileKey(mr, mc))
          const bRight = findRandomSubpath(
            rows,
            riverCol + 1,
            cols - 1,
            b2,
            riverCol + 1,
            mr,
            mc,
            2,
            6,
            blockedForB2,
            rng,
            700,
          )
          if (bRight) {
            secondBridgeRow = b2
            pathB = [...bLeft, [b2, riverCol], ...bRight]
            break
          }
        }
        if (pathB) break
      }
    }

    if (!pathB) {
      // Merge Village 1 into an interior cell of leftA (west of the river) so both cross the grand central bridge!
      const mergeTargets = shuffle(
        leftA.filter(([r, c]) => !(r === v0Row && c === 0)),
        rng,
      )
      for (const [mr, mc] of mergeTargets) {
        const blockedForB = new Set<string>(usedByA)
        blockedForB.delete(tileKey(mr, mc))
        const bLeft = findRandomSubpath(
          rows,
          0,
          riverCol - 1,
          v1Row,
          0,
          mr,
          mc,
          4,
          9,
          blockedForB,
          rng,
          900,
        )
        if (bLeft) {
          pathB = bLeft
          break
        }
      }
    }

    if (!pathB) continue

    const masks = new Int32Array(rows * cols)
    masks[v0Row * cols + 0] |= DIR_W
    masks[v1Row * cols + 0] |= DIR_W
    masks[jRow * cols + (cols - 1)] |= DIR_E

    const applyPath = (pts: Array<[number, number]>) => {
      for (let i = 0; i + 1 < pts.length; i++) {
        const [r1, c1] = pts[i]
        const [r2, c2] = pts[i + 1]
        const d = dirBetween(r1, c1, r2, c2)
        masks[r1 * cols + c1] |= d
        masks[r2 * cols + c2] |= oppositeDir(d)
      }
    }

    applyPath(pathA)
    applyPath(pathB)

    // Ensure every bridge cell stays a clean horizontal straight bridge (E | W)
    if (masks[bridgeRow * cols + riverCol] !== (DIR_E | DIR_W)) continue
    if (secondBridgeRow !== null && masks[secondBridgeRow * cols + riverCol] !== (DIR_E | DIR_W)) continue

    const streamCells: Array<[number, number]> = []
    for (let r = 0; r < rows; r++) streamCells.push([r, riverCol])

    const emptyCells: Array<[number, number]> = []
    const tiles: TileDef[] = new Array(rows * cols)
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c
        if (masks[idx] !== 0) {
          tiles[idx] = maskToTileDef(masks[idx], c === riverCol)
        } else if (c === riverCol) {
          tiles[idx] = SC('pond')
        } else {
          emptyCells.push([r, c])
        }
      }
    }

    shuffle(emptyCells, rng)
    emptyCells.forEach(([r, c], i) => {
      const idx = r * cols + c
      if (i < 4 || rng() >= 0.25) {
        tiles[idx] = SC(scenicPool[i % scenicPool.length])
      } else {
        tiles[idx] = rng() < 0.7 ? { kind: 'elbow', solutionRot: randInt(0, 3, rng) } : { kind: 'straight', solutionRot: randInt(0, 1, rng) }
      }
    })

    const variant: LevelVariant = {
      cols,
      rows,
      villages: [
        { row: v0Row, col: 0, side: DIR_W },
        { row: v1Row, col: 0, side: DIR_W },
      ],
      jerusalem: { row: jRow, col: cols - 1, side: DIR_E },
      streamCells,
      tiles,
    }

    const solvedGrid = tilesToSolvedGrid(variant)
    if (evaluateGrid(variant, solvedGrid).solved) {
      return variant
    }
  }

  return null
}

/**
 * Generates a brand-new, randomly routed, guaranteed-solvable LevelVariant
 * for the requested Regel (Pesach 5x3, Shavuot 6x4, Sukkot 7x5 two-village).
 */
export function generateRandomLevelVariant(
  levelIndex: 0 | 1 | 2,
  rng: () => number = Math.random,
): LevelVariant {
  if (levelIndex === 0) {
    return (
      buildRandomSingleVillageVariant(5, 3, [2, 2, 1, 3], 4, 6, 4, 6, ['wildflowers'], 0.3, rng) ??
      PESACH_FALLBACK
    )
  }
  if (levelIndex === 1) {
    return (
      buildRandomSingleVillageVariant(
        6,
        4,
        [2, 3],
        6,
        10,
        6,
        10,
        ['wheat', 'vineyard'],
        0.28,
        rng,
      ) ?? SHAVUOT_FALLBACK
    )
  }
  return buildRandomSukkotVariant(rng) ?? SUKKOT_FALLBACK
}

/* ----------------------------------------------------- Connectivity & BFS */

function tilesToSolvedGrid(variant: LevelVariant): GridTile[] {
  return variant.tiles.map((def, idx) => ({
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
}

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

    const jKey = tileKey(jerusalem.row, jerusalem.col)
    const jTile = getTile(grid, cols, rows, jerusalem.row, jerusalem.col)
    if (localVisited.has(jKey) && jTile) {
      const jMask = tileOpenings(jTile.kind, jTile.rot)
      if ((jMask & jerusalem.side) !== 0) {
        villageReached[vIdx] = true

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
  return [0]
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
  const solvedGrid = tilesToSolvedGrid(variant)
  const solvedEval = evaluateGrid(variant, solvedGrid)
  const solutionKeys = new Set<string>()
  for (const p of solvedEval.paths) {
    if (!p) continue
    for (const step of p) solutionKeys.add(tileKey(step.row, step.col))
  }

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

  const fallback = solvedGrid.map((t) => ({ ...t }))
  for (const t of fallback) {
    if (t.kind === 'straight' || t.kind === 'elbow' || t.kind === 'tee') {
      t.rot = (t.solutionRot + 1) % 4
      t.turns = t.rot
    }
  }
  return fallback
}
