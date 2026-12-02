import * as THREE from 'three'
import { Physics, RAPIER } from '../../physics'
import { BUGGY, BUGGY_LAYOUT, WHEELS } from './config'

export function createBuggyChassis(phys: Physics, x: number, y: number, z: number, yaw: number) {
  const body = phys.world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(x, y, z)
      .setRotation(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw))
      .setCanSleep(true)
      .setCcdEnabled(true)
      .setLinearDamping(0.035)
      .setAngularDamping(0.08),
  )
  // Separate cabin, narrow nose and rear engine: a full-width/full-length box
  // used to occupy the wheel wells and catch the landing before the tyres could.
  phys.own(
    phys.world.createCollider(
      RAPIER.ColliderDesc.cuboid(0.64, 0.19, 0.73)
        .setTranslation(0, 0, -0.12)
        .setMassProperties(
          535,
          { x: 0, y: 0, z: 0.1 },
          { x: (535 * (0.9 ** 2 + 3.12 ** 2)) / 12, y: (535 * (1.53 ** 2 + 3.12 ** 2)) / 12, z: (535 * (1.53 ** 2 + 0.9 ** 2)) / 12 },
          { x: 0, y: 0, z: 0, w: 1 },
        ),
      body,
    ),
    { kind: 'vehicle' },
  )
  for (const [hx, hy, hz, cx, cy, cz, mass] of [
    [0.27, 0.12, 0.48, 0, -0.07, 1.09, 0],
    [0.34, 0.22, 0.36, 0, 0.02, -1.2, 140],
    [0.27, 0.1, 0.45, 0, -0.12, -0.9, 40],
    [0.64, 0.035, 0.48, 0, 1.06, -0.35, 20],
    [0.57, 0.045, 0.04, 0, -0.1, 1.715, 0],
    [0.55, 0.045, 0.04, 0, -0.08, -1.67, 0],
  ])
    phys.own(phys.world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(cx, cy, cz).setMass(mass), body), {
      kind: 'vehicle',
    })
  const driverCollider = phys.own(
    phys.world.createCollider(
      RAPIER.ColliderDesc.cuboid(0.16, 0.28, 0.17).setTranslation(BUGGY_LAYOUT.driverX, 0.27, BUGGY_LAYOUT.seatZ).setMass(0),
      body,
    ),
    { kind: 'vehicle' },
  )
  for (const { a, b, r } of BUGGY_LAYOUT.pillars) {
    const from = new THREE.Vector3(...a),
      to = new THREE.Vector3(...b),
      dir = to.clone().sub(from)
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize())
    const mid = from.add(to).multiplyScalar(0.5)
    phys.own(
      phys.world.createCollider(
        RAPIER.ColliderDesc.capsule(dir.length() / 2, r)
          .setTranslation(mid.x, mid.y, mid.z)
          .setRotation(q)
          .setMass(0),
        body,
      ),
      { kind: 'vehicle' },
    )
  }
  // Reduced side/curb volumes follow suspension; the rays still provide normal rolling support.
  const tyres = WHEELS.map(([wx, wy, wz]) =>
    phys.own(
      phys.world.createCollider(
        RAPIER.ColliderDesc.cylinder(BUGGY.wheelWidth / 2, BUGGY.wheelRadius * 0.9)
          .setRotation(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2))
          .setTranslation(wx, wy - BUGGY.restLength, wz)
          .setMass(0)
          .setFriction(0),
        body,
      ),
      { kind: 'vehicle' },
    ),
  )
  return { body, driverCollider, tyres }
}
