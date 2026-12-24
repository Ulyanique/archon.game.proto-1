import * as THREE from 'three'
import { X } from '../ctx'
import { isDriving } from '../vehicles'
import type { Shelter } from './state'

const UP = new THREE.Vector3(0, 1, 0), against = new THREE.Vector3(), chest = new THREE.Vector3()
const solid = (collider: { handle: number }) => X.phys.owners.get(collider.handle)?.kind === 'static'
/** Сколько бури проходит через укрытие. */
export const LEAK: Record<Shelter, number> = { open: 1, lee: 0.38, roof: 0 }

/** Крыша закрывает полностью. Стена, скала или борт машины с наветренной стороны — частично. */
export function findShelter(indoor: boolean, dirX: number, dirZ: number): Shelter {
  if (indoor) return 'roof'
  const P = X.player
  if (X.phys.raycast(P.pos, UP, 7, P.body, solid)) return 'roof'
  if (isDriving()) return 'lee'
  against.set(-dirX, 0, -dirZ)
  chest.copy(P.pos)
  return X.phys.raycast(chest, against, 4.5, P.body, solid) ? 'lee' : 'open'
}
