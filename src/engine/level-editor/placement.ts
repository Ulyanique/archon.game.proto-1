import type { Vec3Tuple } from './document'

/** Translate an object so the lowest point of its world-space bounds rests on a surface. */
export function positionObjectOnSurface(position: Vec3Tuple, boundsMinY: number, surfaceY = 0): Vec3Tuple {
  return [position[0], position[1] + surfaceY - boundsMinY, position[2]]
}

export interface LevelObjectBounds { min: Vec3Tuple; max: Vec3Tuple }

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
