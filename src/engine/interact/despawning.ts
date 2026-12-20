import { removeActorsOfChunk } from '../actors'
import { disposeAssembly } from '../assemblies'
import { X } from '../ctx'
import { removeProp } from './props'
import { chunkObjs, terminals } from './registry'
import { secrets } from './secrets'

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
      disposeAssembly(d.mesh)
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
        disposeAssembly(d.mesh)
        for (const material of Array.isArray(d.mesh.material) ? d.mesh.material : [d.mesh.material]) material.dispose()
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
