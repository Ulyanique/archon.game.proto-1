import type * as THREE from 'three'
import type { WeaponDef } from '../../../game/data'
import { bx } from '../primitives'

export type WeaponMeshAdder = (mesh: THREE.Mesh) => THREE.Mesh

type WearProfile = { halfWidth: number; top: number; centerZ: number }
const profiles: Partial<Record<WeaponDef['type'], WearProfile>> = {
  pistol: { halfWidth: 0.018, top: 0.052, centerZ: -0.12 },
  auto: { halfWidth: 0.019, top: 0.047, centerZ: -0.24 },
  rifle: { halfWidth: 0.019, top: 0.047, centerZ: -0.24 },
  shotgun: { halfWidth: 0.02, top: 0.051, centerZ: -0.08 },
  sniper: { halfWidth: 0.019, top: 0.047, centerZ: -0.3 },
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
