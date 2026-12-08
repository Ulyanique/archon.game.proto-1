import { roadFloor } from '../roads/earthworks'
import { heightAt } from '../terrain'
import { NAV_CELL } from './config'
import { reconstruct, smoothPath, type NavWaypoint } from './routes'
import { isOnStairFlight, levelFloorY, navLevelAt, shaftLinksAt, stairFlightAt, stairNodes } from './stairs'
import { cellCenter, cellOf, isWalkable, navLineClear, nearestFree, stepOk } from './walkability'

export { reconstruct, smoothPath, type NavWaypoint } from './routes'

const navigationHeight = (x: number, z: number) => roadFloor(x, z) ?? heightAt(x, z)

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

/** Многоуровневый A* по этажам и лестничным порталам. */
export function findNavWaypoints(
  fromX: number,
  fromY: number,
  fromZ: number,
  toX: number,
  toY: number,
  toZ: number,
  maxNodes = 9000,
): NavWaypoint[] | null {
  const startFlight = stairFlightAt(fromX, fromY, fromZ)
  const goalFlight = stairFlightAt(toX, toY, toZ)
  const fromLevel = navLevelAt(fromX, fromZ, fromY)
  const toLevel = navLevelAt(toX, toZ, toY)
  const goalFloorY = goalFlight ? toY : levelFloorY(toX, toZ, toLevel)

  if (startFlight && goalFlight && startFlight.building === goalFlight.building && startFlight.flight === goalFlight.flight) {
    return [[toX, toZ, goalFloorY, 0.28]]
  }

  const portals = stairNodes()
  const cellToPortals = new Map<string, { id: string; cost: number }[]>()
  const portalToCells = new Map<string, { key: string; cost: number }[]>()
  for (const p of portals.values()) {
    if (!p.grid) continue
    const ic = cellOf(p.x),
      jc = cellOf(p.z)
    const pList: { key: string; cost: number }[] = []
    for (let dj = -1; dj <= 1; dj++)
      for (let di = -1; di <= 1; di++) {
        const cx = ic + di,
          cz = jc + dj
        const wx = cellCenter(cx),
          wz = cellCenter(cz)
        if (!isWalkable(wx, wz, p.level)) continue
        if ((di || dj) && !isWalkable((p.x + wx) / 2, (p.z + wz) / 2, p.level)) continue
        const ck = `c:${p.level}:${cx}:${cz}`
        const cost = Math.hypot(p.x - wx, p.z - wz) / NAV_CELL
        pList.push({ key: ck, cost })
        let cList = cellToPortals.get(ck)
        if (!cList) {
          cList = []
          cellToPortals.set(ck, cList)
        }
        cList.push({ id: p.id, cost })
      }
    portalToCells.set(p.id, pList)
  }

  const startEdges: { to: string; cost: number }[] = []
  const goalIncoming = new Map<string, number>()

  for (const l of shaftLinksAt(fromX, fromY, fromZ)) startEdges.push({ to: l.id, cost: l.cost })
  if (!startFlight) {
    const sc = nearestFree(cellOf(fromX), cellOf(fromZ), 6, fromLevel)
    if (sc) {
      const wx = cellCenter(sc[0]),
        wz = cellCenter(sc[1])
      if (!startEdges.length || navLineClear(fromX, fromZ, wx, wz, fromLevel)) {
        startEdges.push({ to: `c:${fromLevel}:${sc[0]}:${sc[1]}`, cost: Math.hypot(fromX - wx, fromZ - wz) / NAV_CELL })
      }
    }
  }

  for (const l of shaftLinksAt(toX, toY, toZ)) goalIncoming.set(l.id, l.cost)
  if (!goalFlight) {
    const gc = nearestFree(cellOf(toX), cellOf(toZ), 6, toLevel)
    if (gc) {
      const wx = cellCenter(gc[0]),
        wz = cellCenter(gc[1])
      if (!goalIncoming.size || navLineClear(wx, wz, toX, toZ, toLevel)) {
        goalIncoming.set(`c:${toLevel}:${gc[0]}:${gc[1]}`, Math.hypot(toX - wx, toZ - wz) / NAV_CELL)
      }
    }
  }

  if (!startEdges.length || !goalIncoming.size) return null

  const nodePos = (id: string): [number, number, number] => {
    if (id === 'S') return [fromX, fromY, fromZ]
    if (id === 'G') return [toX, goalFloorY, toZ]
    if (id.startsWith('p:')) {
      const p = portals.get(id)!
      return [p.x, p.y, p.z]
    }
    const [, ls, xs, zs] = id.split(':')
    const lvl = Number(ls),
      wx = cellCenter(Number(xs)),
      wz = cellCenter(Number(zs))
    return [wx, levelFloorY(wx, wz, lvl), wz]
  }

  const h = (id: string) => {
    if (id === 'G') return 0
    const [x, y, z] = nodePos(id)
    return Math.hypot(x - toX, y - goalFloorY, z - toZ) / NAV_CELL
  }

  const open: { id: string; g: number; f: number }[] = [{ id: 'S', g: 0, f: h('S') }]
  const gScore = new Map<string, number>([['S', 0]])
  const came = new Map<string, string>()
  const closed = new Set<string>()
  let nodes = 0

  const relax = (fromId: string, toId: string, stepCost: number, curG: number) => {
    if (closed.has(toId)) return
    const g = curG + stepCost
    if (g >= (gScore.get(toId) ?? Infinity)) return
    gScore.set(toId, g)
    came.set(toId, fromId)
    open.push({ id: toId, g, f: g + h(toId) })
  }

  while (open.length) {
    let best = 0
    for (let i = 1; i < open.length; i++) if (open[i].f < open[best].f) best = i
    const cur = open.splice(best, 1)[0]
    if (closed.has(cur.id)) continue
    closed.add(cur.id)
    if (cur.id === 'G') return buildWaypoints(came, portals, toX, toZ, goalFloorY, toLevel, !!goalFlight)
    if (++nodes > maxNodes) break

    const toGoal = goalIncoming.get(cur.id)
    if (toGoal !== undefined) relax(cur.id, 'G', toGoal, cur.g)

    if (cur.id === 'S') {
      for (const e of startEdges) relax('S', e.to, e.cost, cur.g)
    } else if (cur.id.startsWith('p:')) {
      const p = portals.get(cur.id)!
      for (const e of p.edges) relax(cur.id, e.to, e.cost, cur.g)
      const cells = portalToCells.get(cur.id)
      if (cells) for (const c of cells) relax(cur.id, c.key, c.cost, cur.g)
    } else {
      const [, ls, xs, zs] = cur.id.split(':')
      const lvl = Number(ls),
        cx = Number(xs),
        cz = Number(zs)
      const cxw = cellCenter(cx),
        czw = cellCenter(cz)
      for (const [dx, dz, cost] of DIRS) {
        const nx = cx + dx,
          nz = cz + dz
        const nwx = cellCenter(nx),
          nzw = cellCenter(nz)
        if (!isWalkable(nwx, nzw, lvl)) continue
        if (!stepOk(cxw, czw, nwx, nzw, lvl)) continue
        if (dx && dz && (!isWalkable(nwx, czw, lvl) || !isWalkable(cxw, nzw, lvl))) continue
        relax(cur.id, `c:${lvl}:${nx}:${nz}`, cost, cur.g)
      }
      const ps = cellToPortals.get(cur.id)
      if (ps) for (const p of ps) relax(cur.id, p.id, p.cost, cur.g)
    }
  }
  return null
}

function buildWaypoints(
  came: Map<string, string>,
  portals: Map<string, { x: number; y: number; z: number; level: number; tol: number }>,
  toX: number,
  toZ: number,
  goalY: number,
  toLevel: number,
  goalOnFlight: boolean,
): NavWaypoint[] {
  const ids: string[] = []
  let k = 'G',
    guard = 0
  while (k !== 'S' && came.has(k) && guard++ < 20000) {
    ids.push(k)
    k = came.get(k)!
  }
  ids.reverse()
  const out: NavWaypoint[] = []
  let i = 0
  while (i < ids.length) {
    const id = ids[i]
    if (id === 'G') {
      out.push(goalOnFlight ? [toX, toZ, goalY, 0.28] : [toX, toZ, goalY])
      i++
      continue
    }
    if (id.startsWith('p:')) {
      const p = portals.get(id)!
      out.push([p.x, p.z, p.y, p.tol])
      i++
      continue
    }
    // Серия клеток одного этажа: сглаживаем на своём уровне.
    const lvl = Number(id.split(':')[1])
    const seg: [number, number][] = []
    if (out.length) {
      const prev = out[out.length - 1]
      if (prev[2] !== undefined && Math.abs(prev[2] - levelFloorY(prev[0], prev[1], lvl)) < 0.5 && isWalkable(prev[0], prev[1], lvl)) {
        seg.push([prev[0], prev[1]])
      }
    }
    const hadStartAnchor = seg.length > 0
    while (i < ids.length && ids[i].startsWith(`c:${lvl}:`)) {
      const [, , xs, zs] = ids[i].split(':')
      seg.push([cellCenter(Number(xs)), cellCenter(Number(zs))])
      i++
    }
    let hadEndGoal = false
    if (i < ids.length && ids[i] === 'G' && !goalOnFlight && lvl === toLevel && isWalkable(toX, toZ, lvl)) {
      seg.push([toX, toZ])
      hadEndGoal = true
      i++
    }
    const smoothed = smoothPath(seg, lvl)
    const startIdx = hadStartAnchor ? 1 : 0
    for (let s = startIdx; s < smoothed.length; s++) {
      const [wx, wz] = smoothed[s]
      const wy = s === smoothed.length - 1 && hadEndGoal ? goalY : levelFloorY(wx, wz, lvl)
      out.push([wx, wz, wy])
    }
  }
  return out
}

/** A* по мировым клеткам (и этажам при передаче fromY/toY). Возвращает сглаженный путь в мировых координатах. */
export function findNavPath(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  maxNodes = 9000,
  fromY?: number,
  toY?: number,
): [number, number][] | null {
  if (fromY !== undefined || toY !== undefined) {
    const fy = fromY ?? navigationHeight(fromX, fromZ),
      ty = toY ?? navigationHeight(toX, toZ)
    if (
      navLevelAt(fromX, fromZ, fy) > 0 ||
      navLevelAt(toX, toZ, ty) > 0 ||
      isOnStairFlight(fromX, fy, fromZ) ||
      isOnStairFlight(toX, ty, toZ)
    ) {
      const wps = findNavWaypoints(fromX, fy, fromZ, toX, ty, toZ, maxNodes)
      return wps ? wps.map(([x, z]) => [x, z]) : null
    }
  }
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
