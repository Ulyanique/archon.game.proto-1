import * as THREE from 'three'
import { HOME_STAIRWELL_WALL_X } from '../../../game/home'
import { kitMesh } from '../../assemblies'
import { X } from '../../ctx'
import { FLOOR_H } from '../../hub-layout'
import { buildFloorRug } from '../residential-objects'
import { furnitureMesh } from '../../models'
import { buildJanBenchDetails, buildMartaBedDetails } from '../details'
import { buildWindowCurtains } from '../props'
import { buildSecondFloorDetails } from '../stairwell'
import type { ResidentialPlacementContext } from './context'

export function placeSecondFloorContent(context: ResidentialPlacementContext) {
  const { addObj, O } = context
  // 2-й этаж: жилая секция соседей за входной дверью «СЕКЦИЯ 2» + щиток и огнетушитель на площадке
  const f2Floor = FLOOR_H + 0.012
  const bed2 = furnitureMesh('bed')
  if (bed2) addObj(bed2, -19.25, f2Floor, 23.65, -Math.PI / 2, 'res:f2:bed2')
  const lockers2 = furnitureMesh('lockerbank')
  if (lockers2) addObj(lockers2, -23.84, f2Floor, 27.8, Math.PI / 2, 'res:f2:lockers')
  addObj(kitMesh('partsBin', 1), -18.62, f2Floor, 26.75, -Math.PI / 2, 'res:f2:parts')
  addObj(kitMesh('sink', 0), -23.1, f2Floor, 30.35, Math.PI, 'res:f2:sink')
  addObj(buildFloorRug(2.1, 1.4, 'rust'), -21.0, FLOOR_H + 0.015, 24.8, 0, 'res:f2:rug')
  addObj(buildFloorRug(0.68, 0.96, 'dark'), HOME_STAIRWELL_WALL_X - 0.5, FLOOR_H + 0.004, 24.0, 0, 'res:f2:landing-mat')
  addObj(buildSecondFloorDetails(), 0, 0, 0, 0, 'res:f2:details')
  const f2Curtains = new THREE.Group()
  f2Curtains.name = 'res:f2:curtains'
  for (const [wx, wz, ry] of [[-20.88, 21.24, 0], [-21.4, 30.76, Math.PI], [-18.24, 23.4, -Math.PI / 2], [-18.24, 28.6, -Math.PI / 2]] as const) {
    const curtain = buildWindowCurtains(1.4)
    curtain.scale.y = 0.62
    curtain.position.set(wx, f2Floor + 0.84, wz)
    curtain.rotation.y = ry
    f2Curtains.add(curtain)
  }
  X.scene.add(f2Curtains)
  O.meshes.push(f2Curtains)
  addObj(buildJanBenchDetails(), -22.05, f2Floor, 27.4, Math.PI / 2, 'res:f2:jan-workbench')
  addObj(buildMartaBedDetails(), -19.25, f2Floor, 25.45, -Math.PI / 2, 'res:f2:marta-bed-details')
}
