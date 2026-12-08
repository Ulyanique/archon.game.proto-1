import { type AnimClip, type AnimInput } from './types'

export const RUN_SPEED = 3.2

export const WALK_SPEED = 0.25

export const BLEND_TIME = 0.16

/** Приоритет клипов: смерть > падение > попадание > перезарядка > выстрел > прицел > бег/шаг/стойка. */
export function pickClip(i: AnimInput): AnimClip {
  if (i.dead) return 'death'
  if (i.downed) return 'hit'
  if (i.sinceHit < 0.28) return 'hit'
  if (i.reloading) return 'reload'
  if (i.firing) return 'fire'
  if (i.aimed && i.speed < WALK_SPEED) return 'aim'
  if (i.speed >= RUN_SPEED) return 'run'
  if (i.speed >= WALK_SPEED) return 'walk'
  return 'idle'
}
