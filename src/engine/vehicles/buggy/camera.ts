import * as THREE from 'three'
import { placeVehicleCamera } from '../camera'
import type { VehicleCameraRig } from '../camera'
import { BUGGY_LAYOUT } from './config'
export type { VehicleCameraMode } from '../camera'
export function placeBuggyCamera(b: VehicleCameraRig, cam: THREE.PerspectiveCamera, alpha: number) {
  placeVehicleCamera(b, cam, alpha, BUGGY_LAYOUT.camera)
}
