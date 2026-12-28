import * as THREE from 'three'
import type { Crumb, Trail } from './trail'

/** Всё, что нужно от машины: багги и катер подходят без переходников. */
export interface RescuableVehicle {
  physics: { body: import('../physics').RAPIER.RigidBody }
  current: THREE.Vector3
  prev: THREE.Vector3
  currentQ: THREE.Quaternion
  prevQ: THREE.Quaternion
  yaw(): number
}
const UP = new THREE.Vector3(0, 1, 0)
/** 1 — стоит ровно, 0 — на боку, −1 — вверх колёсами. */
export const uprightness = (vehicle: RescuableVehicle) => new THREE.Vector3(0, 1, 0).applyQuaternion(vehicle.currentQ).y

export function placeVehicle(vehicle: RescuableVehicle, to: Crumb) {
  const { body } = vehicle.physics
  vehicle.current.set(to.x, to.y, to.z)
  vehicle.currentQ.setFromAxisAngle(UP, to.yaw)
  vehicle.prev.copy(vehicle.current)
  vehicle.prevQ.copy(vehicle.currentQ)
  body.setTranslation(vehicle.current, true)
  body.setRotation(vehicle.currentQ, true)
  body.setLinvel({ x: 0, y: 0, z: 0 }, true)
  body.setAngvel({ x: 0, y: 0, z: 0 }, true)
}

/** Опрокинутую машину ставит на колёса там же, застрявшую возвращает по следу. */
export function rescueVehicle(vehicle: RescuableVehicle, trail: Trail, lift: number): 'righted' | 'back' | null {
  const { x, y, z } = vehicle.current
  if (uprightness(vehicle) < 0.75) {
    placeVehicle(vehicle, { x, y: y + lift, z, yaw: vehicle.yaw() })
    return 'righted'
  }
  const crumb = trail.back(vehicle.current, 6, () => true)
  if (!crumb) return null
  placeVehicle(vehicle, { ...crumb, y: crumb.y + 0.25 })
  return 'back'
}
