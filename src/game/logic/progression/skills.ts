import { skillValue, type SkillId } from '../../rules'
import { G, useGame } from '../../store'

export function spendSkill(id: SkillId) {
  const s = G()
  const ch = s.character
  if (ch.skillPoints < 1 || skillValue(ch, id) >= 100) return
  useGame.setState({
    character: {
      ...ch,
      skillPoints: ch.skillPoints - 1,
      invested: { ...ch.invested, [id]: (ch.invested[id] ?? 0) + (ch.tagged.includes(id) ? 2 : 1) },
    },
  })
}
