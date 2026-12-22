import type { Vec3Tuple } from './document'

/** Translate an object so the lowest point of its world-space bounds rests on a surface. */
export function positionObjectOnSurface(position: Vec3Tuple, boundsMinY: number, surfaceY = 0): Vec3Tuple {
  return [position[0], position[1] + surfaceY - boundsMinY, position[2]]
}

export interface LevelObjectBounds { min: Vec3Tuple; max: Vec3Tuple }

export interface WallSegmentTransform { position: Vec3Tuple; scale: Vec3Tuple; rotation: Vec3Tuple }

/** Return a centered, upright box transform joining two ground-plane points. */
export function wallSegmentTransform(start: Vec3Tuple, end: Vec3Tuple, height = 3, thickness = 0.2): WallSegmentTransform | null {
  const dx = end[0] - start[0]
  const dz = end[2] - start[2]
  const length = Math.hypot(dx, dz)
  if (!Number.isFinite(length) || length < 0.2 || !Number.isFinite(height) || height <= 0 || !Number.isFinite(thickness) || thickness <= 0) return null
  return {
    position: [(start[0] + end[0]) / 2, Math.min(start[1], end[1]) + height / 2, (start[2] + end[2]) / 2],
    scale: [length, height, thickness],
    rotation: [0, Math.atan2(-dz, dx) || 0, 0],
  }
}

/** Snap a world-space point to a positive grid step without changing its elevation. */
export function snapPlacementPoint(point: Vec3Tuple, step: number): Vec3Tuple {
  const grid = Number.isFinite(step) && step > 0 ? step : 1
  return [Math.round(point[0] / grid) * grid, point[1], Math.round(point[2] / grid) * grid]
}

/** True when a collidable object's upper face can support the authored player spawn. */
export function boundsSupportSpawn(bounds: LevelObjectBounds, spawn: Vec3Tuple, tolerance = 0.35): boolean {
  const [x, y, z] = spawn
  const [minX, minY, minZ] = bounds.min
  const [maxX, maxY, maxZ] = bounds.max
  return maxX - minX >= 0.02 && maxY - minY >= 0.02 && maxZ - minZ >= 0.02
    && x >= minX - 0.05 && x <= maxX + 0.05
    && z >= minZ - 0.05 && z <= maxZ + 0.05
    && Math.abs(maxY - y) <= tolerance
}
