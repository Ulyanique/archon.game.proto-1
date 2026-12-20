import * as THREE from 'three'
import { ITEMS } from '../../../game/data'
import { addItem, advanceQuest, setFlag } from '../../../game/logic'
import { audio } from '../../audio'
import type { Prop } from '../../ctx'
import { X } from '../../ctx'
import { _p } from '../registry'

import { spawnProp } from './factory'
import { removeProp } from './removal'

export function spawnDrop(item: string, n: number, pos: THREE.Vector3, vel?: THREE.Vector3) {
  const id = 'drop:' + Math.floor(Math.random() * 1e9)
  const p = spawnProp(id, 'item', 'item', pos.x, pos.y, pos.z, 1, undefined, { cat: ITEMS[item].cat })
  if (!p) return
  p.pickup = { item, n }
  if (vel) p.body.setLinvel({ x: vel.x, y: vel.y, z: vel.z }, true)
  registerPickup(p, undefined)
}

export function registerPickup(p: Prop, key?: string) {
  const it = p.pickup!
  X.interactables.push({
    id: 'pk:' + p.id,
    kind: 'pickup',
    chunk: key,
    radius: 0.6,
    pos: () => {
      const t = p.body.translation()
      return _p.set(t.x, t.y, t.z)
    },
    prompt: () => (p.dead ? null : `Взять: ${ITEMS[it.item].name}${it.n > 1 ? ' ×' + it.n : ''}`),
    act: () => {
      if (p.dead) return
      addItem(it.item, it.n)
      audio.sfx('pickup')
      if (!p.id.startsWith('drop:')) setFlag('picked:' + p.id, true)
      if (it.quest) advanceQuest(it.quest, 'go')
      removeProp(p)
    },
  })
}
