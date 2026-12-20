import { FISTS, WEAPONS, type WeaponDef } from '../../../game/data'
import { G } from '../../../game/store'

export function currentWeapon(): WeaponDef {
  const id = G().equipped.weapon
  return WEAPONS[id] ?? FISTS
}

export function magOf(id: string): number {
  const s = G()
  return s.mags[id] ?? WEAPONS[id]?.mag ?? 0
}
