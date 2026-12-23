import type { LevelObject, LevelWallOpening, LevelWallOpeningKind, Vec3Tuple } from './document'

export interface WallColliderSection {
  centerX: number
  centerY: number
  halfX: number
  halfY: number
  halfZ: number
}

export interface WallEndpointExtensions { start: number; end: number }
export interface WallEndpointProfiles { start?: [number, number]; end?: [number, number] }

/** Calculate complementary per-face offsets for endpoint-to-endpoint miter cuts. T-joints stay butt/overlap joints. */
export function wallEndpointMiterProfiles(target: LevelObject, walls: LevelObject[], tolerance = 0.15): WallEndpointProfiles {
  const result: WallEndpointProfiles = {}
  if (!target.wall || target.model !== 'box' || target.behavior || target.assembly || !Number.isFinite(tolerance) || tolerance <= 0) return result
  const yaw = target.rotation[1]
  const axis = [Math.cos(yaw), -Math.sin(yaw)] as const
  const normal = [Math.sin(yaw), Math.cos(yaw)] as const
  const halfLength = target.scale[0] / 2
  const endpoints = [
    { key: 'start' as const, point: [target.position[0] - axis[0] * halfLength, target.position[2] - axis[1] * halfLength] as const, body: axis, sign: 1 },
    { key: 'end' as const, point: [target.position[0] + axis[0] * halfLength, target.position[2] + axis[1] * halfLength] as const, body: [-axis[0], -axis[1]] as const, sign: -1 },
  ]
  const toleranceSquared = tolerance * tolerance
  const openingClearance = (wall: LevelObject, end: 'start' | 'end') => {
    if (!wall.wall?.openings.length) return Number.POSITIVE_INFINITY
    return Math.min(...wall.wall.openings.map((opening) => (end === 'start' ? opening.offset : 1 - opening.offset - opening.width) * wall.scale[0]))
  }
  for (const endpoint of endpoints) {
    let nearest: { body: [number, number]; thickness: number; endpoint: 'start' | 'end'; object: LevelObject } | null = null
    let ambiguousJoint = false
    for (const other of walls) {
      if (other === target || !other.wall || other.model !== 'box' || other.behavior || other.assembly) continue
      const verticalOverlap = Math.min(target.position[1] + target.scale[1] / 2, other.position[1] + other.scale[1] / 2)
        - Math.max(target.position[1] - target.scale[1] / 2, other.position[1] - other.scale[1] / 2)
      if (verticalOverlap <= 1e-6) continue
      const otherYaw = other.rotation[1]
      const otherAxisX = Math.cos(otherYaw)
      const otherAxisZ = -Math.sin(otherYaw)
      const otherHalfLength = other.scale[0] / 2
      const startX = other.position[0] - otherAxisX * otherHalfLength
      const startZ = other.position[2] - otherAxisZ * otherHalfLength
      const dx = otherAxisX * other.scale[0]
      const dz = otherAxisZ * other.scale[0]
      const lengthSquared = dx * dx + dz * dz
      if (lengthSquared < 1e-9) continue
      const projection = ((endpoint.point[0] - startX) * dx + (endpoint.point[1] - startZ) * dz) / lengthSquared
      if (projection < 0 || projection > 1) continue
      const x = startX + dx * projection
      const z = startZ + dz * projection
      const distanceSquared = (endpoint.point[0] - x) ** 2 + (endpoint.point[1] - z) ** 2
      if (distanceSquared > toleranceSquared || distanceSquared > 1e-8 || (projection > 1e-6 && projection < 1 - 1e-6)) continue
      const otherEndpoint = projection <= 1e-6 ? 'start' : 'end'
      const otherBody: [number, number] = projection <= 1e-6 ? [otherAxisX, otherAxisZ] : [-otherAxisX, -otherAxisZ]
      const cosine = Math.max(-1, Math.min(1, endpoint.body[0] * otherBody[0] + endpoint.body[1] * otherBody[1]))
      const angle = Math.acos(cosine)
      if (angle < 0.05 || Math.PI - angle < 0.05) continue
      if (nearest) { ambiguousJoint = true; break }
      nearest = { body: otherBody, thickness: other.scale[2], endpoint: otherEndpoint, object: other }
    }
    if (!nearest || ambiguousJoint) continue
    const bisectorLength = Math.hypot(endpoint.body[0] - nearest.body[0], endpoint.body[1] - nearest.body[1])
    if (bisectorLength < 1e-6) continue
    const bisector: [number, number] = [(endpoint.body[0] - nearest.body[0]) / bisectorLength, (endpoint.body[1] - nearest.body[1]) / bisectorLength]
    const denominator = endpoint.body[0] * bisector[0] + endpoint.body[1] * bisector[1]
    if (Math.abs(denominator) < 0.05) continue
    const miterFactor = Math.abs((normal[0] * bisector[0] + normal[1] * bisector[1]) / denominator)
    const maxMiter = Math.max(target.scale[2], nearest.thickness) * 4
    const offsets = [-target.scale[2] / 2, target.scale[2] / 2].map((side) => endpoint.sign * -side * (normal[0] * bisector[0] + normal[1] * bisector[1]) / denominator)
    const targetMiterReach = target.scale[2] / 2 * miterFactor
    const otherMiterReach = nearest.thickness / 2 * miterFactor
    if (offsets.some((offset) => !Number.isFinite(offset) || Math.abs(offset) > maxMiter)
      || openingClearance(target, endpoint.key) < targetMiterReach + 0.05
      || openingClearance(nearest.object, nearest.endpoint) < otherMiterReach + 0.05) continue
    result[endpoint.key] = [offsets[0], offsets[1]]
  }
  return result
}

/** End a branch wall flush at the near face of a continuous wall for a precise T-joint. */
export function wallEndpointTeeProfiles(target: LevelObject, walls: LevelObject[], tolerance = 0.15): WallEndpointProfiles {
  const result: WallEndpointProfiles = {}
  if (!target.wall || target.model !== 'box' || target.behavior || target.assembly || !Number.isFinite(tolerance) || tolerance <= 0) return result
  const yaw = target.rotation[1]
  const axis = [Math.cos(yaw), -Math.sin(yaw)] as const
  const normal = [Math.sin(yaw), Math.cos(yaw)] as const
  const halfLength = target.scale[0] / 2
  const endpoints = [
    { key: 'start' as const, point: [target.position[0] - axis[0] * halfLength, target.position[2] - axis[1] * halfLength] as const, body: axis, localSign: -1 },
    { key: 'end' as const, point: [target.position[0] + axis[0] * halfLength, target.position[2] + axis[1] * halfLength] as const, body: [-axis[0], -axis[1]] as const, localSign: 1 },
  ]
  const toleranceSquared = tolerance * tolerance
  const openingClearance = (wall: LevelObject, end: 'start' | 'end') => {
    if (!wall.wall?.openings.length) return Number.POSITIVE_INFINITY
    return Math.min(...wall.wall.openings.map((opening) => (end === 'start' ? opening.offset : 1 - opening.offset - opening.width) * wall.scale[0]))
  }
  for (const endpoint of endpoints) {
    let base: { object: LevelObject; normal: [number, number] } | null = null
    let ambiguous = false
    for (const other of walls) {
      if (other === target || !other.wall || other.model !== 'box' || other.behavior || other.assembly) continue
      const verticalOverlap = Math.min(target.position[1] + target.scale[1] / 2, other.position[1] + other.scale[1] / 2)
        - Math.max(target.position[1] - target.scale[1] / 2, other.position[1] - other.scale[1] / 2)
      if (verticalOverlap <= 1e-6) continue
      const otherYaw = other.rotation[1]
      const otherAxis = [Math.cos(otherYaw), -Math.sin(otherYaw)] as const
      const otherHalfLength = other.scale[0] / 2
      const startX = other.position[0] - otherAxis[0] * otherHalfLength
      const startZ = other.position[2] - otherAxis[1] * otherHalfLength
      const dx = otherAxis[0] * other.scale[0]
      const dz = otherAxis[1] * other.scale[0]
      const lengthSquared = dx * dx + dz * dz
      if (lengthSquared < 1e-9) continue
      const projection = ((endpoint.point[0] - startX) * dx + (endpoint.point[1] - startZ) * dz) / lengthSquared
      if (projection <= 1e-6 || projection >= 1 - 1e-6) continue
      const x = startX + dx * projection
      const z = startZ + dz * projection
      const distanceSquared = (endpoint.point[0] - x) ** 2 + (endpoint.point[1] - z) ** 2
      if (distanceSquared > toleranceSquared || distanceSquared > 1e-8) continue
      const baseNormal: [number, number] = [Math.sin(otherYaw), Math.cos(otherYaw)]
      const outward: [number, number] = [-endpoint.body[0], -endpoint.body[1]]
      const denominator = outward[0] * baseNormal[0] + outward[1] * baseNormal[1]
      if (Math.abs(denominator) < 0.05) continue
      const halfSpanAlongBase = target.scale[2] / (2 * Math.abs(denominator))
      const joinCenterAlongBase = projection * other.scale[0]
      const targetBottom = target.position[1] - target.scale[1] / 2
      const targetTop = target.position[1] + target.scale[1] / 2
      const intersectsBaseOpening = other.wall.openings.some((opening) => {
        const openingStart = opening.offset * other.scale[0]
        const openingEnd = (opening.offset + opening.width) * other.scale[0]
        if (joinCenterAlongBase + halfSpanAlongBase <= openingStart || joinCenterAlongBase - halfSpanAlongBase >= openingEnd) return false
        const openingBottom = other.position[1] - other.scale[1] / 2 + opening.sill * other.scale[1]
        const openingTop = openingBottom + opening.height * other.scale[1]
        return Math.min(targetTop, openingTop) - Math.max(targetBottom, openingBottom) > 1e-6
      })
      if (intersectsBaseOpening) continue
      if (base) { ambiguous = true; break }
      base = { object: other, normal: baseNormal }
    }
    if (!base || ambiguous) continue
    const outward: [number, number] = [-endpoint.body[0], -endpoint.body[1]]
    const denominator = outward[0] * base.normal[0] + outward[1] * base.normal[1]
    const side = endpoint.body[0] * base.normal[0] + endpoint.body[1] * base.normal[1] >= 0 ? 1 : -1
    const normalDot = base.normal[0] * normal[0] + base.normal[1] * normal[1]
    const offsets = [-target.scale[2] / 2, target.scale[2] / 2].map((localSide) => {
      const distance = (side * base.object.scale[2] / 2 - localSide * normalDot) / denominator
      return endpoint.localSign * distance
    })
    const reach = Math.max(Math.abs(offsets[0]), Math.abs(offsets[1]))
    if (!Number.isFinite(reach) || reach > Math.max(target.scale[2], base.object.scale[2]) * 4 || openingClearance(target, endpoint.key) < reach + 0.05) continue
    result[endpoint.key] = [offsets[0], offsets[1]]
  }
  return result
}

/** Prefer exact corner miters or T-butt cuts, falling back per endpoint when a join is unsafe. */
export function wallEndpointProfiles(target: LevelObject, walls: LevelObject[], tolerance = 0.15): WallEndpointProfiles {
  const miter = wallEndpointMiterProfiles(target, walls, tolerance)
  const tee = wallEndpointTeeProfiles(target, walls, tolerance)
  return { start: miter.start ?? tee.start, end: miter.end ?? tee.end }
}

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
