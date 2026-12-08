import { HOME_STASH, RESIDENTIAL_UPPER_OBSTACLES } from '../../game/home'
import { FLOOR_H } from '../hub-layout'
import { chunkSpecs, type Spec } from '../sites'
import { heightAt } from '../terrain'
import { BODY_H, CLEAR, NAV_CELL } from './config'
import { multiFloorBuildingsNear } from './stairs'

const FURN_BOUNDS: Readonly<Record<string, [number, number]>> = {
  bed: [0.9, 2.0],
  table: [1.5, 0.9],
  desk: [1.8, 0.8],
  shelf: [1.6, 0.42],
  lockerbank: [1.8, 0.5],
  cratebox: [1.0, 0.8],
  stove: [0.8, 0.7],
  barrelfire: [0.84, 0.84],
  bench: [1.8, 0.6],
}

export function boxBlocksAt(s: Spec, cx: number, cz: number, baseY: number): boolean {
  const bottom = s.y - (s.sy ?? 0) / 2
  const top = s.y + (s.sy ?? 0) / 2
  if (top < baseY + 0.35) return false // низкий порог/плита — переступаем
  if (bottom > baseY + BODY_H) return false // висит над головой — проходим под ним
  const hx = Math.abs(s.sx ?? 0) / 2 + CLEAR
  const hz = Math.abs(s.sz ?? 0) / 2 + CLEAR
  const ry = s.ry ?? 0,
    dx = cx - s.x,
    dz = cz - s.z
  const c = Math.cos(ry),
    sn = Math.sin(ry)
  return Math.abs(dx * c - dz * sn) <= hx && Math.abs(dx * sn + dz * c) <= hz
}

/** Прямоугольное препятствие в мировых координатах (уровень земли) */
export function boxBlocks(s: Spec, cx: number, cz: number): boolean {
  return boxBlocksAt(s, cx, cz, heightAt(cx, cz))
}

function slopedBoxBlocksAt(s: Spec, cx: number, cz: number, baseY: number): boolean {
  const rx = s.rx ?? 0,
    ry = s.ry ?? 0
  const dx = cx - s.x,
    dz = cz - s.z
  const c = Math.cos(ry),
    sn = Math.sin(ry)
  const lx = dx * c - dz * sn,
    lz = dx * sn + dz * c
  const cr = Math.cos(rx),
    sr = Math.abs(Math.sin(rx))
  const hx = Math.abs(s.sx ?? 0) / 2 + CLEAR
  const hRun = (Math.abs(s.sz ?? 0) * cr + Math.abs(s.sy ?? 0) * sr) / 2
  if (Math.abs(lx) > hx || Math.abs(lz) > hRun + CLEAR) return false
  const clampedZ = Math.max(-hRun, Math.min(hRun, lz))
  const yc = s.y - clampedZ * Math.tan(rx)
  const vHalf = Math.abs(s.sy ?? 0) / (2 * Math.max(0.2, cr))
  return yc + vHalf >= baseY + 0.35 && yc - vHalf <= baseY + BODY_H
}

function pointOnSlab(slabs: Spec[], wx: number, wz: number): boolean {
  for (const s of slabs) {
    const ry = s.ry ?? 0,
      dx = wx - s.x,
      dz = wz - s.z
    const c = Math.cos(ry),
      sn = Math.sin(ry)
    if (Math.abs(dx * c - dz * sn) <= Math.abs(s.sx ?? 0) / 2 + 0.02 && Math.abs(dx * sn + dz * c) <= Math.abs(s.sz ?? 0) / 2 + 0.02)
      return true
  }
  return false
}

// Включая соседние чанки: повёрнутые стены могут пересекать границу.
export function rasterizeObstacles(blocked: Uint8Array, cx: number, cz: number, x0: number, z0: number): Spec[] {
  // статические препятствия чанка
  let specs: Spec[] = []
  try {
    for (let z = cz - 1; z <= cz + 1; z++) for (let x = cx - 1; x <= cx + 1; x++) specs.push(...chunkSpecs(x, z))
  } catch {
    specs = []
  }
  for (const s of specs) {
    if (s.k !== 'box' && s.k !== 'pole' && s.k !== 'turretpad') continue
    if (s.k === 'box' && s.solid === false) continue
    const half = s.k === 'pole' ? 0.25 : s.k === 'turretpad' ? 0.7 : 0
    const rect: Spec = s.k === 'box' ? s : { ...s, sx: half * 2, sy: 9, sz: half * 2, ry: 0, y: s.y + 4.5 }
    const hx = Math.abs(rect.sx ?? 0) / 2 + CLEAR,
      hz = Math.abs(rect.sz ?? 0) / 2 + CLEAR
    const ca = Math.abs(Math.cos(rect.ry ?? 0)),
      sa = Math.abs(Math.sin(rect.ry ?? 0)),
      ex = hx * ca + hz * sa,
      ez = hx * sa + hz * ca
    const i0 = Math.max(0, Math.floor((rect.x - ex - x0) / NAV_CELL)),
      i1 = Math.min(43, Math.ceil((rect.x + ex - x0) / NAV_CELL))
    const j0 = Math.max(0, Math.floor((rect.z - ez - z0) / NAV_CELL)),
      j1 = Math.min(43, Math.ceil((rect.z + ez - z0) / NAV_CELL))
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const wx = x0 + (i + 0.5) * NAV_CELL,
          wz = z0 + (j + 0.5) * NAV_CELL
        if (boxBlocks(rect, wx, wz)) blocked[j * 44 + i] = 1
      }
  }
  return specs
}

/** Проходимость верхних этажей: только на плитах перекрытия и без препятствий уровня. */
export function rasterizeUpperLevels(specs: Spec[], x0: number, z0: number): Uint8Array[] | undefined {
  const buildings = multiFloorBuildingsNear(x0, z0)
  if (!buildings.length) return undefined
  const maxLevel = Math.max(...buildings.map((b) => (b.floors ?? 1) - 1))
  if (maxLevel < 1) return undefined
  const base = heightAt(buildings[0].x, buildings[0].z)
  const levels: Uint8Array[] = []
  for (let level = 1; level <= maxLevel; level++) {
    const fy = base + level * FLOOR_H
    const layer = new Uint8Array(44 * 44).fill(1)
    const slabs = specs.filter(
      (s) =>
        s.k === 'box' &&
        s.solid !== false &&
        !s.rx &&
        !s.rz &&
        (s.sy ?? 0) <= 0.6 &&
        Math.abs(s.y + (s.sy ?? 0) / 2 - fy) <= 0.22,
    )
    if (!slabs.length) {
      levels.push(layer)
      continue
    }
    let minX = Infinity,
      maxX = -Infinity,
      minZ = Infinity,
      maxZ = -Infinity
    for (const s of slabs) {
      const r = Math.hypot(s.sx ?? 0, s.sz ?? 0) / 2
      minX = Math.min(minX, s.x - r)
      maxX = Math.max(maxX, s.x + r)
      minZ = Math.min(minZ, s.z - r)
      maxZ = Math.max(maxZ, s.z + r)
    }
    const si0 = Math.max(0, Math.floor((minX - x0) / NAV_CELL)),
      si1 = Math.min(43, Math.ceil((maxX - x0) / NAV_CELL))
    const sj0 = Math.max(0, Math.floor((minZ - z0) / NAV_CELL)),
      sj1 = Math.min(43, Math.ceil((maxZ - z0) / NAV_CELL))
    const pad = 0.18
    for (let j = sj0; j <= sj1; j++)
      for (let i = si0; i <= si1; i++) {
        const wx = x0 + (i + 0.5) * NAV_CELL,
          wz = z0 + (j + 0.5) * NAV_CELL
        if (
          pointOnSlab(slabs, wx, wz) &&
          pointOnSlab(slabs, wx - pad, wz - pad) &&
          pointOnSlab(slabs, wx + pad, wz - pad) &&
          pointOnSlab(slabs, wx - pad, wz + pad) &&
          pointOnSlab(slabs, wx + pad, wz + pad)
        )
          layer[j * 44 + i] = 0
      }
    const obstacles: Spec[] = []
    for (const s of specs) {
      if (s.k === 'box' && s.solid !== false) obstacles.push(s)
      else if (s.k === 'pole') obstacles.push({ ...s, k: 'box', sx: 0.5, sy: 9, sz: 0.5, ry: 0, y: s.y + 4.5 })
      else if (s.k === 'furn' && Math.abs(s.y - fy) < 0.4) {
        const dim = FURN_BOUNDS[s.kind as string]
        if (dim) obstacles.push({ ...s, k: 'box', sx: dim[0], sy: 1.0, sz: dim[1], y: fy + 0.5 })
      }
    }
    if (Math.abs(HOME_STASH.y - fy) < 0.4) {
      obstacles.push({
        id: 'home:stash',
        k: 'box',
        x: HOME_STASH.x,
        y: HOME_STASH.y + 0.31,
        z: HOME_STASH.z,
        sx: 0.92,
        sy: 0.62,
        sz: 0.54,
        ry: HOME_STASH.ry,
      })
    }
    for (const item of RESIDENTIAL_UPPER_OBSTACLES) {
      if (Math.abs(item.floorY - fy) < 0.4) {
        obstacles.push({
          id: item.id,
          k: 'box',
          x: item.x,
          y: item.floorY + item.sy / 2,
          z: item.z,
          sx: item.sx,
          sy: item.sy,
          sz: item.sz,
          ry: item.ry,
        })
      }
    }
    for (const rect of obstacles) {
      const hx = Math.abs(rect.sx ?? 0) / 2 + CLEAR,
        hz = Math.abs(rect.sz ?? 0) / 2 + CLEAR
      const ca = Math.abs(Math.cos(rect.ry ?? 0)),
        sa = Math.abs(Math.sin(rect.ry ?? 0)),
        ex = hx * ca + hz * sa,
        ez = hx * sa + hz * ca
      const i0 = Math.max(si0, Math.floor((rect.x - ex - x0) / NAV_CELL)),
        i1 = Math.min(si1, Math.ceil((rect.x + ex - x0) / NAV_CELL))
      const j0 = Math.max(sj0, Math.floor((rect.z - ez - z0) / NAV_CELL)),
        j1 = Math.min(sj1, Math.ceil((rect.z + ez - z0) / NAV_CELL))
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          if (layer[j * 44 + i]) continue
          const wx = x0 + (i + 0.5) * NAV_CELL,
            wz = z0 + (j + 0.5) * NAV_CELL
          const hit = rect.rx ? slopedBoxBlocksAt(rect, wx, wz, fy) : boxBlocksAt(rect, wx, wz, fy)
          if (hit) layer[j * 44 + i] = 1
        }
    }
    levels.push(layer)
  }
  return levels
}
