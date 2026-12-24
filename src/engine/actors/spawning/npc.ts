import { openAuthoredDialogue, openCustomDialogue, openDialogue } from '../../../game/logic'
import { G } from '../../../game/store'
import { NPCS } from '../../../game/story'
import { X } from '../../ctx'
import { humanoid } from '../../models'
import { NPC_LOOKS } from '../../models/actors/looks'
import { lookOf } from '../../models/actors/stock'
import type { Spec } from '../../sites'
import { Actor } from '../actor'

import { makeActor } from './factory'
import { _tp, shade } from './resources'

export function spawnNpc(spec: Spec, chunk: string): Actor | null {
  const f = G().flags
  const npcId = spec.npc as string
  if (f['dead:' + npcId] && !spec.generic) return null
  if (f['dead:' + spec.id]) return null
  const base = NPCS[npcId]
  if (!base) return null
  if (npcId === 'kira' && G().companion.active) return null
  const actorScale = spec.scale ?? base.scale ?? 1
  const def = { ...base, ...spec.npcProfile, ...(spec.npcLoot ? { loot: spec.npcLoot } : {}), scale: actorScale, hp: spec.hp ?? base.hp }
  const model = humanoid({ color: def.color, accent: shade(def.color), skin: def.skin, scale: actorScale, robot: def.robot, ...(spec.generic ? { who: `${npcId}:${lookOf(spec.id, 6)}`, look: { woman: NPC_LOOKS[npcId]?.woman } } : { who: npcId, look: NPC_LOOKS[npcId] }) })
  const a = makeActor('npc', spec.id, spec.name || def.name, model, actorScale, spec.x, spec.y + 0.15, spec.z, def.hp)
  a.npc = def
  a.npcId = npcId
  a.chunk = chunk
  if (spec.generic) {
    a.npc = { ...def, post: [spec.x, spec.z], home: [spec.x, spec.z], social: undefined }
    a.name = spec.name || def.name
  }
  if (spec.hostile || f['hostile:' + npcId]) a.hostile = true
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
      if (spec.dialogueGraph) openAuthoredDialogue(npcId, spec.dialogueGraph, a.name, def.role)
      else if (spec.dialogueText) openCustomDialogue(npcId, a.name, spec.dialogueText, def.role)
      else openDialogue(npcId, spec.node, { name: a.name, role: def.role })
    },
  })
  return a
}
