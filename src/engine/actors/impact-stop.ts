export const MIN_PLAYER_HIT_STOP = 0.018
export const MAX_PLAYER_HIT_STOP = 0.045
const DAMAGE_SCALE = 0.00045

/** A tiny local hit-stop for surviving actors struck by the player; world simulation never pauses. */
export function playerHitStopDuration(owner: string, damage: number, targetSurvives: boolean) {
  if (owner !== 'player' || !targetSurvives || !Number.isFinite(damage) || damage <= 0) return 0
  return Math.min(MAX_PLAYER_HIT_STOP, MIN_PLAYER_HIT_STOP + damage * DAMAGE_SCALE)
}

/** Consume the frozen portion of a render step and return only the remaining animation time. */
export function advanceImpactStop(remaining: number, dt: number) {
  const elapsed = Number.isFinite(dt) && dt > 0 ? dt : 0
  const pause = Number.isFinite(remaining) && remaining > 0 ? remaining : 0
  const frozen = Math.min(pause, elapsed)
  return { remaining: Math.max(0, pause - elapsed), animationDt: elapsed - frozen }
}
