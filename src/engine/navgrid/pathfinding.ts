import { cellCenter, cellOf, isWalkable, navLineClear, nearestFree, stepOk } from './walkability'

export const DIRS: [number, number, number][] = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
]

/** A* по мировым клеткам. Возвращает сглаженный путь в мировых координатах. */
export function findNavPath(fromX: number, fromZ: number, toX: number, toZ: number, maxNodes = 9000): [number, number][] | null {
  const start = nearestFree(cellOf(fromX), cellOf(fromZ))
  const goal = nearestFree(cellOf(toX), cellOf(toZ))
  if (!start || !goal) return null
  const [sx, sz] = start,
    [gx, gz] = goal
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
    const cxw = cellCenter(cur.x),
      czw = cellCenter(cur.z)
    for (const [dx, dz, cost] of DIRS) {
      const nx = cur.x + dx,
        nz = cur.z + dz
      const nk = key(nx, nz)
      if (closed.has(nk)) continue
      const nwx = cellCenter(nx),
        nzw = cellCenter(nz)
      if (!isWalkable(nwx, nzw)) continue
      if (!stepOk(cxw, czw, nwx, nzw)) continue
      if (dx && dz) {
        // не срезать углы
        if (!isWalkable(nwx, czw) || !isWalkable(cxw, nzw)) continue
      }
      const g = cur.g + cost
      if (g >= (gScore.get(nk) ?? Infinity)) continue
      gScore.set(nk, g)
      came.set(nk, ck)
      open.push({ x: nx, z: nz, g, f: g + h(nx, nz) })
    }
  }
  return null
}

export function reconstruct(came: Map<string, string>, gx: number, gz: number, toX: number, toZ: number): [number, number][] {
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
export function smoothPath(pts: [number, number][]): [number, number][] {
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
