type FlatVector = { x: number; z: number }

/** Signed screen-space bearing to a damage source (forward = zero, right = positive). */
export function damageBearing(source: FlatVector, origin: FlatVector, forward: FlatVector): number | null {
  const dx = source.x - origin.x
  const dz = source.z - origin.z
  const sourceLength = Math.hypot(dx, dz)
  const forwardLength = Math.hypot(forward.x, forward.z)
  if (!(sourceLength > 1e-6) || !(forwardLength > 1e-6)) return null
  if (![dx, dz, forward.x, forward.z].every(Number.isFinite)) return null
  const rightX = -forward.z / forwardLength
  const rightZ = forward.x / forwardLength
  const forwardX = forward.x / forwardLength
  const forwardZ = forward.z / forwardLength
  return Math.atan2(dx * rightX + dz * rightZ, dx * forwardX + dz * forwardZ)
}
