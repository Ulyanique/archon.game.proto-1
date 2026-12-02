import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { X } from '../src/engine/ctx'
import { Physics, RAPIER } from '../src/engine/physics'
import { createPlayer } from '../src/engine/player/body'
import { vehicleEgressClear } from '../src/engine/vehicles/egress'
import { resetBuggy, currentBuggy, clearBuggy } from '../src/engine/vehicles/buggy/runtime'
import { exitBuggy, enterBuggy } from '../src/engine/vehicles/buggy/access'
import { resetBoat, currentBoat, useBoat, clearBoat } from '../src/engine/vehicles/boat/runtime'
import { HARBORS, berth } from '../src/engine/harbor/layout'
import { BOAT } from '../src/engine/vehicles/boat/config'
import { BUGGY } from '../src/engine/vehicles/buggy/config'

let covered = true
let coverage: number[] = []
async function setup(x = 0, z = 0) {
  X.scene = new THREE.Scene()
  X.phys = await Physics.create()
  X.world = {
    warm: () => {},
    preparePhysics: () => true,
    preparePhysicsPath: () => true,
    cancelPhysicsPreparation: () => {},
    physReady: () => true,
    physicsCoverageReady: (...args: number[]) => {
      coverage = args
      return covered
    },
  } as unknown as typeof X.world
  covered = true
  X.interactables = []
  createPlayer(x, 1, z)
}
function unchanged(b: NonNullable<ReturnType<typeof currentBuggy>> | NonNullable<ReturnType<typeof currentBoat>>) {
  return {
    occupied: b.occupied,
    mass: b.physics.body.mass(),
    pose: X.player.pos.toArray(),
    prev: X.player.prev.toArray(),
    velocity: X.player.vel.toArray(),
    collider: X.player.col.isEnabled(),
    body: { ...X.player.body.translation() },
    vehicle: { ...b.physics.body.translation() },
  }
}

// Actual Rapier shape queries: endpoints alone do not detect a thin intermediate wall.
await setup()
const vehicle = X.phys.world.createRigidBody(RAPIER.RigidBodyDesc.fixed())
X.phys.world.createCollider(RAPIER.ColliderDesc.cuboid(0.5, 0.5, 0.5), vehicle)
const start = new THREE.Vector3(0, 0.94, 0),
  target = new THREE.Vector3(2, 0.94, 0)
const wall = X.phys.staticBox(1, 1, 0, 0.025, 1, 2, 0, { kind: 'door' })
X.phys.step()
assert.equal(X.phys.world.intersectionWithShape(target, { x: 0, y: 0, z: 0, w: 1 }, new RAPIER.Capsule(0.55, 0.35)), null)
assert.equal(vehicleEgressClear(vehicle, start, target), false, 'a free endpoint beyond a thin door is not a safe path')
wall.setSensor(true)
assert.ok(vehicleEgressClear(vehicle, start, target), 'sensors do not prevent egress')
X.phys.removeCollider(wall)
const edge = X.phys.staticBox(1, 1, 0.3, 0.025, 1, 0.025, 0, { kind: 'prop' })
X.phys.step()
assert.equal(
  X.phys.raycast(start, new THREE.Vector3(1, 0, 0), 2, vehicle, (c) => c.handle !== X.player.col.handle),
  null,
)
assert.equal(vehicleEgressClear(vehicle, start, target), false, 'standing width, not just the centre ray')
X.phys.removeCollider(edge)
covered = false
assert.equal(vehicleEgressClear(vehicle, start, target), false, 'entire corridor must have collision coverage')
assert.deepEqual(coverage, [0, 0, 0.4, 2, 0])
covered = true
const ceiling = X.phys.staticBox(1, 1.65, 0, 1.5, 0.05, 1, 0, { kind: 'static' })
X.phys.step()
assert.equal(vehicleEgressClear(vehicle, start, target), false, 'standing head clearance is mandatory')
X.phys.removeCollider(ceiling)
assert.ok(vehicleEgressClear(vehicle, start, target))
const other = X.phys.dynamicBody(0, 0.94, 0, RAPIER.ColliderDesc.cuboid(0.1, 0.5, 0.1), { kind: 'vehicle' })
X.phys.step()
assert.equal(vehicleEgressClear(vehicle, start, target), false, 'initial overlap and other vehicles are not ignored')
X.phys.removeBody(other.rb)
assert.ok(vehicleEgressClear(vehicle, start, target))
X.phys.world.free()

for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
  await setup()
  X.phys.staticBox(0, -0.1, 0, 20, 0.1, 20, 0, { kind: 'terrain' })
  resetBuggy({ pos: [0, 0.65, 0], rotation: [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)], occupied: true })
  const b = currentBuggy()!
  // Thin walls between the chassis and *all four* candidate endpoints. None of
  // those endpoint capsules touch the walls: the old endpoint-only code exits.
  const walls = [-1, 1].map((side) => {
    const at = b.local(side * 0.85, 0.35, -0.4)
    return X.phys.staticBox(at.x, at.y, at.z, 0.025, 1, 2.5, yaw, { kind: 'static' })
  })
  X.phys.step()
  b.physics.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
  const before = unchanged(b)
  assert.equal(exitBuggy(b), false, `must not teleport through thin walls at yaw ${yaw}`)
  assert.deepEqual(unchanged(b), before, 'failed exit leaves seat, mass, collider and poses unchanged')
  X.phys.removeCollider(walls[1])
  X.phys.step()
  b.physics.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
  assert.ok(exitBuggy(b), 'opposite side is still available')
  assert.ok(
    X.player.pos
      .clone()
      .sub(b.current)
      .dot(new THREE.Vector3(1, 0, 0).applyQuaternion(b.currentQ)) > 1,
  )
  assert.ok(X.player.col.isEnabled())
  assert.ok(Math.abs(b.physics.body.mass() - BUGGY.mass) < 0.01)
  enterBuggy(b)
  covered = false
  const blocked = unchanged(b)
  assert.equal(exitBuggy(b), false)
  assert.deepEqual(unchanged(b), blocked)
  clearBuggy()
  X.phys.world.free()
}

// A downhill dismount must follow the supporting slope, not start inside it.
for (const slope of [-0.08, 0.08]) {
  await setup()
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), slope)
  X.phys.staticBox(0, -0.1, 0, 20, 0.1, 20, 0, { kind: 'terrain' }, q)
  resetBuggy({ pos: [0, 0.65, 0], rotation: q.toArray(), occupied: true })
  const b = currentBuggy()!,
    uphill = Math.sign(slope)
  const at = b.local(uphill * 0.85, 0.35, -0.4)
  X.phys.staticBox(at.x, at.y, at.z, 0.025, 1, 2.5, 0, { kind: 'static' })
  X.phys.step()
  b.physics.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
  assert.ok(exitBuggy(b), 'an open downhill side on a modest slope remains usable')
  assert.ok(X.player.pos.x * uphill < -1, 'must use downhill side when uphill side has a wall')
  clearBuggy()
  X.phys.world.free()
}

const h = HARBORS[0],
  a = berth(h)
await setup(a.x, a.z)
// A real-height dock and a moored boat, but isolated from the procedural world.
X.phys.staticBox(h.x + 14, h.y - 0.09, h.z, 6, 0.09, 1.2, 0, { kind: 'static' })
resetBoat({
  pos: [a.x, a.y, a.z],
  rotation: [0, Math.sin(Math.PI / 4), 0, Math.cos(Math.PI / 4)],
  occupied: true,
  moored: true,
  port: 0,
  cameraMode: 'chase',
})
const boat = currentBoat()!
const barrier = X.phys.staticBox(a.x, h.y + 1, h.z + 1.5, 5, 1, 0.025, 0, { kind: 'door' })
X.phys.step()
boat.physics.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
const before = unchanged(boat)
assert.ok(useBoat(), 'E is consumed even when blocked')
assert.equal(boat.occupied, true, 'free deck endpoints behind an intermediate wall are unreachable')
assert.deepEqual(unchanged(boat), before)
X.phys.removeCollider(barrier)
boat.suspended = true
assert.ok(useBoat())
assert.equal(boat.occupied, true, 'suspended boat cannot exit even if the dock chunk exists')
boat.suspended = false
covered = false
assert.ok(useBoat())
assert.equal(boat.occupied, true, 'partial corridor coverage is insufficient')
covered = true
assert.ok(useBoat())
assert.equal(boat.occupied, false, 'ordinary open-deck exit still works')
assert.ok(X.player.col.isEnabled())
assert.ok(Math.abs(boat.physics.body.mass() - BOAT.mass) < 0.01)
assert.ok(Math.abs(X.player.pos.y - h.y - 0.95) < 1e-6)
clearBoat()
X.phys.world.free()
console.log(
  'VEHICLE EGRESS OK: thin walls, capsule width/headroom, sensors, corridor streaming, four headings/opposite-side exit, boat dock and unchanged failed state',
)
