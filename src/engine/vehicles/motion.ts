import * as THREE from 'three'
import type { RAPIER } from '../physics'
export type VectorSave = [number, number, number]
export interface VehiclePoseSave {
  pos: VectorSave
  rotation: [number, number, number, number]
}
export interface VehicleMotionSave {
  velocity?: VectorSave
  angularVelocity?: VectorSave
}
/** Serialization safety bounds, NOT force/velocity clamps in the simulation. */
const optionalVector = (v: unknown, limit: number) =>
  v === undefined || (Array.isArray(v) && v.length === 3 && v.every(Number.isFinite) && Math.hypot(...v) <= limit)
export function validVehicleMotion(s: VehicleMotionSave) {
  return optionalVector(s.velocity, 80) && optionalVector(s.angularVelocity, 20)
}
export function validVehiclePose(value: unknown): value is VehiclePoseSave {
  const s = value as VehiclePoseSave
  return (
    !!s &&
    Array.isArray(s.pos) &&
    s.pos.length === 3 &&
    Array.from(s.pos).every((n) => Number.isFinite(n) && Math.abs(n) < 1e6) &&
    Array.isArray(s.rotation) &&
    s.rotation.length === 4 &&
    s.rotation.every(Number.isFinite) &&
    Math.abs(Math.hypot(...s.rotation) - 1) < 0.01
  )
}
export function saveVehicleMotion(body: RAPIER.RigidBody): VehicleMotionSave {
  return {
    velocity: new THREE.Vector3().copy(body.linvel()).toArray() as VectorSave,
    angularVelocity: new THREE.Vector3().copy(body.angvel()).toArray() as VectorSave,
  }
}
/** Only for construction/load. Normal movement is exclusively force/contact driven. */
export function restoreVehicleMotion(body: RAPIER.RigidBody, s: VehicleMotionSave) {
  if (s.velocity) body.setLinvel(new THREE.Vector3(...s.velocity), true)
  if (s.angularVelocity) body.setAngvel(new THREE.Vector3(...s.angularVelocity), true)
}
