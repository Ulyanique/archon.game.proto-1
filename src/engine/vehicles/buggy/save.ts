import { validVehiclePose, validVehicleMotion, type VehiclePoseSave, type VehicleMotionSave } from '../motion'
import type { VehicleCameraMode } from '../camera'
import { BUGGY } from './config'
import type { BuggyDriveSave } from './physics'
export interface BuggySave extends VehiclePoseSave, VehicleMotionSave, BuggyDriveSave {
  occupied: boolean
  headlights?: boolean
  cameraMode?: VehicleCameraMode
}
export function validBuggySave(value: unknown): value is BuggySave {
  const s = value as BuggySave
  return (
    validVehiclePose(s) &&
    validVehicleMotion(s) &&
    typeof s.occupied === 'boolean' &&
    (s.headlights === undefined || typeof s.headlights === 'boolean') &&
    (s.cameraMode === undefined || s.cameraMode === 'cockpit' || s.cameraMode === 'chase') &&
    (s.steering === undefined || (Number.isFinite(s.steering) && Math.abs(s.steering) <= BUGGY.maxSteer + 0.00001)) &&
    (s.wheels === undefined ||
      (Array.isArray(s.wheels) &&
        s.wheels.length === 4 &&
        Array.from(s.wheels).every(
          (w) =>
            !!w &&
            Number.isFinite(w.length) &&
            w.length >= 0 &&
            w.length <= BUGGY.restLength + BUGGY.travel + 0.001 &&
            (w.angularVelocity === undefined || (Number.isFinite(w.angularVelocity) && Math.abs(w.angularVelocity) < 2000)) &&
            Number.isFinite(w.rotation) &&
            Math.abs(w.rotation) <= Math.PI + 0.00001,
        )))
  )
}
