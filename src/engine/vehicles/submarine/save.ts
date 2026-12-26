import { type VehicleMotionSave, type VehiclePoseSave, validVehicleMotion, validVehiclePose } from '../motion'

export interface SubmarineSave extends VehicleMotionSave, VehiclePoseSave {
  /** Балласт 0..1: 0 — пустые цистерны, всплывает; 1 — полные, тонет. */
  ballast: number
  occupied: boolean
}

export function validSubmarineSave(s: unknown): s is SubmarineSave {
  const b = s as SubmarineSave
  return (
    validVehiclePose(b) &&
    typeof b.ballast === 'number' &&
    Number.isFinite(b.ballast) &&
    b.ballast >= 0 &&
    b.ballast <= 1 &&
    typeof b.occupied === 'boolean' &&
    validVehicleMotion(b)
  )
}
