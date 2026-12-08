import { FLOOR_H, HUB_BUILDINGS, rotateXZ } from '../hub-layout'
import { stairPlan } from '../hub-upgrade/building-parts/stairs'
import { roadFloor } from '../roads/earthworks'
import { CHUNK, heightAt } from '../terrain'
import { NAV_CELL } from './config'

export interface StairNode {
  id: string
  building: string
  x: number
  y: number
  z: number
  level: number
  tol: number
  /** Привязывается к ближайшим проходимым клеткам сетки своего этажа. */
  grid: boolean
  edges: { to: string; cost: number }[]
}

const MULTI_BUILDINGS = HUB_BUILDINGS.filter((b) => (b.floors ?? 1) > 1)

function buildingAt(x: number, z: number, pad = 0.6) {
  for (const b of MULTI_BUILDINGS) {
    const [lx, lz] = rotateXZ(x, z, b.x, b.z, -b.angle)
    if (Math.abs(lx - b.x) <= b.w / 2 + pad && Math.abs(lz - b.z) <= b.d / 2 + pad) return b
  }
  return undefined
}

/** Многоэтажные постройки, затрагивающие чанк с началом (x0, z0). */
export function multiFloorBuildingsNear(x0: number, z0: number) {
  const cx = x0 + CHUNK / 2,
    cz = z0 + CHUNK / 2,
    half = CHUNK / 2 + 4
  return MULTI_BUILDINGS.filter((b) => {
    const r = Math.hypot(b.w, b.d) / 2
    return Math.abs(b.x - cx) <= half + r && Math.abs(b.z - cz) <= half + r
  })
}

/** Высота опорного пола для заданного уровня в точке (x, z). */
export function levelFloorY(x: number, z: number, level: number): number {
  if (level <= 0) return roadFloor(x, z) ?? heightAt(x, z)
  const b = buildingAt(x, z, 2)
  const base = b ? heightAt(b.x, b.z) : heightAt(x, z)
  return base + level * FLOOR_H
}

/** Номер этажа для точки мира. Вне многоэтажных зданий всегда 0. */
export function navLevelAt(x: number, z: number, y?: number): number {
  if (y === undefined) return 0
  const b = buildingAt(x, z, 0.6)
  if (!b) return 0
  const base = heightAt(b.x, b.z),
    floors = b.floors ?? 1
  return Math.max(0, Math.min(floors - 1, Math.round((y - base) / FLOOR_H)))
}

/** Стоит ли точка прямо на наклонном марше (между посадочными площадками). */
export function isOnStairFlight(x: number, y: number, z: number): boolean {
  return !!stairFlightAt(x, y, z)
}

export function stairFlightAt(x: number, y: number, z: number) {
  const b = buildingAt(x, z, 0.4)
  if (!b) return undefined
  const [lx, lz] = rotateXZ(x, z, b.x, b.z, -b.angle)
  const p = stairPlan(b),
    base = heightAt(b.x, b.z)
  if (lz < p.zHigh - 0.1 || lz > p.zLow + 0.1) return undefined
  for (let f = 0; f < p.flights; f++) {
    const west = f % 2 === 0
    const xMin = west ? p.x0 - 0.1 : p.midX - 0.08,
      xMax = west ? p.midX + 0.08 : p.x1 + 0.1
    if (lx < xMin || lx > xMax) continue
    const t = Math.max(0, Math.min(1, west ? (p.zLow - lz) / p.run : (lz - p.zHigh) / p.run))
    const rampY = base + (f + t) * FLOOR_H
    if (Math.abs(y - rampY) < 1.15) {
      return {
        building: b.name,
        flight: f,
        footId: `p:${b.name}:foot:${f}`,
        headId: `p:${b.name}:head:${f}`,
      }
    }
  }
  return undefined
}

let cachedNodes: Map<string, StairNode> | null = null

function buildStairNodes(): Map<string, StairNode> {
  const nodes = new Map<string, StairNode>()
  const ensure = (id: string, building: string, x: number, y: number, z: number, level: number, tol: number, grid: boolean) => {
    let n = nodes.get(id)
    if (!n) {
      n = { id, building, x, y, z, level, tol, grid, edges: [] }
      nodes.set(id, n)
    }
    return n
  }
  const link = (a: StairNode, b: StairNode) => {
    const cost = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) / NAV_CELL
    if (!a.edges.some((e) => e.to === b.id)) a.edges.push({ to: b.id, cost })
    if (!b.edges.some((e) => e.to === a.id)) b.edges.push({ to: a.id, cost })
  }
  for (const b of MULTI_BUILDINGS) {
    const p = stairPlan(b),
      base = heightAt(b.x, b.z)
    const rot = (lx: number, lz: number) => rotateXZ(lx, lz, b.x, b.z, b.angle)
    // Небольшой сдвиг к центру прохода между подоконным радиатором и поручнем.
    const westX = (p.x0 + p.midX) / 2 + 0.06,
      eastX = (p.midX + p.x1) / 2,
      roomX = p.x1 + 0.85,
      zSouth = p.zLow + 0.28,
      zNorth = p.zHigh - 0.65
    for (let f = 0; f < p.flights; f++) {
      const west = f % 2 === 0,
        lowY = base + f * FLOOR_H,
        highY = base + (f + 1) * FLOOR_H
      const [fx, fz] = rot(west ? westX : eastX, west ? zSouth : zNorth)
      const [hx, hz] = rot(west ? westX : eastX, west ? zNorth : zSouth)
      const [elx, elz] = rot(roomX, west ? zSouth : zNorth)
      const [ehx, ehz] = rot(roomX, west ? zNorth : zSouth)
      const foot = ensure(`p:${b.name}:foot:${f}`, b.name, fx, lowY, fz, f, 0.28, false)
      if (f === 0 && west) {
        // Обход распашной входной створки, открытой внутрь у южной стены.
        const [shx, shz] = rot(p.x1 + 1.35, p.zLow - 0.95)
        const [stx, stz] = rot(p.x1 + 0.25, zSouth)
        const sHall = ensure(`p:${b.name}:sRoom:0`, b.name, shx, lowY, shz, 0, 0.35, true)
        const sTurn = ensure(`p:${b.name}:sTurn:0`, b.name, stx, lowY, stz, 0, 0.3, false)
        link(sHall, sTurn)
        link(sTurn, foot)
      } else {
        const entryLow = ensure(
          `p:${b.name}:${west ? 'sRoom' : 'nRoom'}:${f}`,
          b.name,
          elx,
          lowY,
          elz,
          f,
          0.35,
          true,
        )
        link(entryLow, foot)
      }
      const head = ensure(`p:${b.name}:head:${f}`, b.name, hx, highY, hz, f + 1, 0.28, false)
      const entryHigh = ensure(
        `p:${b.name}:${west ? 'nRoom' : 'sRoom'}:${f + 1}`,
        b.name,
        ehx,
        highY,
        ehz,
        f + 1,
        0.35,
        true,
      )
      link(foot, head)
      link(head, entryHigh)
      if (f > 0) {
        const prevHead = nodes.get(`p:${b.name}:head:${f - 1}`)
        if (prevHead) link(prevHead, foot)
      }
    }
    // Перекрытая западная лента верхних этажей (level >= 2): проход шириной 1.5 м
    // между внешней стеной и оградой колодца.
    for (let level = 2; level <= p.flights; level++) {
      const y = base + level * FLOOR_H
      const [tsx, tsz] = rot(eastX, p.zLow + 0.42)
      const [wsx, wsz] = rot(westX, p.zLow + 0.42)
      const [wmx, wmz] = rot(westX, (p.zLow + p.zHigh) / 2)
      const [wnx, wnz] = rot(westX, zNorth)
      const [nrx, nrz] = rot(roomX, zNorth)
      const sTurn = ensure(`p:${b.name}:wTurn:${level}`, b.name, tsx, y, tsz, level, 0.26, false)
      const wSouth = ensure(`p:${b.name}:wSouth:${level}`, b.name, wsx, y, wsz, level, 0.26, false)
      const wMid = ensure(`p:${b.name}:wMid:${level}`, b.name, wmx, y, wmz, level, 0.28, false)
      const wNorth = ensure(`p:${b.name}:wNorth:${level}`, b.name, wnx, y, wnz, level, 0.28, false)
      const nRoom = ensure(`p:${b.name}:nRoom:${level}`, b.name, nrx, y, nrz, level, 0.35, true)
      const sRoom = nodes.get(`p:${b.name}:sRoom:${level}`)
      const headPrev = nodes.get(`p:${b.name}:head:${level - 1}`)
      if (headPrev && (level - 1) % 2 === 1) link(headPrev, sTurn)
      if (sRoom) link(sRoom, sTurn)
      link(sTurn, wSouth)
      link(wSouth, wMid)
      link(wMid, wNorth)
      link(wNorth, nRoom)
    }
  }
  return nodes
}

export function resetStairNodes() {
  cachedNodes = null
}

export function stairNodes(): Map<string, StairNode> {
  if (!cachedNodes) cachedNodes = buildStairNodes()
  return cachedNodes
}

/** Привязка произвольной точки внутри лестничного ствола к узлам графа. */
export function shaftLinksAt(x: number, y: number, z: number): { id: string; cost: number }[] {
  const b = buildingAt(x, z, 0.4)
  if (!b) return []
  const graph = stairNodes()
  const onFlight = stairFlightAt(x, y, z)
  if (onFlight) {
    const out: { id: string; cost: number }[] = []
    for (const id of [onFlight.footId, onFlight.headId]) {
      const n = graph.get(id)
      if (n) out.push({ id, cost: Math.hypot(x - n.x, y - n.y, z - n.z) / NAV_CELL })
    }
    return out
  }
  const [lx, lz] = rotateXZ(x, z, b.x, b.z, -b.angle)
  const p = stairPlan(b),
    base = heightAt(b.x, b.z)
  if (lx < p.x0 - 0.15 || lx > p.x1 + 0.5) return []
  const level = navLevelAt(x, z, y)
  if (Math.abs(y - (base + level * FLOOR_H)) > 1.15) return []
  // Узкая западная лента верхнего этажа.
  if (level >= 2 && lx <= p.midX + 0.05 && lz >= p.zHigh - 0.8 && lz <= p.zLow + 0.6) {
    const out: { id: string; cost: number }[] = []
    for (const suffix of ['wSouth', 'wMid', 'wNorth']) {
      const id = `p:${b.name}:${suffix}:${level}`,
        n = graph.get(id)
      if (n) out.push({ id, cost: Math.hypot(x - n.x, z - n.z) / NAV_CELL })
    }
    return out
  }
  // Северная или южная посадочная площадка на этаже.
  const out: { id: string; cost: number }[] = []
  for (const n of graph.values()) {
    if (n.building !== b.name || n.level !== level) continue
    const [nlx, nlz] = rotateXZ(n.x, n.z, b.x, b.z, -b.angle)
    // Не связываем через ограду колодца.
    if ((lz <= p.zHigh + 0.15 && nlz <= p.zHigh + 0.15) || (lz >= p.zLow - 0.15 && nlz >= p.zLow - 0.15)) {
      if (level >= 2 && lz >= p.zLow - 0.15 && (lx < p.midX) !== (nlx < p.midX) && Math.min(lz, nlz) < p.zLow + 0.05) continue
      out.push({ id: n.id, cost: Math.hypot(x - n.x, z - n.z) / NAV_CELL })
    }
  }
  return out
}
