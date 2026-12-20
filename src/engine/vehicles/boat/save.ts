import { type VehicleMotionSave, type VehiclePoseSave, validVehicleMotion, validVehiclePose } from '../motion'
import { HARBORS } from '../../harbor/layout'
export interface BoatSave extends VehicleMotionSave, VehiclePoseSave {
  occupied: boolean
  moored: boolean
  port: number
  cameraMode: 'cockpit' | 'chase'
}
export function validBoatSave(s: unknown): s is BoatSave {
  const b = s as BoatSave
  return (
    validVehiclePose(b) &&
    typeof b.occupied === 'boolean' &&
    typeof b.moored === 'boolean' &&
    Number.isInteger(b.port) &&
    b.port >= 0 &&
    b.port < HARBORS.length &&
    (b.cameraMode === 'cockpit' || b.cameraMode === 'chase') &&
    validVehicleMotion(b)
  )
}
