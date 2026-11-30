import * as THREE from 'three'
import { X } from '../ctx'
import { RAPIER } from '../physics'

export interface VehicleCameraRig {
  prev: THREE.Vector3
  current: THREE.Vector3
  prevQ: THREE.Quaternion
  currentQ: THREE.Quaternion
  physics: { body: RAPIER.RigidBody }
  cameraMode: VehicleCameraMode
  yaw(): number
}
export type VehicleCameraMode = 'cockpit' | 'chase'
const clearance = new RAPIER.Ball(0.25)
const identity = { x: 0, y: 0, z: 0, w: 1 }
const up = new THREE.Vector3(0, 1, 0)
const rotation = new THREE.Quaternion(),
  origin = new THREE.Vector3(),
  anchor = new THREE.Vector3(),
  desired = new THREE.Vector3()
const direction = new THREE.Vector3(),
  look = new THREE.Vector3(),
  offset = new THREE.Vector3()

/** Camera changes never move the vehicle or its seated player collider. */
export function placeVehicleCamera(
  b: VehicleCameraRig,
  cam: THREE.PerspectiveCamera,
  alpha: number,
  layout: { seat: readonly number[]; chase: number; anchor: number } = { seat: [-0.25, 0.72, -0.08], chase: 5.6, anchor: 1.45 },
) {
  rotation.slerpQuaternions(b.prevQ, b.currentQ, alpha)
  origin.lerpVectors(b.prev, b.current, alpha)
  const cockpit = () => {
    cam.position.copy(origin).add(offset.set(layout.seat[0], layout.seat[1], layout.seat[2]).applyQuaternion(rotation))
    cam.quaternion
      .copy(rotation)
      .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(X.player.pitch, X.player.yaw - b.yaw(), 0, 'YXZ')))
  }
  if (b.cameraMode === 'cockpit') {
    cockpit()
    return
  }

  // Upright orbit/chase view; body interpolation follows the same chassis as the model.
  // Mouse/right-stick look remains independent from the steering input.
  const pitch = THREE.MathUtils.clamp(X.player.pitch, -0.75, 0.55),
    yaw = X.player.yaw
  direction.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch))
  anchor.copy(origin).add(offset.set(0, layout.anchor, 0).applyQuaternion(rotation))
  look.copy(origin).add(up).addScaledVector(direction, 0.6)
  desired.copy(anchor).addScaledVector(direction, -layout.chase).addScaledVector(up, 1.2)
  offset.copy(desired).sub(anchor)
  const distance = offset.length()
  offset.divideScalar(distance)
  // Sweep a volume, not just a centre ray: the near plane must not cut through walls/terrain.
  const halfNearHeight = cam.near * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2)
  clearance.radius = Math.max(0.25, Math.hypot(halfNearHeight * cam.aspect, halfNearHeight, cam.near) + 0.02)
  const hit = X.phys.world.castShape(
    anchor,
    identity,
    offset,
    clearance,
    0,
    distance,
    true,
    undefined,
    undefined,
    undefined,
    b.physics.body,
    (c) => X.phys.owners.get(c.handle)?.kind !== 'player',
  )
  const allowed = hit ? Math.max(0, hit.time_of_impact - 0.05) : distance
  // No safe external camera in an extremely tight space; keep the selected mode and
  // fall back to the seat until there is room again (never place it inside a wall).
  if (allowed < 0.7) {
    cockpit()
    return
  }
  cam.position.copy(anchor).addScaledVector(offset, allowed)
  cam.up.copy(up)
  cam.lookAt(look)
}
