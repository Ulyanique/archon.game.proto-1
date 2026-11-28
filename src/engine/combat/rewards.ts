import { addItem, adjustApproval, adjustRep, gainXp, setFlag } from '../../game/logic'
import { G, useGame } from '../../game/store'
import type { Actor } from '../actors'

export function onKill(a: Actor, by: string) {
  const s = G()
  if (a.id) setFlag('dead:' + a.id, true)
  if (by === 'explosion' || by === 'player' || by === 'companion') {
    useGame.setState({ stats: { ...s.stats, kills: s.stats.kills + 1 } })
  }
  if (by !== 'player' && by !== 'explosion') return
  if (a.def) {
    gainXp(a.def.xp, true)
    s.note(`Уничтожен: ${a.name} (+${a.def.xp} XP)`, 'xp')
    if (a.def.faction === 'raiders') adjustRep('raiders', -4)
    if (a.def.faction === 'machines') {
      adjustRep('machines', -3)
    }
  } else if (a.npc) {
    adjustRep(a.npc.faction === 'cult' ? 'cult' : 'settlers', -25)
    gainXp(0)
    s.note(`${a.name} убит. Мир запомнит это.`, 'bad')
    if (s.companion.active && a.npc.faction !== 'raiders') adjustApproval(-15)
    if (a.npcId === 'nails') {
      setFlag('nails_dead', true)
    }
  }
  if (a.npcId === 'kira') {
    useGame.setState({ companion: { ...G().companion, active: false, present: false } })
  }
  if (a.npcId) setFlag('dead:' + a.npcId, true)
}

export function dropLoot(items: [string, number][]) {
  for (const [i, n] of items) addItem(i, n)
}
