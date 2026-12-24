import type * as THREE from 'three'
import type { WeaponDef } from '../../../game/data'
import { bx } from '../primitives'

export type WeaponMeshAdder = (mesh: THREE.Mesh) => THREE.Mesh

type WearProfile = { halfWidth: number; top: number; centerZ: number }
const profiles: Partial<Record<WeaponDef['type'], WearProfile>> = {
  pistol: { halfWidth: 0.0135, top: 0.0496, centerZ: -0.045 },
  auto: { halfWidth: 0.0135, top: 0.0355, centerZ: -0.27 },
  rifle: { halfWidth: 0.0105, top: 0.0496, centerZ: -0.1 },
  shotgun: { halfWidth: 0.0165, top: 0.0462, centerZ: -0.1 },
  sniper: { halfWidth: 0.017, top: 0.0045, centerZ: -0.33 },
}

/** Small exposed-metal scuffs on painted receiver tops; merged into the steel batch. */
export function addWeaponWear(w: WeaponDef, steel: THREE.Material, add: WeaponMeshAdder): void {
  const profile = profiles[w.type]
  if (!profile) return

  for (const side of [-1, 1]) {
    for (const [i, offset] of [-0.018, 0.026].entries()) {
      const mark = add(
        bx(
          steel,
          0.0032 + i * 0.0008,
          0.0014,
          i === 0 ? 0.041 : 0.026,
          side * profile.halfWidth,
          profile.top + 0.0008,
          profile.centerZ + offset,
        ),
      )
      mark.rotation.y = side * (0.08 + i * 0.045)
      mark.userData.weaponWear = true
    }
  }
}
