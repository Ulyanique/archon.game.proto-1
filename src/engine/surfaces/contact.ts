import type { ImpactKind, StepGround } from '../audio/synth/contact'
import type { Land } from '../lands'
import type { Owner } from '../physics'
import type { FootstepSurface } from './types'

const GROUND: Record<Land, StepGround> = { steppe: 'dust', mesa: 'dust', dunes: 'sand', craters: 'ash', salt: 'salt', deadwood: 'litter' }
/** Голая земля звучит своей породой, пол построек — собой. */
export function stepGround(surface: FootstepSurface, land: Land, onTerrain: boolean): StepGround {
  return surface === 'dust' && onTerrain ? GROUND[land] : surface
}

/** Во что попали: по этому выбирается звук удара. */
export function impactKind(owner: Owner | undefined): ImpactKind {
  if (!owner) return 'stone'
  if (owner.kind === 'actor') return owner.ref?.def?.machine || owner.ref?.npc?.robot ? 'metal' : 'flesh'
  if (owner.kind === 'player') return 'flesh'
  if (owner.kind === 'terrain') return 'dust'
  if (owner.kind === 'vehicle' || owner.kind === 'door' || owner.kind === 'lift') return 'metal'
  if (owner.kind === 'prop') {
    // Металлический ящик неразрушаем, деревянный ломается; тело мягкое при любом виде.
    const prop = owner.ref
    if (prop?.corpse) return 'flesh'
    if (owner.surface) return owner.surface === 'wood' ? 'wood' : owner.surface === 'metal' ? 'metal' : 'stone'
    return prop?.kind === 'crate' && prop.destructible !== false ? 'wood' : 'metal'
  }
  if (owner.surface === 'metal' || owner.surface === 'wood') return owner.surface
  return owner.surface === 'dust' ? 'dust' : 'stone'
}
