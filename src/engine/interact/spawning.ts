import { ITEMS } from '../../game/data'
import { flag } from '../../game/logic'
import { G } from '../../game/store'
import { spawnEnemy, spawnNpc } from '../actors'
import type { Spec } from '../sites'
import { spawnContainer } from './containers'
import { spawnDevice } from './devices'
import { spawnDoor } from './doors'
import { spawnLift } from './lifts'
import { registerPickup, spawnProp } from './props'
import { objs } from './registry'
import { spawnSecret } from './secrets'

import { spawnTerminal } from './spawn-terminal'
export { despawnChunk } from './despawning'

// ───────────── спавн по спецификации ─────────────
export function spawnSpec(s: Spec, key: string) {
  const O = objs(key)
  switch (s.k) {
    case 'prop': {
      spawnProp(s.id, s.type, s.kind ?? 'rust', s.x, s.y, s.z, s.size ?? 1, key)
      break
    }
    case 'pickup': {
      if (flag('picked:' + s.id)) break
      if (s.questItem && G().quests[s.questItem]?.status === 'done') break
      const p = spawnProp(s.id, 'item', 'item', s.x, s.y, s.z, 1, key, { cat: ITEMS[s.item].cat })
      if (!p) break
      p.pickup = { item: s.item, n: s.n, quest: s.questItem }
      registerPickup(p, key)
      break
    }
    case 'container':
      spawnContainer(s, key, O)
      break
    case 'terminal':
      spawnTerminal(s, key, O)
      break
    case 'door':
      spawnDoor(s, key)
      break
    case 'device':
      spawnDevice(s, key, O)
      break
    case 'secret':
      spawnSecret(s, key)
      break
    case 'lift':
      spawnLift(s, key)
      break
    case 'enemy':
      spawnEnemy(s, key)
      break
    case 'npc':
      spawnNpc(s, key)
      break
  }
}
