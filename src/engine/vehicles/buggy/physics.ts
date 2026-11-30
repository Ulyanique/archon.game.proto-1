import { driveDemand } from './demand'
import * as THREE from 'three'
import { Physics, RAPIER } from '../../physics'
import { BUGGY, BUGGY_LAYOUT, WHEELS } from './config'

export interface DrivingInput {
  throttle: number
  /** Driver-relative: positive = right, negative = left, for keyboard and gamepad. */
  steer: number
  brake: boolean
  parking: boolean
}
export interface BuggyWheelSave {
  length: number
  rotation: number
  /** Axle angular speed, rad/s, positive rotates the tyre toward +Z. */
  angularVelocity?: number
}
export interface BuggyDriveSave {
  steering?: number
  wheels?: BuggyWheelSave[]
}
export function buggyPhysics(phys: Physics, x: number, y: number, z: number, yaw = 0, restored: BuggyDriveSave = {}) {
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
  for (const [hx, hy, hz, x, y, z, mass] of [
    [0.27, 0.12, 0.48, 0, -0.07, 1.09, 0],
    [0.34, 0.22, 0.36, 0, 0.02, -1.2, 140],
    [0.27, 0.1, 0.45, 0, -0.12, -0.9, 40],
    [0.64, 0.035, 0.48, 0, 1.06, -0.35, 20],
    [0.57, 0.045, 0.04, 0, -0.1, 1.715, 0],
    [0.55, 0.045, 0.04, 0, -0.08, -1.67, 0],
  ])
    phys.own(phys.world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setMass(mass), body), {
      kind: 'vehicle',
    })
  const driverCollider = phys.own(
    phys.world.createCollider(
      RAPIER.ColliderDesc.cuboid(0.16, 0.28, 0.17).setTranslation(BUGGY_LAYOUT.driverX, 0.27, BUGGY_LAYOUT.seatZ).setMass(0),
      body,
    ),
    { kind: 'vehicle' },
  )
  function setDriverPresent(present: boolean) {
    driverCollider.setMass(present ? BUGGY.driverMass : 0)
    body.recomputeMassPropertiesFromColliders()
    for (let i = 0; i < 4; i++) setSpringRates(i)
  }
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
  const controller = phys.world.createVehicleController(body)
  controller.indexUpAxis = 1
  controller.setIndexForwardAxis = 2
  function setSpringRates(i: number) {
    // Rapier multiplies these coefficients by chassis mass. A passenger must
    // load the SAME physical springs, not automatically fit stiffer ones.
    const normalization = BUGGY.mass / body.mass()
    controller.setWheelSuspensionStiffness(i, BUGGY.stiffness * normalization)
    controller.setWheelSuspensionCompression(i, BUGGY.compression * normalization)
    controller.setWheelSuspensionRelaxation(i, BUGGY.relaxation * normalization)
  }
  WHEELS.forEach(([x, y, z], i) => {
    controller.addWheel({ x, y, z }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, BUGGY.restLength, BUGGY.wheelRadius)
    setSpringRates(i)
    controller.setWheelMaxSuspensionTravel(i, BUGGY.travel)
    controller.setWheelMaxSuspensionForce(i, BUGGY.maxForce)
    controller.setWheelFrictionSlip(i, 1.6)
    controller.setWheelSideFrictionStiffness(i, 1)
  })
  // Reduced side/curb volumes follow suspension; the rays still provide normal rolling support.
  const tyres = WHEELS.map(([x, y, z]) =>
    phys.own(
      phys.world.createCollider(
        RAPIER.ColliderDesc.cylinder(BUGGY.wheelWidth / 2, BUGGY.wheelRadius * 0.9)
          .setRotation(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2))
          .setTranslation(x, y - BUGGY.restLength, z)
          .setMass(0)
          .setFriction(0),
        body,
      ),
      { kind: 'vehicle' },
    ),
  )
  const velocity = new THREE.Vector3(),
    forward = new THREE.Vector3(),
    rotation = new THREE.Quaternion()
  const tyreRotation = new THREE.Quaternion(),
    axleRotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2)
  const signals = { braking: false, reverse: false, drive: 0 }
  let steering = restored.steering ?? 0
  let restoredWheels = restored.wheels?.map((w) => ({ ...w }))
  const rotations = restored.wheels?.map((w) => w.rotation) ?? [0, 0, 0, 0]
  const wheelOmega = restored.wheels?.map((w) => w.angularVelocity ?? 0) ?? [0, 0, 0, 0]
  const axle = new THREE.Vector3(),
    impulse = new THREE.Vector3()
  // 21 kg wheel/tyre approximated as an annulus. Reaction transfers angular
  // momentum to the chassis; it is not a pitch controller or an air-thrust force.
  const wheelInertia = 0.5 * 21 * (BUGGY.wheelRadius ** 2 + 0.19 ** 2)
  const setSteering = () => {
    const r = Math.abs(steering) > 0.001 ? BUGGY.wheelbase / Math.tan(Math.abs(steering)) : 1e6
    for (let i = 0; i < 4; i++) {
      controller.setWheelSteering(
        i,
        i < 2 ? Math.sign(steering) * Math.atan(BUGGY.wheelbase / (r + ((i === 0 ? 1 : -1) * Math.sign(steering) * BUGGY.track) / 2)) : 0,
      )
      tyres[i].setRotationWrtParent(
        tyreRotation.setFromAxisAngle(new THREE.Vector3(0, 1, 0), controller.wheelSteering(i) ?? 0).multiply(axleRotation),
      )
    }
  }
  setSteering()
  if (restoredWheels)
    tyres.forEach((col, i) => col.setTranslationWrtParent({ x: WHEELS[i][0], y: -restoredWheels![i].length, z: WHEELS[i][2] }))
  function wheelState(i: number): BuggyWheelSave {
    // Rapier exposes no setters for wheel rotation/contact/spring history. Only
    // the visual angle is offset; real support is reacquired on the next ray cast.
    if (restoredWheels) return { ...restoredWheels[i] }
    const angle = (controller.wheelRotation(i) ?? 0) + rotations[i]
    return {
      length: controller.wheelSuspensionLength(i) ?? BUGGY.restLength,
      rotation: Math.atan2(Math.sin(angle), Math.cos(angle)),
      angularVelocity: wheelOmega[i],
    }
  }
  function step(dt: number, input: DrivingInput) {
    if (Math.abs(input.throttle) > 0.01 || Math.abs(input.steer) > 0.01) body.wakeUp()
    const speed = velocity.copy(body.linvel()).dot(forward.set(0, 0, 1).applyQuaternion(rotation.copy(body.rotation())))
    const limitAngle = Math.min(BUGGY.maxSteer, Math.atan((BUGGY.wheelbase * 7.5) / (speed * speed + 1)))
    // The chassis points along +Z, so its driver's right is local -X.
    // A positive Rapier Y steering angle turns +Z toward +X (driver's LEFT).
    const target = -input.steer * limitAngle
    steering += (target - steering) * Math.min(1, dt * 10)
    // Approximate CVT power envelope; traction is applied ONLY by wheel contact in Rapier.
    const force = Math.min(BUGGY.driveForce, BUGGY.power / Math.max(4, Math.abs(speed)))
    const demand = driveDemand(input, speed)
    signals.braking = demand.serviceBrake && !input.parking
    signals.reverse = demand.reverse
    const limit = input.throttle > 0 ? speed > BUGGY.maxSpeed : speed < -BUGGY.reverseSpeed
    const drive = !input.brake && !input.parking && !demand.changingDirection && !limit ? input.throttle * force : 0
    signals.drive = Math.abs(drive) / BUGGY.driveForce
    for (let i = 0; i < 4; i++) {
      const ground = controller.wheelGroundObject(i)
      controller.setWheelFrictionSlip(i, ground && phys.owners.get(ground.handle)?.kind === 'terrain' ? 1.15 : 1.5)
      controller.setWheelEngineForce(i, i >= 2 ? drive / 2 : 0)
      controller.setWheelBrake(
        i,
        input.parking ? BUGGY.parkBrake : demand.serviceBrake ? BUGGY.serviceBrake : Math.abs(input.throttle) < 0.01 ? 1.4 : 0,
      )
    }
    // Same Ackermann geometry for live steering and the initial restored frame.
    setSteering()
    const oldWheelAngles = [0, 1, 2, 3].map((i) => controller.wheelRotation(i) ?? 0)
    controller.updateVehicle(
      dt,
      undefined,
      undefined,
      (c) => c.parent()?.handle !== body.handle && phys.owners.get(c.handle)?.kind !== 'player',
    )
    for (let i = 0; i < 4; i++) {
      const now = controller.wheelRotation(i) ?? 0
      if (controller.wheelIsInContact(i)) wheelOmega[i] = (now - oldWheelAngles[i]) / dt
      else {
        const previous = wheelOmega[i]
        let torque = i >= 2 ? (drive / 2) * BUGGY.wheelRadius : 0
        // Finite drivetrain free speed. No endless spin-up/energy source.
        if (Math.sign(torque) === Math.sign(previous)) torque *= Math.max(0, 1 - Math.abs(previous) / 100)
        torque -= previous * 0.02
        let next = previous + (torque / wheelInertia) * dt
        if (demand.serviceBrake || input.parking) next -= Math.sign(next) * Math.min(Math.abs(next), (800 / wheelInertia) * dt)
        wheelOmega[i] = next
        axle
          .set(1, 0, 0)
          .applyAxisAngle(new THREE.Vector3(0, 1, 0), controller.wheelSteering(i) ?? 0)
          .applyQuaternion(rotation)
        impulse.copy(axle).multiplyScalar(-wheelInertia * (next - previous))
        body.applyTorqueImpulse(impulse, false)
        const phase = oldWheelAngles[i] + rotations[i] + next * dt
        rotations[i] = phase - now
      }
    }
    restoredWheels = undefined
    tyres.forEach((col, i) => {
      col.setTranslationWrtParent({
        x: WHEELS[i][0],
        y: -(controller.wheelSuspensionLength(i) ?? BUGGY.restLength),
        z: WHEELS[i][2],
      })
    })
  }
  return {
    body,
    controller,
    tyres,
    setDriverPresent,
    step,
    wheelState,
    signals,
    get steering() {
      return steering
    },
    dispose: () => {
      phys.world.removeVehicleController(controller)
      phys.removeBody(body)
    },
  }
}
export type BuggyPhysics = ReturnType<typeof buggyPhysics>
