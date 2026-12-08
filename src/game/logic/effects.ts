import { derived } from '../rules'
import { G, useGame } from '../store'
import { type Eff } from '../story'
import { bus } from './bus'
import { setFlag } from './flags'
import { addItem, removeItem } from './inventory'
import { unlockLore } from './lore'
import { gainXp, hasPerk } from './progression'
import { advanceQuest, completeQuest } from './quests'
import { adjustApproval, adjustRep } from './reputation'

export function applyEffects(effs?: Eff[]) {
  if (!effs) return
  for (const e of effs) applyEffect(e)
}

export function applyEffect(e: Eff) {
  const s = G()
  switch (e.t) {
    case 'flag':
      setFlag(e.k, e.v === undefined ? true : e.v)
      break
    case 'give':
      addItem(e.id, e.n ?? 1)
      break
    case 'take':
      removeItem(e.id, e.n ?? 1)
      break
    case 'money':
      useGame.setState({ money: Math.max(0, s.money + e.n) })
      if (e.n > 0) s.note(`+${e.n} кр.`, 'good')
      break
    case 'xp':
      gainXp(hasPerk('analyst') && e.n >= 100 ? Math.round(e.n * 1.1) : e.n)
      break
    case 'rep':
      adjustRep(e.f, e.n)
      break
    case 'quest':
      advanceQuest(e.id, e.stage)
      break
    case 'done':
      completeQuest(e.id, e.outcome)
      break
    case 'approval':
      adjustApproval(e.n)
      break
    case 'recruit':
      if (s.flags.kira_home) setFlag('kira_home', false)
      useGame.setState({ companion: { ...s.companion, active: true, present: true, waiting: false } })
      s.note('Кира присоединилась к вам', 'good')
      bus.emit('recruit')
      break
    case 'dismiss':
      if (s.flags.kira_home) setFlag('kira_home', false)
      useGame.setState({ companion: { ...s.companion, active: false, present: false } })
      bus.emit('companion_leave')
      break
    case 'shop':
      bus.emit('openShop', e.id)
      break
    case 'msg':
      s.note(e.text)
      break
    case 'lore':
      unlockLore(e.id)
      break
    case 'hostile':
      bus.emit('hostile', e.npc)
      break
    case 'power':
      setFlag('power', e.v)
      s.note('Освещение «Приёмной-9» изменилось', 'info')
      break
    case 'econ':
      useGame.setState({ economy: { ...s.economy, [e.res]: Math.max(-0.4, (s.economy[e.res] ?? 0) + e.n) } })
      break
    case 'heal':
      useGame.setState({ hp: derived(s.character).hpMax, bleeding: false, infection: false })
      s.note('Вы полностью исцелены', 'good')
      break
    case 'terminal':
      if (e.id === '__gk_core') bus.emit('dialogue', 'gatekeeper', 'core')
      else useGame.setState({ terminal: { id: e.id } })
      break
    case 'secret':
      useGame.setState({ stats: { ...s.stats, secrets: s.stats.secrets + 1 } })
      gainXp(100)
      break
    case 'peace':
      setFlag('machines_peace', true)
      bus.emit('peace')
      break
  }
}
