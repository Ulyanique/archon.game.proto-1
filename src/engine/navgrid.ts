// Навигация: сетка проходимости по спецификациям чанков + A* с поиском в ширину пути.
// Сетка строится из тех же данных, что и физика (solid boxes, столбы, турельные площадки),
// поэтому NPC перестают застревать в дверях и углах зданий.
import { CHUNK, heightAt } from './terrain'
import { chunkSpecs, type Spec } from './sites'

/** размер клетки навигации, м (чанк 64 м → 44 клетки) */
export const NAV_CELL = CHUNK / 44
/** запас свободного места вокруг препятствия, м */
const CLEAR = 0.34
/** максимальная высота ступеньки, которую NPC переступает без прыжка */
const STEP_UP = 0.55
/** проходимая высота над клеткой */
const BODY_H = 1.7

interface NavChunk { blocked: Uint8Array; built: number }

const cache = new Map<string, NavChunk>()
const MAX_CACHE = 96
let builds = 0
export const navStats = () => ({ chunks: cache.size, builds })

const chunkKey = (cx: number, cz: number) => cx + ',' + cz

/** Прямоугольное препятствие в мировых координатах */
function boxBlocks(s: Spec, cx: number, cz: number): boolean {
  const gy = heightAt(cx, cz)
  const bottom = s.y - (s.sy ?? 0) / 2
  const top = s.y + (s.sy ?? 0) / 2
  if (top < gy + 0.35) return false          // низкий порог/плита — переступаем
  if (bottom > gy + BODY_H) return false     // висит над головой — проходим под ним
  const hx = (Math.abs(s.sx ?? 0) / 2) + CLEAR
  const hz = (Math.abs(s.sz ?? 0) / 2) + CLEAR
  const ry = s.ry ?? 0, dx = cx - s.x, dz = cz - s.z
  const c = Math.cos(ry), sn = Math.sin(ry)
  return Math.abs(dx * c - dz * sn) <= hx && Math.abs(dx * sn + dz * c) <= hz
}

function build(cx: number, cz: number): NavChunk {
  const blocked = new Uint8Array(44 * 44)
  const x0 = cx * CHUNK, z0 = cz * CHUNK
  const heights = new Float32Array(45 * 45)
  for (let j = 0; j <= 44; j++) for (let i = 0; i <= 44; i++) heights[j * 45 + i] = heightAt(x0 + i * NAV_CELL, z0 + j * NAV_CELL)
  // рельеф: слишком крутые склоны непроходимы
  for (let j = 0; j < 44; j++) for (let i = 0; i < 44; i++) {
    const h = heights[j * 45 + i]
    const dh = Math.max(
      Math.abs(heights[j * 45 + i + 1] - h), Math.abs(heights[(j + 1) * 45 + i] - h),
      Math.abs(heights[j * 45 + i + 2] - h), Math.abs(heights[(j + 2) * 45 + i] - h),
    )
    if (dh / NAV_CELL > 1.6) blocked[j * 44 + i] = 1
  }
  // статические препятствия чанка
  let specs: Spec[] = []
  try { for (let z = cz - 1; z <= cz + 1; z++) for (let x = cx - 1; x <= cx + 1; x++) specs.push(...chunkSpecs(x, z)) } catch { specs = [] }
  for (const s of specs) {
    if (s.k !== 'box' && s.k !== 'pole' && s.k !== 'turretpad') continue
    if (s.k === 'box' && s.solid === false) continue
    const half = s.k === 'pole' ? 0.25 : s.k === 'turretpad' ? 0.7 : 0
    const rect: Spec = s.k === 'box' ? s : { ...s, sx: half * 2, sy: 9, sz: half * 2, ry: 0, y: s.y + 4.5 }
    const hx = (Math.abs(rect.sx ?? 0) / 2) + CLEAR, hz = (Math.abs(rect.sz ?? 0) / 2) + CLEAR
    const ca = Math.abs(Math.cos(rect.ry ?? 0)), sa = Math.abs(Math.sin(rect.ry ?? 0)), ex = hx * ca + hz * sa, ez = hx * sa + hz * ca
    const i0 = Math.max(0, Math.floor((rect.x - ex - x0) / NAV_CELL)), i1 = Math.min(43, Math.ceil((rect.x + ex - x0) / NAV_CELL))
    const j0 = Math.max(0, Math.floor((rect.z - ez - z0) / NAV_CELL)), j1 = Math.min(43, Math.ceil((rect.z + ez - z0) / NAV_CELL))
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const wx = x0 + (i + 0.5) * NAV_CELL, wz = z0 + (j + 0.5) * NAV_CELL
      if (boxBlocks(rect, wx, wz)) blocked[j * 44 + i] = 1
    }
  }
  builds++
  const nc: NavChunk = { blocked, built: Date.now() }
  cache.set(chunkKey(cx, cz), nc)
  if (cache.size > MAX_CACHE) {
    let oldest: string | null = null; let t = Infinity
    for (const [k, v] of cache) if (v.built < t) { t = v.built; oldest = k }
    if (oldest) cache.delete(oldest)
  }
  return nc
}

function chunkAt(cx: number, cz: number): NavChunk {
  return cache.get(chunkKey(cx, cz)) ?? build(cx, cz)
}

const cellOf = (v: number) => Math.floor(v / NAV_CELL)
const cellCenter = (c: number) => (c + 0.5) * NAV_CELL

/** Проходима ли точка мира (по сетке) */
export function isWalkable(x: number, z: number): boolean {
  const cx = cellOf(x), cz = cellOf(z)
  const ch = chunkAt(Math.floor(cx / 44), Math.floor(cz / 44))
  const i = ((cx % 44) + 44) % 44, j = ((cz % 44) + 44) % 44
  return ch.blocked[j * 44 + i] === 0
}

function stepOk(ax: number, az: number, bx: number, bz: number): boolean {
  const dy = heightAt(bx, bz) - heightAt(ax, az)
  return dy <= STEP_UP && dy >= -1.4
}

/** Ближайшая свободная клетка рядом (для выхода из «застрял в геометрии») */
function nearestFree(cx: number, cz: number, maxR = 6): [number, number] | null {
  if (isWalkable(cellCenter(cx), cellCenter(cz))) return [cx, cz]
  for (let r = 1; r <= maxR; r++) {
    for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue
      const x = cx + di, z = cz + dj
      if (isWalkable(cellCenter(x), cellCenter(z))) return [x, z]
    }
  }
  return null
}

/** Прямая видимость по навигационной сетке (без учёта динамики) */
export function navLineClear(x0: number, z0: number, x1: number, z1: number): boolean {
  const d = Math.hypot(x1 - x0, z1 - z0)
  const n = Math.ceil(d / (NAV_CELL * 0.5))
  for (let i = 1; i <= n; i++) {
    const t = i / n
    if (!isWalkable(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t)) return false
  }
  return true
}

const DIRS: [number, number, number][] = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
  [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2],
]

/** A* по мировым клеткам. Возвращает сглаженный путь в мировых координатах. */
export function findNavPath(fromX: number, fromZ: number, toX: number, toZ: number, maxNodes = 9000): [number, number][] | null {
  const start = nearestFree(cellOf(fromX), cellOf(fromZ))
  const goal = nearestFree(cellOf(toX), cellOf(toZ))
  if (!start || !goal) return null
  const [sx, sz] = start, [gx, gz] = goal
  if (sx === gx && sz === gz) return [[toX, toZ]]
  const key = (x: number, z: number) => x + ',' + z
  const open: { x: number; z: number; g: number; f: number }[] = []
  const gScore = new Map<string, number>()
  const came = new Map<string, string>()
  const closed = new Set<string>()
  const h = (x: number, z: number) => Math.hypot(x - gx, z - gz)
  open.push({ x: sx, z: sz, g: 0, f: h(sx, sz) })
  gScore.set(key(sx, sz), 0)
  let nodes = 0
  while (open.length) {
    // простая сортировка вставкой по f (открытый список короткий)
    let best = 0
    for (let i = 1; i < open.length; i++) if (open[i].f < open[best].f) best = i
    const cur = open.splice(best, 1)[0]
    const ck = key(cur.x, cur.z)
    if (closed.has(ck)) continue
    closed.add(ck)
    if (cur.x === gx && cur.z === gz) return reconstruct(came, gx, gz, toX, toZ)
    if (++nodes > maxNodes) break
    const cxw = cellCenter(cur.x), czw = cellCenter(cur.z)
    for (const [dx, dz, cost] of DIRS) {
      const nx = cur.x + dx, nz = cur.z + dz
      const nk = key(nx, nz)
      if (closed.has(nk)) continue
      const nwx = cellCenter(nx), nzw = cellCenter(nz)
      if (!isWalkable(nwx, nzw)) continue
      if (!stepOk(cxw, czw, nwx, nzw)) continue
      if (dx && dz) {  // не срезать углы
        if (!isWalkable(nwx, czw) || !isWalkable(cxw, nzw)) continue
      }
      const g = cur.g + cost
      if (g >= (gScore.get(nk) ?? Infinity)) continue
      gScore.set(nk, g); came.set(nk, ck)
      open.push({ x: nx, z: nz, g, f: g + h(nx, nz) })
    }
  }
  return null
}

function reconstruct(came: Map<string, string>, gx: number, gz: number, toX: number, toZ: number): [number, number][] {
  const pts: [number, number][] = [[toX, toZ]]
  let k = gx + ',' + gz
  let guard = 0
  while (came.has(k) && guard++ < 20000) {
    k = came.get(k)!
    const [cx, cz] = k.split(',').map(Number)
    pts.push([cellCenter(cx), cellCenter(cz)])
  }
  pts.reverse()
  return smoothPath(pts)
}

/** Убираем лишние точки: режем путь по прямой, где это возможно */
function smoothPath(pts: [number, number][]): [number, number][] {
  if (pts.length <= 2) return pts
  const out: [number, number][] = [pts[0]]
  let i = 0
  while (i < pts.length - 1) {
    let j = pts.length - 1
    while (j > i + 1 && !navLineClear(pts[i][0], pts[i][1], pts[j][0], pts[j][1])) j--
    out.push(pts[j])
    i = j
  }
  return out
}

/** Сбросить кеш (новая игра, смена качества мира) */
export function navReset() { cache.clear() }
