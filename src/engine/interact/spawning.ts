import { ITEMS } from '../../game/data'
import { flag } from '../../game/logic'
import { G, useGame } from '../../game/store'
import { removeActorsOfChunk, spawnEnemy, spawnNpc } from '../actors'
import { disposeAssembly } from '../assemblies'
import { audio } from '../audio'
import { X } from '../ctx'
import { terminalMesh } from '../models'
import type { Spec } from '../sites'
import { spawnContainer } from './containers'
import { spawnDevice } from './devices'
import { spawnDoor } from './doors'
import { spawnLift } from './lifts'
import { registerPickup, removeProp, spawnProp } from './props'
import { _p, addInteract, chunkObjs, objs, terminals } from './registry'
import { secrets, spawnSecret } from './secrets'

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
    case 'terminal': {
      const { g, screen, light } = terminalMesh()
      g.position.set(s.x, s.y, s.z)
      g.rotation.y = s.ry
      X.scene.add(g)
      O.meshes.push(g)
      // Корпус и CRT совпадают с реальной сборкой; лучи не проходят сквозь экран.
      for (const [y, z, hx, hy, hz] of [
        [0.48, -0.05, 0.3, 0.48, 0.24],
        [1.18, -0.04, 0.4, 0.3, 0.3],
        [0.92, 0.29, 0.4, 0.04, 0.2],
      ]) {
        O.cols.push(
          X.phys.staticBox(s.x + Math.sin(s.ry) * z, s.y + y, s.z + Math.cos(s.ry) * z, hx, hy, hz, s.ry, {
            kind: 'static',
            surface: 'metal',
          }),
        )
      }
      terminals.push({ screen, light, key })
      addInteract(key, {
        id: s.id,
        kind: 'terminal',
        radius: 0.8,
        pos: () => _p.set(s.x, s.y + 0.9, s.z),
        prompt: () => 'Использовать терминал',
        act: () => {
          audio.sfx('term')
          useGame.setState({ terminal: { id: s.term } })
        },
      })
      break
    }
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

export function despawnChunk(key: string) {
  const O = chunkObjs.get(key)
  for (const p of [...X.props]) {
    if (p.chunk !== key) continue
    const t = p.body.translation()
    if (p.kind !== 'corpse' && p.kind !== 'item') {
      const moved = Math.hypot(t.x - p.home[0], t.y - p.home[1], t.z - p.home[2]) > 0.4
      if (moved && p.id.length > 0) X.propMods[p.id] = [t.x, t.y, t.z]
    }
    removeProp(p)
  }
  X.interactables = X.interactables.filter((i) => i.chunk !== key)
  X.doors = X.doors.filter((d) => {
    if (d.key === key) {
      X.scene.remove(d.mesh)
      disposeAssembly(d.mesh)
      X.phys.removeBody(d.body)
      return false
    }
    return true
  })
  X.lifts = X.lifts.filter((d) => {
    if (d.key === key) {
      X.scene.remove(d.mesh)
      X.phys.removeBody(d.body)
      return false
    }
    return true
  })
  for (let i = terminals.length - 1; i >= 0; i--) if (terminals[i].key === key) terminals.splice(i, 1)
  secrets.splice(
    0,
    secrets.length,
    ...secrets.filter((d) => {
      if (d.key === key) {
        X.scene.remove(d.mesh)
        X.phys.removeBody(d.body)
        return false
      }
      return true
    }),
  )
  if (O) {
    O.meshes.forEach((m) => {
      X.scene.remove(m)
      disposeAssembly(m)
    })
    O.cols.forEach((c) => {
      try {
        X.phys.removeCollider(c)
      } catch {
        /* уже удалён */
      }
    })
    chunkObjs.delete(key)
  }
  removeActorsOfChunk(key)
}
