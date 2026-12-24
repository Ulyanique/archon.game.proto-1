import { HOME_COMPANION_SPOT, isPlayerInHome } from '../../../game/home'
import { openDialogue } from '../../../game/logic'
import { G } from '../../../game/store'
import { NPCS } from '../../../game/story'
import { X } from '../../ctx'
import { invalidateActorSpatialIndex } from '../spatial-index'
import { humanoid } from '../../models'
import { NPC_LOOKS } from '../../models/actors/looks'
import { Actor } from '../actor'

import { makeActor } from './factory'
import { _tp } from './resources'

export function spawnCompanion(): Actor | null {
  if (X.actors.some((a) => a.kind === 'companion')) return null
  const def = NPCS.kira
  const P = X.player
  const s = G()
  const atHome = !!s.flags.kira_home || isPlayerInHome(P.pos.x, P.pos.y - 0.9, P.pos.z)
  const sx = atHome ? HOME_COMPANION_SPOT.x : P.pos.x + 2
  const sy = atHome ? HOME_COMPANION_SPOT.y : P.pos.y
  const sz = atHome ? HOME_COMPANION_SPOT.z : P.pos.z + 2
  const model = humanoid({ color: def.color, accent: '#b090d0', skin: def.skin, who: 'kira', look: NPC_LOOKS.kira })
  const a = makeActor('companion', 'kira', def.name, model, 1, sx, sy, sz, 120)
  if (atHome) a.yaw = HOME_COMPANION_SPOT.yaw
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
      invalidateActorSpatialIndex()
    }
  X.interactables = X.interactables.filter((i) => i.id !== 'talk:kira_c')
}
