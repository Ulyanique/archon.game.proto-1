export const LEAN_MAX_OFFSET = 0.32
export const LEAN_MAX_ROLL = 0.085
export const LEAN_CLEARANCE = 0.12
const LEAN_RESPONSE = 13

export function leanInput(left: boolean, right: boolean) {
  return Number(right) - Number(left)
}

/** Smooth normalized lean input into a camera-only lean state. */
export function advanceLean(current: number, target: number, dt: number) {
  const safeCurrent = Number.isFinite(current) ? Math.max(-1, Math.min(1, current)) : 0
  const safeTarget = Number.isFinite(target) ? Math.max(-1, Math.min(1, target)) : 0
  const elapsed = Number.isFinite(dt) && dt > 0 ? dt : 0
  const blend = 1 - Math.exp(-LEAN_RESPONSE * elapsed)
  const next = safeCurrent + (safeTarget - safeCurrent) * blend
  return Math.abs(next) < 0.001 ? 0 : next
}

/** Convert normalized lean to a camera offset, keeping clearance from a raycast obstruction. */
export function resolveLeanPose(lean: number, obstructionDistance: number | null, allowRoll = true) {
  const normalized = Number.isFinite(lean) ? Math.max(-1, Math.min(1, lean)) : 0
  const available = obstructionDistance === null
    ? LEAN_MAX_OFFSET
    : Number.isFinite(obstructionDistance)
      ? Math.max(0, Math.min(LEAN_MAX_OFFSET, obstructionDistance - LEAN_CLEARANCE))
      : 0
  const offset = Math.sign(normalized) * Math.min(Math.abs(normalized) * LEAN_MAX_OFFSET, available)
  const roll = allowRoll && offset !== 0 ? -(offset / LEAN_MAX_OFFSET) * LEAN_MAX_ROLL : 0
  return { offset, roll }
}
