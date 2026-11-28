import { openDialogue } from '../../../game/logic'
import { G } from '../../../game/store'
import { NPCS } from '../../../game/story'
import { X } from '../../ctx'
import { humanoid } from '../../models'
import type { Spec } from '../../sites'
import { Actor } from '../actor'

import { makeActor } from './factory'
import { _tp, shade } from './resources'

export function spawnNpc(spec: Spec, chunk: string): Actor | null {
  const f = G().flags
  const npcId = spec.npc as string
  if (f['dead:' + npcId] && !spec.generic) return null
  if (f['dead:' + spec.id]) return null
  const def = NPCS[npcId]
  if (!def) return null
  if (npcId === 'kira' && G().companion.active) return null
  const model = humanoid({ color: def.color, accent: shade(def.color), skin: def.skin, scale: def.scale ?? 1, robot: def.robot })
  const a = makeActor('npc', spec.id, spec.name ?? def.name, model, def.scale ?? 1, spec.x, spec.y + 0.15, spec.z, def.hp)
  a.npc = def
  a.npcId = npcId
  a.chunk = chunk
  if (spec.generic) {
    a.npc = { ...def, post: [spec.x, spec.z], home: [spec.x, spec.z], social: undefined }
    a.name = spec.name
  }
  if (f['hostile:' + npcId]) a.hostile = true
  X.interactables.push({
    id: 'talk:' + spec.id,
    kind: 'npc',
    chunk,
    radius: 0.9,
    pos: () => _tp.set(a.pos.x, a.pos.y + 1.4, a.pos.z),
    prompt: () => (a.dead || a.hostile ? null : `Говорить: ${a.name}`),
    act: () => {
      if (a.hostile) return
      a.talking = true
      openDialogue(spec.generic ? npcId : npcId)
    },
  })
  return a
}
