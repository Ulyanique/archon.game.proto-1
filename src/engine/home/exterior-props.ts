import { X } from '../ctx'
import { objs } from '../interact/registry'
import { buildEntryThreshold, buildHouseNumber, buildSupplyCabinet, buildUrn, buildYardBench } from './exterior'

/** Outdoor details for the southern entrance of residential building 2. */
export function spawnResidentialExterior(cx: number, cz: number, key: string) {
  if (cx !== Math.floor(-24 / 64) || cz !== Math.floor(26 / 64)) return
  const O = objs(key)
  if (X.scene.getObjectByName('res:exterior:porch')) return
  for (const mesh of [buildEntryThreshold(), buildHouseNumber(), buildSupplyCabinet(), buildYardBench(), buildUrn()]) {
    X.scene.add(mesh)
    O.meshes.push(mesh)
  }
  O.cols.push(X.phys.staticBox(-24, 0.12, 31.55, 1.6, 0.12, 0.74, 0, { kind: 'static', surface: 'concrete' }))
  O.cols.push(X.phys.staticBox(-19.55, 0.24, 31.65, 0.68, 0.24, 0.2, Math.PI, { kind: 'static', surface: 'wood' }))
}
