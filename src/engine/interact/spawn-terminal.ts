import { useGame } from '../../game/store'
import { audio } from '../audio'
import { X } from '../ctx'
import { terminalMesh } from '../models'
import type { Spec } from '../sites'
import { _p, addInteract, objs, terminals } from './registry'

export function spawnTerminal(s: Spec, key: string, O: ReturnType<typeof objs>) {
  const { g, screen, light } = terminalMesh()
  const scale = s.scale ?? 1
  g.scale.setScalar(scale)
  g.position.set(s.x, s.y, s.z)
  g.rotation.y = s.ry
  X.scene.add(g)
  O.meshes.push(g)
  X.lightBudget?.adopt(g)
  // Корпус и CRT совпадают с реальной сборкой; лучи не проходят сквозь экран.
  for (const [y, z, hx, hy, hz] of [
    [0.48, -0.05, 0.3, 0.48, 0.24],
    [1.18, -0.04, 0.4, 0.3, 0.3],
    [0.92, 0.29, 0.4, 0.04, 0.2],
  ]) {
    O.cols.push(
      X.phys.staticBox(s.x + Math.sin(s.ry) * z * scale, s.y + y * scale, s.z + Math.cos(s.ry) * z * scale, hx * scale, hy * scale, hz * scale, s.ry, {
        kind: 'static',
        surface: 'metal',
      }),
    )
  }
  terminals.push({ screen, light, key })
  addInteract(key, {
    id: s.id,
    kind: 'terminal',
    radius: 0.8 * scale,
    pos: () => _p.set(s.x, s.y + 0.9 * scale, s.z),
    prompt: () => 'Использовать терминал',
    act: () => {
      audio.sfx('term')
      useGame.setState({ terminal: { id: s.term, ...(s.termDef ? { custom: s.termDef } : {}) } })
    },
  })
}
