import type { LevelObject, LevelWallOpening, LevelWallOpeningKind, Vec3Tuple } from './document'

export interface WallColliderSection {
  centerX: number
  centerY: number
  halfX: number
  halfY: number
  halfZ: number
}

export interface WallEndpointExtensions { start: number; end: number }

/** Add a small hidden overlap at connected wall ends to close corner and T-joint gaps. */
export function wallEndpointExtensions(target: LevelObject, walls: LevelObject[], tolerance = 0.15): WallEndpointExtensions {
  const result: WallEndpointExtensions = { start: 0, end: 0 }
  if (!target.wall || target.model !== 'box' || target.behavior || target.assembly || !Number.isFinite(tolerance) || tolerance <= 0) return result
  const targetYaw = target.rotation[1]
  const targetHalfLength = target.scale[0] / 2
  const targetBottom = target.position[1] - target.scale[1] / 2
  const targetTop = target.position[1] + target.scale[1] / 2
  const targetAxis = [Math.cos(targetYaw), -Math.sin(targetYaw)] as const
  const points = [
    { point: [target.position[0] - targetAxis[0] * targetHalfLength, target.position[2] - targetAxis[1] * targetHalfLength] as const, body: [targetAxis[0], targetAxis[1]] as const, key: 'start' as const },
    { point: [target.position[0] + targetAxis[0] * targetHalfLength, target.position[2] + targetAxis[1] * targetHalfLength] as const, body: [-targetAxis[0], -targetAxis[1]] as const, key: 'end' as const },
  ]
  for (const endpoint of points) {
    for (const other of walls) {
      if (other === target || !other.wall || other.model !== 'box' || other.behavior || other.assembly) continue
      const otherBottom = other.position[1] - other.scale[1] / 2
      const otherTop = other.position[1] + other.scale[1] / 2
      if (Math.min(targetTop, otherTop) - Math.max(targetBottom, otherBottom) <= 1e-6) continue
      const yaw = other.rotation[1]
      const halfLength = other.scale[0] / 2
      const axisX = Math.cos(yaw)
      const axisZ = -Math.sin(yaw)
      const startX = other.position[0] - axisX * halfLength
      const startZ = other.position[2] - axisZ * halfLength
      const dx = axisX * other.scale[0]
      const dz = axisZ * other.scale[0]
      const lengthSquared = dx * dx + dz * dz
      if (lengthSquared < 1e-9) continue
      const projection = Math.max(0, Math.min(1, ((endpoint.point[0] - startX) * dx + (endpoint.point[1] - startZ) * dz) / lengthSquared))
      const x = startX + dx * projection
      const z = startZ + dz * projection
      if ((endpoint.point[0] - x) ** 2 + (endpoint.point[1] - z) ** 2 > tolerance * tolerance) continue
      const directions: Array<[number, number]> = []
      if (projection < 1e-6) directions.push([axisX, axisZ])
      else if (projection > 1 - 1e-6) directions.push([-axisX, -axisZ])
      else directions.push([axisX, axisZ], [-axisX, -axisZ])
      for (const direction of directions) {
        const cosine = Math.max(-1, Math.min(1, endpoint.body[0] * direction[0] + endpoint.body[1] * direction[1]))
        const angle = Math.acos(cosine)
        if (angle < 0.05 || Math.PI - angle < 0.05) continue
        const halfThickness = Math.max(target.scale[2], other.scale[2]) / 2
        const overlap = Math.min(halfThickness / Math.tan(angle / 2), halfThickness * 4)
        result[endpoint.key] = Math.max(result[endpoint.key], overlap)
      }
    }
  }
  return result
}

export interface WallOpeningDoorPlacement { position: Vec3Tuple; width: number; height: number; yaw: number }

/** Snap a drawn wall point to the nearest existing wall centerline or endpoint within a world-space radius. */
export function snapPointToWallNetwork(point: Vec3Tuple, walls: LevelObject[], tolerance: number): Vec3Tuple {
  if (!Number.isFinite(tolerance) || tolerance <= 0) return [...point]
  const thresholdSquared = tolerance * tolerance
  let bestDistanceSquared = thresholdSquared
  let best: Vec3Tuple | null = null
  for (const wall of walls) {
    if (!wall.wall || wall.model !== 'box' || wall.behavior || wall.assembly) continue
    const yaw = wall.rotation[1]
    const halfLength = wall.scale[0] / 2
    const axisX = Math.cos(yaw) * halfLength
    const axisZ = -Math.sin(yaw) * halfLength
    const startX = wall.position[0] - axisX
    const startZ = wall.position[2] - axisZ
    const endX = wall.position[0] + axisX
    const endZ = wall.position[2] + axisZ
    const dx = endX - startX
    const dz = endZ - startZ
    const lengthSquared = dx * dx + dz * dz
    if (lengthSquared < 1e-9) continue
    const projection = Math.max(0, Math.min(1, ((point[0] - startX) * dx + (point[2] - startZ) * dz) / lengthSquared))
    const x = startX + dx * projection
    const z = startZ + dz * projection
    const distanceSquared = (point[0] - x) ** 2 + (point[2] - z) ** 2
    if (distanceSquared <= bestDistanceSquared) {
      bestDistanceSquared = distanceSquared
      best = [x, point[1], z]
    }
  }
  return best ?? [...point]
}

/** Place the native door leaf at the opening floor, following the wall's translation and yaw. */
export function wallOpeningDoorPlacement(position: Vec3Tuple, rotation: Vec3Tuple, scale: Vec3Tuple, opening: LevelWallOpening): WallOpeningDoorPlacement {
  const localX = (opening.offset + opening.width / 2 - 0.5) * scale[0]
  const yaw = rotation[1]
  return {
    position: [
      position[0] + Math.cos(yaw) * localX,
      position[1] - scale[1] / 2 + opening.sill * scale[1],
      position[2] - Math.sin(yaw) * localX,
    ],
    width: opening.width * scale[0],
    height: opening.height * scale[1],
    yaw,
  }
}

/** Opening dimensions are fractions of wall width/height, preserving their shape when the wall is scaled. */
export function isValidWallOpenings(scale: Vec3Tuple, openings: LevelWallOpening[]): boolean {
  if (!Array.isArray(openings) || openings.length > 32) return false
  const ids = new Set<string>()
  for (const opening of openings) {
    if (!opening || !/^[a-zA-Z0-9_-]{1,64}$/.test(opening.id) || ids.has(opening.id)) return false
    ids.add(opening.id)
    if (opening.kind !== 'door' && opening.kind !== 'window') return false
    if (opening.door !== undefined && typeof opening.door !== 'boolean') return false
    if (opening.door !== undefined && opening.kind !== 'door') return false
    if (opening.window !== undefined && typeof opening.window !== 'boolean') return false
    if (opening.window !== undefined && opening.kind !== 'window') return false
    if (![opening.offset, opening.width, opening.height, opening.sill].every(Number.isFinite)) return false
    if (opening.offset < 0 || opening.width <= 0 || opening.offset + opening.width > 1 + 1e-9) return false
    if (opening.offset * scale[0] < 0.05 - 1e-9 || (1 - opening.offset - opening.width) * scale[0] < 0.05 - 1e-9) return false
    if (opening.height <= 0 || opening.sill < 0 || opening.sill + opening.height > 1 + 1e-9) return false
    if (opening.kind === 'door' && opening.sill > 1e-9) return false
    if (opening.width * scale[0] < 0.4 || opening.height * scale[1] < 0.4) return false
  }
  const horizontal = [...openings].sort((a, b) => a.offset - b.offset)
  for (let index = 1; index < horizontal.length; index++) {
    if (horizontal[index - 1].offset + horizontal[index - 1].width > horizontal[index].offset + 1e-9) return false
  }
  return true
}

/** Find the first free horizontal interval and add a practical default door/window opening. */
export function createWallOpening(scale: Vec3Tuple, openings: LevelWallOpening[], kind: LevelWallOpeningKind): LevelWallOpening | null {
  if (openings.length >= 32 || (kind !== 'door' && kind !== 'window')) return null
  const widthMeters = Math.min(kind === 'door' ? 0.9 : 1.2, scale[0] * 0.8)
  const heightMeters = Math.min(kind === 'door' ? 2.1 : 1, scale[1] * (kind === 'door' ? 0.9 : 0.45))
  if (widthMeters < 0.4 || heightMeters < 0.4 || scale[0] <= 0 || scale[1] <= 0) return null
  const width = widthMeters / scale[0]
  const height = heightMeters / scale[1]
  const sorted = [...openings].sort((a, b) => a.offset - b.offset)
  const edgeMargin = 0.05 / scale[0]
  let offset = (1 - width) / 2
  const centerIsFree = offset >= edgeMargin && offset + width <= 1 - edgeMargin
    && sorted.every((existing) => offset + width <= existing.offset + 1e-9 || existing.offset + existing.width <= offset + 1e-9)
  if (!centerIsFree) {
    let cursor = edgeMargin
    let found = false
    for (const existing of sorted) {
      if (existing.offset - cursor >= width - 1e-9) { offset = cursor; found = true; break }
      cursor = Math.max(cursor, existing.offset + existing.width)
    }
    if (!found && cursor + width <= 1 - edgeMargin + 1e-9) { offset = cursor; found = true }
    if (!found) return null
  }
  if (offset + width > 1 + 1e-9) return null
  const sillMeters = kind === 'window' ? Math.min(0.9, scale[1] - heightMeters) : 0
  const opening: LevelWallOpening = {
    id: nextOpeningId(openings), kind, offset, width, height,
    sill: sillMeters / scale[1],
  }
  return isValidWallOpenings(scale, [...openings, opening]) ? opening : null
}

function nextOpeningId(openings: LevelWallOpening[]) {
  let index = 1
  const ids = new Set(openings.map((opening) => opening.id))
  while (ids.has(`opening_${index}`)) index++
  return `opening_${index}`
}

/** Decompose a wall into exact local-space box colliders around its non-overlapping openings. */
export function wallColliderSections(scale: Vec3Tuple, openings: LevelWallOpening[], startExtension = 0, endExtension = 0): WallColliderSection[] {
  const start = -0.5 - Math.max(0, startExtension) / scale[0]
  const end = 0.5 + Math.max(0, endExtension) / scale[0]
  if (!openings.length) return [{ centerX: (start + end) * 0.5 * scale[0], centerY: 0, halfX: (end - start) * 0.5 * scale[0], halfY: scale[1] / 2, halfZ: scale[2] / 2 }]
  const sorted = [...openings].sort((a, b) => a.offset - b.offset)
  const intervals: Array<{ from: number; to: number; opening?: LevelWallOpening }> = []
  let cursor = start
  for (const opening of sorted) {
    const left = -0.5 + opening.offset
    const right = left + opening.width
    if (left > cursor) intervals.push({ from: cursor, to: left })
    intervals.push({ from: left, to: right, opening })
    cursor = right
  }
  if (cursor < end) intervals.push({ from: cursor, to: end })
  const sections: WallColliderSection[] = []
  const appendSection = (fromX: number, toX: number, fromY: number, toY: number) => {
    if (toX - fromX <= 1e-9 || toY - fromY <= 1e-9) return
    sections.push({
      centerX: (fromX + toX) * 0.5 * scale[0],
      centerY: (fromY + toY) * 0.5 * scale[1],
      halfX: (toX - fromX) * 0.5 * scale[0],
      halfY: (toY - fromY) * 0.5 * scale[1],
      halfZ: scale[2] * 0.5,
    })
  }
  for (const interval of intervals) {
    const opening = interval.opening
    if (!opening) { appendSection(interval.from, interval.to, -0.5, 0.5); continue }
    const holeBottom = -0.5 + opening.sill
    const holeTop = holeBottom + opening.height
    appendSection(interval.from, interval.to, -0.5, holeBottom)
    appendSection(interval.from, interval.to, holeTop, 0.5)
    if (opening.window) {
      const frameInsetX = Math.min(0.015, opening.width * 0.08) * scale[0]
      const frameInsetY = Math.min(0.015, opening.height * 0.08) * scale[1]
      const halfX = Math.max(0, (opening.width * scale[0] - frameInsetX * 2) / 2)
      const halfY = Math.max(0, (opening.height * scale[1] - frameInsetY * 2) / 2)
      if (halfX > 0.02 && halfY > 0.02) sections.push({
        centerX: (interval.from + interval.to) * 0.5 * scale[0],
        centerY: (holeBottom + holeTop) * 0.5 * scale[1],
        halfX,
        halfY,
        halfZ: Math.min(scale[2] / 2, 0.015),
      })
    }
  }
  return sections
}
