import { G, useGame } from '../../store'
import { QUESTS } from '../../story'
import { bus } from '../bus'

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
