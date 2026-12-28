import * as THREE from 'three'
import type { Owner, Physics, RAPIER } from '../physics'
import { type FootstepSurface } from './types'

export function surfaceForMaterial(mat?: string): FootstepSurface {
  if (mat === 'wood') return 'wood'
  if (['paintedSteel', 'clinicTrim', 'metal', 'rust', 'dark', 'hazard', 'orange', 'green'].includes(mat ?? '')) return 'metal'
  return 'concrete'
}

export function surfaceForOwner(owner?: Owner): FootstepSurface {
  if (owner?.surface) return owner.surface
  if (!owner || owner.kind === 'terrain') return 'dust'
  if (owner.kind === 'lift' || owner.kind === 'door') return 'metal'
  if (owner.kind === 'prop') return owner.ref?.kind === 'crate' ? 'wood' : 'metal'
  return 'concrete'
}

export const down = new THREE.Vector3(0, -1, 0)

/** Короткий луч до подошвы; акторы не могут подменять покрытие пола. */
export function footstepContact(phys: Physics, pos: THREE.Vector3, body: RAPIER.RigidBody, halfHeight: number): { surface: FootstepSurface; terrain: boolean } {
  const hit = phys.raycast(pos, down, halfHeight + 0.35 + 0.2, body, (c) => {
    const kind = phys.owners.get(c.handle)?.kind
    return kind !== 'actor' && kind !== 'player'
  })
  return { surface: surfaceForOwner(hit?.owner), terrain: hit?.owner?.kind === 'terrain' }
}
export const footstepSurface = (...args: Parameters<typeof footstepContact>): FootstepSurface => footstepContact(...args).surface
