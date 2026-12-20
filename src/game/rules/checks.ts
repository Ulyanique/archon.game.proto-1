import { type Character } from './character'
import { skillValue, type SkillId } from './skills'

export type CheckResult = 'success' | 'partial' | 'fail'

export interface Check {
  skill: SkillId
  diff: number
}

/** Шанс полного успеха в процентах (для Аналитика) */
export function checkChance(ch: Character, skill: SkillId, diff: number, extra = 0): number {
  const v = skillValue(ch, skill, extra) + (ch.special.L - 5) * 2
  // бросок d21 - 10 → [-10, +10]
  const need = diff - v
  return Math.round(Math.max(0, Math.min(1, (10 - need + 1) / 21)) * 100)
}

export function rollCheck(
  ch: Character,
  skill: SkillId,
  diff: number,
  extra = 0,
  rnd = Math.random,
): { result: CheckResult; roll: number; total: number } {
  const roll = Math.floor(rnd() * 21) - 10
  const total = skillValue(ch, skill, extra) + (ch.special.L - 5) * 2 + roll
  let result: CheckResult = total >= diff ? 'success' : total >= diff - 15 ? 'partial' : 'fail'
  if (skill === 'speech' && result === 'partial' && ch.perks.includes('negotiator')) result = 'success'
  return { result, roll, total }
}
