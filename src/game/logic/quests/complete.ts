import { G, useGame } from '../../store'
import { QUESTS } from '../../story'
import { bus } from '../bus'
import { applyEffect } from '../effects'
import { setFlag } from '../flags'
import { gainXp } from '../progression'
import { adjustApproval } from '../reputation'

export function completeQuest(id: string, outcome: string) {
  const def = QUESTS[id]
  if (!def) return
  const s = G()
  const q = s.quests[id] ?? { stage: Object.keys(def.stages)[0], status: 'active' as const, log: [] }
  if (q.status === 'done' && !(id === 'main_power' && outcome !== q.outcome)) return
  const txt = def.outcomes?.[outcome] ?? ''
  useGame.setState({ quests: { ...s.quests, [id]: { ...q, status: 'done', outcome, log: [...q.log, 'Итог: ' + txt] } } })
  s.note(`Задание выполнено: ${def.title}`, 'good')
  if (id !== 'main_power') gainXp(80)
  else gainXp(outcome === 'partial' ? 100 : 400)
  if (outcome !== 'smash') useGame.setState((st) => ({ stats: { ...st.stats, peaceful: st.stats.peaceful + 1 } }))
  if (id === 'main_power') {
    if (outcome === 'partial') {
      setFlag('power', 0.7)
      setFlag('power_relapse', G().time + 30)
    }
    if (outcome === 'hidden') {
      applyEffect({ t: 'econ', res: 'electronics', n: 0.6 })
      setFlag('power_lie', true)
    }
    const ap: Record<string, number> = { deal: 8, cut: -25, private: -10, hidden: -15, partial: 0 }
    if (ap[outcome]) adjustApproval(ap[outcome])
  }
  bus.emit('quest')
}
