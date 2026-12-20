import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Physics } from '../src/engine/physics'
import { buggyPhysics, type DrivingInput } from '../src/engine/vehicles/buggy/physics'
import { BUGGY } from '../src/engine/vehicles/buggy/config'
const neutral: DrivingInput = { throttle: 0, steer: 0, brake: false, parking: false }
const wheelInertia = 0.5 * 21 * (BUGGY.wheelRadius ** 2 + 0.19 ** 2)
const momentum = (b: ReturnType<typeof buggyPhysics>) => {
  const t = b.body.effectiveAngularInertia()
  const matrix = new THREE.Matrix3().set(t.m11, t.m12, t.m13, t.m21, t.m22, t.m23, t.m31, t.m32, t.m33)
  const chassis = new THREE.Vector3().copy(b.body.angvel()).applyMatrix3(matrix)
  const q = new THREE.Quaternion().copy(b.body.rotation())
  for (let i = 0; i < 4; i++)
    chassis.add(
      new THREE.Vector3(1, 0, 0)
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), b.controller.wheelSteering(i) ?? 0)
        .applyQuaternion(q)
        .multiplyScalar(wheelInertia * (b.wheelState(i).angularVelocity ?? 0)),
    )
  return chassis
}
// Real load changes sag and COM, not spring stiffness or vehicle identity.
{
  const p = await Physics.create()
  p.staticBox(0, -0.1, 0, 10, 0.1, 10, 0, { kind: 'terrain' })
  const b = buggyPhysics(p, 0, 0.9, 0)
  const settle = () => {
    for (let i = 0; i < 240; i++) {
      b.step(1 / 60, { ...neutral, parking: true })
      p.step()
    }
  }
  settle()
  const empty = [0, 1, 2, 3].reduce((sum, i) => sum + b.wheelState(i).length, 0) / 4
  assert.ok(Math.abs(b.body.mass() - 735) < 0.01)
  b.setDriverPresent(true)
  b.body.wakeUp()
  settle()
  const loaded = [0, 1, 2, 3].reduce((sum, i) => sum + b.wheelState(i).length, 0) / 4
  assert.ok(Math.abs(b.body.mass() - 815) < 0.01 && b.body.localCom().x > 0, 'left driver contributes actual offset mass')
  assert.ok(loaded < empty - 0.003, 'extra load compresses the existing springs')
  assert.ok(Math.abs(b.controller.wheelSuspensionStiffness(0)! * b.body.mass() - 32340) < 0.1, 'fixed SI spring rate under load')
  b.dispose()
  p.world.free()
}
// Isolated flight: gravity changes translation, not orientation; throttle/brake
// exchange angular momentum with the rotating wheels, never supply air thrust.
for (const action of ['coast', 'throttle', 'brake'] as const) {
  const p = await Physics.create(),
    b = buggyPhysics(p, 0, 20, 0, 0, {
      wheels: Array.from({ length: 4 }, () => ({ length: BUGGY.restLength, rotation: 0, angularVelocity: 40 })),
    })
  b.body.setLinvel({ x: 0, y: 2, z: 14 }, true)
  // Disable only dissipative terms in this conservation fixture. Production
  // keeps finite linear/angular drag; no orientation lock or upright torque.
  b.body.setAngularDamping(0)
  b.body.setLinearDamping(0)
  const before = momentum(b)
  for (let i = 0; i < 30; i++) {
    b.step(1 / 60, { ...neutral, throttle: action === 'throttle' ? 1 : 0, brake: action === 'brake' })
    p.step()
    assert.ok(![0, 1, 2, 3].some((i) => b.controller.wheelIsInContact(i)))
  }
  assert.ok(Math.abs(b.body.linvel().z - 14) < 0.002, 'no fictitious propulsion/freeze in flight')
  assert.ok(Math.abs(b.body.linvel().y - (2 - 9.81 * 0.5)) < 0.003, 'ballistic vertical acceleration')
  assert.ok(momentum(b).distanceTo(before) < 0.05, `chassis + wheel angular momentum conserved (${action})`)
  const pitch = new THREE.Vector3(0, 0, 1).applyQuaternion(new THREE.Quaternion().copy(b.body.rotation())).y
  if (action === 'throttle') assert.ok(pitch > 0.02, 'rear-wheel acceleration physically raises nose')
  if (action === 'brake') assert.ok(pitch < -0.02, 'wheel braking physically lowers nose')
  if (action === 'coast') assert.ok(Math.abs(pitch) < 0.003, 'coasting cannot create a nose-down lock')
  // Spin energy/phase survive airborne save/load, including legacy missing omega.
  const saved = { steering: b.steering, wheels: [0, 1, 2, 3].map((i) => b.wheelState(i)) }
  const restored = buggyPhysics(p, 40, 20, 0, 0, saved)
  for (let i = 0; i < 4; i++) assert.deepEqual(restored.wheelState(i), saved.wheels[i])
  restored.dispose()
  b.dispose()
  p.world.free()
}

const jumps = []
for (const slope of [0.1, 0.2])
  for (const speed of [14, 22])
    for (const occupied of [false, true]) {
      const p = await Physics.create()
      p.staticBox(0, -0.15, -30, 20, 0.15, 30, 0, { kind: 'terrain' })
      const h = 8 * slope
      p.staticTrimesh(new Float32Array([-20, 0, 0, 20, 0, 0, -20, h, 8, 20, h, 8]), new Uint32Array([0, 2, 1, 1, 2, 3]), {
        kind: 'terrain',
      })
      p.staticBox(0, -0.15, 70, 20, 0.15, 62, 0, { kind: 'terrain' })
      const b = buggyPhysics(p, 0, 0.9, -15)
      b.setDriverPresent(occupied)
      for (let i = 0; i < 180; i++) {
        b.step(1 / 60, { ...neutral, parking: true })
        p.step()
      }
      // Initial approach speed only. From here: real ramp, gravity, suspension,
      // no teleports, angle/velocity correction, assisted landing or reset.
      b.body.setLinvel({ x: 0, y: 0, z: speed }, true)
      let takeoff = false,
        landed = false,
        airSteps = 0,
        maxPitch = 0,
        largestAirVelocityLoss = 0,
        previousSpeed = speed,
        previousAir = false
      for (let i = 0; i < 480; i++) {
        b.step(1 / 60, neutral)
        p.step()
        const position = b.body.translation(),
          v = b.body.linvel()
        const air = ![0, 1, 2, 3].some((i) => b.controller.wheelIsInContact(i))
        if (position.z > 8 && air) {
          takeoff = true
          airSteps++
        }
        if (takeoff && !air) landed = true
        let touching = false
        for (let c = 0; c < b.body.numColliders(); c++)
          p.world.contactPairsWith(b.body.collider(c), (other) => {
            p.world.contactPair(b.body.collider(c), other, (m) => {
              if (m.numContacts() > 0) touching = true
            })
          })
        const freeFlight = air && !touching
        if (freeFlight && previousAir) largestAirVelocityLoss = Math.max(largestAirVelocityLoss, previousSpeed - v.z)
        if (position.z > 8 && !landed)
          maxPitch = Math.max(
            maxPitch,
            Math.abs(Math.asin(new THREE.Vector3(0, 0, 1).applyQuaternion(new THREE.Quaternion().copy(b.body.rotation())).y)),
          )
        if (landed && position.z > 30) break
        previousAir = freeFlight
        previousSpeed = v.z
      }
      assert.ok(takeoff && landed, 'actual takeoff and tyre landing')
      assert.ok(airSteps >= 8, 'not a grounded/height-clamped fake jump')
      assert.ok(maxPitch < Math.PI / 4, 'moderate ramp does not create a nose-first vertical fall')
      assert.ok(largestAirVelocityLoss < 0.1, 'no invisible anchor in open air')
      assert.ok(b.body.translation().z > 30 && b.body.linvel().z > 3, 'continues rolling after landing, not buried in the nose')
      jumps.push({ slope, speed, occupied, flight: airSteps / 60, maxPitchDegrees: (maxPitch * 180) / Math.PI })
      b.dispose()
      p.world.free()
    }
console.log(
  'BUGGY JUMPS OK: ballistic flight, wheel/chassis angular momentum, throttle/brake pitch, airborne spin restore, 8 continuous ramp/landing runs',
  JSON.stringify(jumps),
)
