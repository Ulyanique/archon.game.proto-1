export const MELEE_WINDUP_SECONDS = 0.32

type WindupStep = { remaining: number; strike: boolean; cancelled: boolean }

/** Advance one committed melee tell; stepping outside range cancels instead of dealing damage. */
export function tickMeleeWindup(remaining: number, dt: number, inRange: boolean): WindupStep {
  if (!(remaining > 0)) return { remaining: 0, strike: false, cancelled: false }
  if (!inRange) return { remaining: 0, strike: false, cancelled: true }
  const next = Math.max(0, remaining - Math.max(0, dt))
  return { remaining: next, strike: next === 0, cancelled: false }
}
