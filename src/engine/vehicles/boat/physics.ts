import * as THREE from 'three'
import { Physics, RAPIER } from '../../physics'
import { waterAt } from '../../water/column'
import { BOAT, FLOATS } from './config'
type WaterQuery = (x: number, z: number) => { level: number; depth: number; flowX: number; flowZ: number } | null
export function boatPhysics(phys: Physics, x: number, y: number, z: number, yaw = 0, query: WaterQuery = waterAt) {
  const body = phys.world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(x, y, z)
      .setRotation(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw))
      .setCcdEnabled(true)
      .setLinearDamping(0.05)
      .setAngularDamping(0.25),
  )
  const own = (desc: RAPIER.ColliderDesc) => phys.own(phys.world.createCollider(desc, body), { kind: 'vehicle', part: 'boat' })
  own(RAPIER.ColliderDesc.cuboid(0.54, 0.1, 1.88).setTranslation(0, -0.24, -0.18).setMass(BOAT.mass))
  for (const side of [-1, 1])
    own(
      RAPIER.ColliderDesc.cuboid(0.08, 0.3, 1.92)
        .setTranslation(side * 0.81, 0.07, -0.3)
        .setMass(0),
    )
  own(RAPIER.ColliderDesc.cuboid(0.78, 0.24, 0.08).setTranslation(0, 0.08, -2.26).setMass(0))
  // Tapered bow contact follows the actual hull instead of an invisible full-width box.
  const bow = new Float32Array([-0.83, -0.3, 1.55, 0.83, -0.3, 1.55, 0, -0.22, 2.4, -0.88, 0.5, 1.55, 0.88, 0.5, 1.55, 0, 0.58, 2.4])
  own(RAPIER.ColliderDesc.convexHull(bow)!.setMass(0))
  const q = new THREE.Quaternion(),
    p = new THREE.Vector3(),
    r = new THREE.Vector3(),
    v = new THREE.Vector3(),
    local = new THREE.Vector3(),
    force = new THREE.Vector3()
  const signals = { throttle: 0, thrust: 0, propellerWet: false }
  let steering = 0
  let wet = 0,
    shallow = false
  function step(dt: number, input: { throttle: number; steer: number }) {
    signals.throttle = input.throttle
    signals.thrust = 0
    signals.propellerWet = false
    steering += (input.steer * 0.55 - steering) * Math.min(1, dt * 6)
    body.resetForces(false)
    body.resetTorques(false)
    q.copy(body.rotation())
    p.copy(body.translation())
    wet = 0
    shallow = false
    const angular = body.angvel(),
      velocity = body.linvel()
    for (const sample of FLOATS) {
      r.set(sample.x, sample.y, sample.z).applyQuaternion(q)
      const at = p.clone().add(r),
        water = query(at.x, at.z)
      if (!water) continue
      const depth = Math.max(0, Math.min(0.65, water.level - at.y))
      if (depth <= 0) continue
      wet++
      if (water.depth < 0.6) shallow = true
      v.set(
        velocity.x + angular.y * r.z - angular.z * r.y - water.flowX,
        velocity.y + angular.z * r.x - angular.x * r.z,
        velocity.z + angular.x * r.y - angular.y * r.x - water.flowZ,
      )
      // Archimedes rho*g*submerged volume, distributed at hull points; no height clamp.
      const lift = Math.max(0, 1000 * 9.81 * sample.area * depth - v.y * 650)
      body.addForceAtPoint({ x: 0, y: lift, z: 0 }, at, true)
      local.copy(v).applyQuaternion(q.clone().invert())
      force
        .set(-local.x * (160 + 25 * Math.abs(local.x)), 0, -local.z * (7 + 8 * Math.abs(local.z)))
        .multiplyScalar(Math.min(1, depth / 0.12))
        .applyQuaternion(q)
      body.addForceAtPoint(force, at, true)
    }
    if (wet) {
      const stern = p.clone().add(r.set(0, -0.25, -2.05).applyQuaternion(q)),
        water = query(stern.x, stern.z)
      if (water && water.level > stern.y && water.depth > 0.35) {
        signals.propellerWet = true
        const speed = new THREE.Vector3(0, 0, 1).applyQuaternion(q).dot(new THREE.Vector3().copy(velocity))
        const thrust = input.throttle * Math.min(BOAT.thrust, BOAT.power / Math.max(2, Math.abs(speed))) * (input.throttle < 0 ? 0.45 : 1)
        signals.thrust = thrust
        force.set(Math.sin(steering) * thrust, 0, Math.cos(steering) * thrust).applyQuaternion(q)
        body.addForceAtPoint(force, stern, true)
      }
      body.addTorque({ x: -angular.x * 100, y: -angular.y * 180, z: -angular.z * 100 }, true)
    }
  }
  return {
    signals,
    body,
    step,
    get steering() {
      return steering
    },
    get wet() {
      return wet
    },
    get shallow() {
      return shallow
    },
    dispose: () => phys.removeBody(body),
  }
}
