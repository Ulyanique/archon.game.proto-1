// Материал контакта берём из физики, а не из зоны: металлический настил
// внутри бетонного здания должен звучать как металл.
import * as THREE from 'three'
import type { Physics, Owner, RAPIER } from './physics'

export type FootstepSurface = 'dust' | 'concrete' | 'metal' | 'wood'
export type FootstepGait = 'walk' | 'crouch' | 'sprint'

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

const down = new THREE.Vector3(0, -1, 0)
/** Короткий луч до подошвы; акторы не могут подменять покрытие пола. */
export function footstepSurface(phys: Physics, pos: THREE.Vector3, body: RAPIER.RigidBody, halfHeight: number): FootstepSurface {
  const hit = phys.raycast(pos, down, halfHeight + 0.35 + 0.2, body, (c) => {
    const kind = phys.owners.get(c.handle)?.kind
    return kind !== 'actor' && kind !== 'player'
  })
  return surfaceForOwner(hit?.owner)
}

export interface FootstepLayer {
  kind: 'noise' | 'tone'; duration: number; frequency: number; end?: number; q?: number; gain: number; delay?: number
}
const profiles: Record<FootstepSurface, readonly FootstepLayer[]> = {
  dust: [
    { kind: 'noise', duration: 0.14, frequency: 950, q: 0.65, gain: 0.13 },
    { kind: 'tone', duration: 0.07, frequency: 85, end: 42, gain: 0.045 },
  ],
  concrete: [
    { kind: 'noise', duration: 0.055, frequency: 1600, q: 0.9, gain: 0.12 },
    { kind: 'tone', duration: 0.09, frequency: 155, end: 55, gain: 0.09 },
  ],
  metal: [
    { kind: 'noise', duration: 0.045, frequency: 2800, q: 1.8, gain: 0.1 },
    { kind: 'tone', duration: 0.2, frequency: 720, end: 470, gain: 0.055 },
    { kind: 'tone', duration: 0.12, frequency: 1190, end: 850, gain: 0.025, delay: 0.012 },
  ],
  wood: [
    { kind: 'noise', duration: 0.065, frequency: 650, q: 1.4, gain: 0.1 },
    { kind: 'tone', duration: 0.14, frequency: 230, end: 105, gain: 0.085 },
  ],
}

/** Небольшая вариативность без смены характера покрытия; чистая функция для тестов. */
export function footstepLayers(surface: FootstepSurface, gait: FootstepGait = 'walk', variation = Math.random()): FootstepLayer[] {
  const v = Number.isFinite(variation) ? Math.max(0, Math.min(1, variation)) : 0.5
  const pitch = 0.94 + v * 0.12
  const volume = (gait === 'crouch' ? 0.38 : gait === 'sprint' ? 1.35 : 1) * (0.94 + v * 0.12)
  return profiles[surface].map((p) => ({ ...p, frequency: p.frequency * pitch, end: p.end ? p.end * pitch : undefined, gain: p.gain * volume }))
}
