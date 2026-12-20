// Авторская логика участка использует те же сборки, что могут использовать proc-сайты.
// Новые ID имеют свой namespace; старые динамические объекты не перенумеровываются.
import { HUB_BUILDINGS, rotateXZ } from '../hub-layout'
import type { KitKind } from '../kit-contract'
import { kitColliders } from '../kit-contract'

import type { HubContext } from './context'
export function upgradeInteriors(ctx: HubContext) {
  const { out, r, box, kit } = ctx
  // Обжитые помещения: оборудование вдоль стен, центральные проходы свободны.
  for (const s of out)
    if (s.k === 'furn' && s.kind === 'bed' && s.x > 13 && s.x < 23 && s.z > 13 && s.z < 23) {
      s.k = 'kit'
      s.kind = 'medicalBed'
    }
  for (const s of out.filter(
    (s) => s.k === 'kit' && (s.kind === 'medicalBed' || ['medicalCabinet', 'workbench', 'partsBin'].includes(s.kind)),
  )) {
    const colliders = kitColliders(s.kind)
    for (const [i, c] of colliders.entries()) {
      const [x, z] = rotateXZ(s.x + c.x, s.z + c.z, s.x, s.z, s.ry ?? 0)
      box(x, s.y + c.y, z, c.sx, c.sy, c.sz, c.material, {
        ry: s.ry,
        hidden: true,
        id: s.id + ':collision' + (colliders.length > 1 ? ':' + i : ''),
      })
    }
  }
  for (const s of out) {
    if (s.k === 'furn' && s.kind === 'barrelfire' && s.x === -17.5) {
      s.x = -26
      s.z = -9
    }
    if (s.k === 'box' && s.x === -14 && s.z === 16 && s.sy === 0.2) s.hidden = true
    if (s.k === 'box' && s.x === -14 && s.z === 17.3 && s.sy === 1.2) s.hidden = true
  }
  // Небольшой медицинский двор: крытое ожидание отдельно от дверного створа.
  const clinic = HUB_BUILDINGS.find((b) => b.name === 'clinic')!
  const clinicPoint = (x: number, z: number) => rotateXZ(x, z, clinic.x, clinic.z, clinic.angle)
  const clinicKit = (kind: KitKind, x: number, z: number, yaw = Math.PI) => {
    const [px, pz] = clinicPoint(x, z)
    return kit(kind, px, 0, pz, yaw + clinic.angle)
  }
  const [padX, padZ] = clinicPoint(14.2, 11.5)
  box(padX, 0.025, padZ, 4.8, 0.05, 2.5, 'castConcrete', { ry: clinic.angle, tile: 1.5 })
  clinicKit('waitingCanopy', 14.2, 11.5)
  clinicKit('bench', 13.5, 11.8)
  clinicKit('planter', 10.8, 11.5, 0)
  clinicKit('bin', 16.1, 9.8)
  // Над оборудованием, не поперёк северного технологического прохода.
  kit('cableTray', 21, 3.12, -17.3)
  kit('cableTray', 24, 3.12, -17.3)
  kit('utilityBox', 25.8, 2.55, -17.75)
  kit('flue', 23.9, 2.21, -16.82)
  kit('supplyStack', -8.2, 0, 24.1)
  kit('marketStall', -14, 0, 16)
  kit('sign-market', -14, 2.65, 17.8)
  kit('sink', 21.7, 0, 20.2, -Math.PI / 2)
  kit('bench', -21, 0, -8, 0.04)
  kit('bench', 9, 0, 25, -0.28)
  kit('bench', -15.5, 0, 27, -0.6)
  kit('bin', -16.3, 0, -8.3)
  kit('bin', -9.6, 0, 20.2)
  for (const [x, z] of [
    [-16, 34],
    [-13, 32],
    [12, 25],
    [25, -8],
  ])
    kit('planter', x, 0, z, r() * 0.4)
}
