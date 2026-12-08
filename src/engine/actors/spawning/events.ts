import { bus, setFlag } from '../../../game/logic'
import { X } from '../../ctx'

// Подписки загружаются один раз совместимой точкой входа spawning.ts.
bus.on('hostile', (npc: string) => {
  setFlag('hostile:' + npc, true)
  for (const a of X.actors) if (a.npcId === npc) a.provoke()
})

bus.on('dialogueClose', () => {
  for (const a of X.actors) a.talking = false
})
