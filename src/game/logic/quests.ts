import { G, useGame } from '../store'
import { QUESTS } from '../story'
import { bus } from './bus'
import { applyEffect } from './effects'
import { setFlag } from './flags'
import { gainXp } from './progression'
import { adjustApproval } from './reputation'

// ───── квесты ─────
export function advanceQuest(id: string, stage: string) {
  const def = QUESTS[id]
  if (!def) return
  const s = G()
  const q = s.quests[id]
  const order = Object.keys(def.stages)
  if (!q) {
    useGame.setState({ quests: { ...s.quests, [id]: { stage, status: 'active', log: [def.stages[stage]] } } })
    s.note(`Новое задание: ${def.title}`, 'good')
    bus.emit('quest')
    return
  }
  if (q.status !== 'active') return
  if (order.indexOf(stage) <= order.indexOf(q.stage)) return
  useGame.setState({ quests: { ...s.quests, [id]: { ...q, stage, log: [...q.log, def.stages[stage]] } } })
  s.note(`Журнал обновлён: ${def.title}`, 'info')
  bus.emit('quest')
}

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

export function questMarkers(): { x: number; z: number; title: string }[] {
  const out: { x: number; z: number; title: string }[] = []
  for (const [id, q] of Object.entries(G().quests)) {
    if (q.status !== 'active') continue
    const m = QUESTS[id].marker?.(q.stage)
    if (m) out.push({ x: m[0], z: m[1], title: QUESTS[id].title })
  }
  return out
}
