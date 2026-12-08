export type BodyPart = 'head' | 'torso' | 'arms' | 'legs' | 'weak'

export const PART_NAMES: Record<BodyPart, string> = { head: 'Голова', torso: 'Торс', arms: 'Руки', legs: 'Ноги', weak: 'Уязвимая зона' }

export const PART_MULT: Record<BodyPart, number> = { head: 2, torso: 1, arms: 0.7, legs: 0.7, weak: 2.5 }

export function calcDamage(base: number, part: BodyPart, dr: number, crit: boolean, mult = 1): number {
  let d = base * PART_MULT[part] * mult
  if (crit) d *= 1.8
  // сопротивление: каждая единица DR снимает 4% урона, не более 80%
  d *= 1 - Math.min(0.8, dr * 0.04)
  return Math.max(1, Math.round(d))
}
