import { openDialogue } from '../../../game/logic'
import { G } from '../../../game/store'
import { NPCS } from '../../../game/story'
import { X } from '../../ctx'
import { humanoid } from '../../models'
import { Actor } from '../actor'

import { makeActor } from './factory'
import { _tp } from './resources'

export function spawnCompanion(): Actor | null {
  if (X.actors.some((a) => a.kind === 'companion')) return null
  const def = NPCS.kira
  const P = X.player
  const model = humanoid({ color: def.color, accent: '#b090d0', skin: def.skin })
  const a = makeActor('companion', 'kira', def.name, model, 1, P.pos.x + 2, P.pos.y, P.pos.z + 2, 120)
  a.npc = def
  a.npcId = 'kira'
  X.interactables.push({
    id: 'talk:kira_c',
    kind: 'npc',
    radius: 0.9,
    pos: () => _tp.set(a.pos.x, a.pos.y + 1.4, a.pos.z),
    prompt: () => (G().companion.active ? 'Говорить: Кира' : null),
    act: () => {
      a.talking = true
      openDialogue('kira')
    },
  })
  return a
}

export function removeCompanion() {
  for (const a of [...X.actors])
    if (a.kind === 'companion') {
      a.dispose()
      X.actors.splice(X.actors.indexOf(a), 1)
    }
  X.interactables = X.interactables.filter((i) => i.id !== 'talk:kira_c')
}
