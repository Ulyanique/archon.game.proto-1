import { extraSkill } from '../../game/logic'
import { SKILLS, rollCheck, type SkillId } from '../../game/rules'
import { G } from '../../game/store'

export function check(skill: SkillId, diff: number) {
  const r = rollCheck(G().character, skill, diff, extraSkill(skill))
  const sk = SKILLS.find((k) => k.id === skill)!.name
  G().note(
    `${sk} (${diff}): ${r.total} — ${r.result === 'success' ? 'успех' : r.result === 'partial' ? 'частично' : 'провал'}`,
    r.result === 'success' ? 'good' : r.result === 'partial' ? 'warn' : 'bad',
  )
  return r.result
}
