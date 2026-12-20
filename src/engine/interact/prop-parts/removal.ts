import { disposeAssembly } from '../../assemblies'
import type { Prop } from '../../ctx'
import { X } from '../../ctx'

export function removeProp(p: Prop) {
  if (p.dead) return
  p.dead = true
  if (X.player && X.player.held === p) X.player.held = null
  X.scene.remove(p.mesh)
  disposeAssembly(p.mesh)
  X.phys.removeBody(p.body)
  const i = X.props.indexOf(p)
  if (i >= 0) X.props.splice(i, 1)
  X.interactables = X.interactables.filter((q) => q.id !== 'pk:' + p.id && q.id !== 'loot:' + p.id)
}
