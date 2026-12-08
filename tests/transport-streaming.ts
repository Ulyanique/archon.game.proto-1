import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Physics } from '../src/engine/physics'
import { World } from '../src/engine/world/streaming'
import { berth } from '../src/engine/harbor/layout'
import { X } from '../src/engine/ctx'
import { createPlayer } from '../src/engine/player/body'
import { BOAT } from '../src/engine/vehicles/boat/config'
import * as boat from '../src/engine/vehicles/boat/runtime'
import { validBoatSave } from '../src/engine/vehicles/boat/save'
const a = berth(),
  p = await Physics.create(),
  scene = new THREE.Scene(),
  w = new World(scene, p)
w.viewR = 0
let activations = 0
w.onActivate = () => activations++
for (let i = 0; i < 5; i++) assert.equal(w.preparePhysics('test', a.x, a.z), false)
assert.equal(w.chunks.size, 0, 'requests do not secretly build anything')
for (let i = 0; i < 3; i++) w.update(0, 0, 0)
assert.equal(w.chunks.size, 0, 'zero budget cannot build OR activate')
let steps = 0
while (!w.preparePhysics('test', a.x, a.z)) {
  const before = w.chunks.size,
    active = activations,
    ownerCount = p.owners.size
  w.update(0, 0, 1)
  steps++
  assert.ok(w.chunks.size - before + activations - active <= 1, 'one shared budget unit: build OR activate, not both')
  assert.ok(p.owners.size - ownerCount <= 16, 'incremental activation is capped at sixteen colliders per budget turn')
  assert.ok(steps <= 500, 'incremental terrain/collider work eventually finishes, despite a separate player view')
}
assert.ok(steps > 20, 'large terrain arrays are spread across multiple shared-budget turns')
const owners = p.owners.size
for (let i = 0; i < 30; i++) w.update(0, 0, 1)
assert.equal(p.owners.size, owners, 'pins neither duplicate colliders nor deactivate/recreate them every frame')
w.cancelPhysicsPreparation('test')
w.update(0, 0, 0)
assert.equal(w.chunks.size, 1, 'cancel releases distant pinned chunks even with zero build budget')
w.clearAll()
assert.equal(p.owners.size, 0)
// A forecast receives a physics turn before cosmetic work, but not before current player coverage.
w.preparePhysics('high-speed-path', 100, 100, 1, -0.5)
w.update(0, 0, 1)
assert.ok(w.chunks.has('0,0'), 'immediate player physics outranks a distant forecast')
assert.ok(!w.chunks.get('0,0')!.rendered, 'physics preparation does not synchronously build visuals')
w.clearAll()
// For a moving vehicle, advance the near/current corridor chunk before the far forecast cell.
w.viewR = 0
w.physR = 0
w.preparePhysicsPath('swept-path', 60, 32, 100, 32, 1, -0.5)
w.update(32, 32, 1)
assert.ok(w.chunks.has('0,0'), 'path scheduling starts with the first chunk along the trajectory')
assert.ok(!w.chunks.has('1,0'), 'a farther forecast cell cannot monopolize the first preparation turn')
w.clearAll()
assert.equal(p.owners.size, 0)
// The path-axis chunk must beat a side cell that is closer to the segment start.
w.viewR = 2
w.physR = 2
w.ensurePhysicsCoverage(60, 80, 0)
w.preparePhysicsPath('distant-path', 60, 80, 93, 80, 1, -0.5)
w.update(60, 80, 1)
assert.ok(w.chunks.get('0,1')!.phys, 'the current player cell remains physics-ready')
assert.ok(w.chunks.has('1,1'), 'the next chunk on the flight path advances first')
assert.ok(!w.chunks.has('0,0'), 'a lateral margin cell cannot starve the projected path')
w.clearAll()
// Partial collider batches are not query-ready and are fully released on cancellation.
w.viewR = 0
w.physR = 0
w.preparePhysics('partial-collider-batch', 0, 0, 0, -1)
let partial = w.chunks.get('0,0')
for (let i = 0; i < 100 && (!partial || partial.phys || partial.cols.length === 0); i++) {
  w.update(0, 0, 1)
  partial = w.chunks.get('0,0')
}
assert.ok(partial && !partial.phys && partial.cols.length > 0, 'a collider batch must not expose incomplete chunk coverage')
const partialHandles = partial.cols.map((collider) => collider.handle)
w.clearAll()
assert.ok(
  partialHandles.every((handle) => !p.owners.has(handle)),
  'clearAll releases every partially activated collider',
)
assert.equal(p.owners.size, 0)
p.world.free()

X.scene = new THREE.Scene()
X.phys = await Physics.create()
X.interactables = []
X.props = []
X.actors = []
X.projectiles = []
X.doors = []
X.lifts = []
X.fxLights = []
X.world = new World(X.scene, X.phys)
X.world.viewR = 0
createPlayer(a.x - 145, -10, a.z)
const originalWarm = X.world.warm.bind(X.world)
let synchronous = 0
X.world.warm = (...args: Parameters<World['warm']>) => {
  synchronous++
  originalWarm(...args)
}
boat.resetBoat()
assert.equal(boat.currentBoat(), null)
assert.equal(synchronous, 0)
// Abandon a partly prepared boat: there must be no active hull or immortal pinned terrain.
for (let i = 0; i < 3; i++) {
  boat.stepBoat(1 / 60)
  X.world.update(X.player.pos.x, X.player.pos.z, 1)
}
X.player.pos.set(0, 1, 0)
boat.stepBoat(1 / 60)
X.world.update(0, 0, 0)
assert.equal(boat.currentBoat(), null)
assert.ok([...X.world.chunks.values()].every((c) => c.cx < 10))
X.world.clearAll()
X.player.pos.set(a.x - 145, -10, a.z)
boat.resetBoat()
for (let n = 0; n < 200 && !boat.currentBoat(); n++) {
  boat.stepBoat(1 / 60)
  if (boat.currentBoat()) break
  assert.ok(![...X.phys.owners.values()].some((o) => o.part === 'boat'), 'no falling hull before colliders are ready')
  X.world.update(X.player.pos.x, X.player.pos.z, 1)
  X.phys.step()
  boat.syncBoat()
}
assert.ok(boat.currentBoat())
assert.equal(synchronous, 0, 'normal approach never calls the synchronous nine-chunk warmer')
assert.equal(X.interactables.filter((i) => i.id === BOAT.id).length, 1)
const base = boat.saveBoat(),
  legacy = { ...base }
delete legacy.velocity
delete legacy.angularVelocity
assert.ok(validBoatSave(legacy), 'legacy zero-motion save remains compatible')
for (const bad of [null, [NaN, 0, 0], [1, 2], [81, 0, 0], 'fast']) assert.equal(validBoatSave({ ...base, velocity: bad }), false)
assert.equal(validBoatSave({ ...base, angularVelocity: [0, 21, 0] }), false)
X.player.yaw = 1.23
X.player.pitch = 0.18
const moving = {
  ...base,
  pos: [a.x + 40, -23.82, a.z] as [number, number, number],
  occupied: true,
  moored: false,
  velocity: [3, 0.02, -1] as [number, number, number],
  angularVelocity: [0.01, 0.12, -0.02] as [number, number, number],
}
boat.resetBoat(moving)
const b = boat.currentBoat()!
assert.equal(b.occupied, true, 'restoration is not ordinary boarding: a moving occupied boat stays occupied')
assert.equal(X.player.col.isEnabled(), false)
assert.ok(Math.abs(b.physics.body.mass() - BOAT.mass - BOAT.driverMass) < 0.01)
assert.ok(new THREE.Vector3().copy(b.physics.body.linvel()).distanceTo(new THREE.Vector3(...moving.velocity)) < 1e-6)
assert.ok(new THREE.Vector3().copy(b.physics.body.angvel()).distanceTo(new THREE.Vector3(...moving.angularVelocity)) < 1e-6)
assert.ok(Math.abs(X.player.yaw - 1.23) < 1e-6 && Math.abs(X.player.pitch - 0.18) < 1e-6, 'occupied load preserves independent look')
// Losing actual collision coverage must never allow a transport to fall through a streaming hole.
X.world.clearAll()
const before = b.current.clone(),
  velocity = new THREE.Vector3().copy(b.physics.body.linvel())
for (let i = 0; i < 120; i++) {
  boat.stepBoat(1 / 60)
  X.phys.step()
  boat.syncBoat()
}
assert.ok(b.suspended && !b.physics.body.isEnabled())
assert.ok(b.current.distanceTo(before) < 1e-6)
assert.ok(new THREE.Vector3().copy(b.physics.body.linvel()).distanceTo(velocity) < 1e-6, 'suspension does not discard momentum')
assert.ok(boat.boatHud()!.includes('ГОТОВИТСЯ БЕРЕГ'))
for (let i = 0; i < 45; i++) {
  boat.stepBoat(1 / 60)
  X.world.update(X.player.pos.x, X.player.pos.z, 1)
  X.phys.step()
  boat.syncBoat()
}
assert.ok(!b.suspended && b.physics.body.isEnabled())
assert.ok(b.current.distanceTo(before) > 0.1, 'prepared collision resumes actual dynamics')
assert.equal(synchronous, 1, 'only explicit occupied save-load used warm; recovery itself is incremental')
const loaded = boat.saveBoat()
assert.ok(validBoatSave(loaded))
b.occupied = false
X.player.col.setEnabled(true)
X.player.pos.set(0, 1, 0)
boat.stepBoat(1 / 60)
assert.equal(boat.currentBoat(), null)
const dormant = boat.saveBoat()
for (let i = 0; i < 60; i++) boat.stepBoat(1 / 60)
assert.deepEqual(boat.saveBoat(), dormant, 'offline distant boat remains frozen, including its saved motion')
boat.resetBoat(moving)
X.world.clearAll()
X.player.dead = true
boat.stepBoat(1 / 60)
assert.equal(boat.currentBoat()!.occupied, false, 'death releases a seat even while colliders are pending')
assert.ok(X.player.col.isEnabled())
X.player.dead = false
boat.clearBoat()
X.world.clearAll()
assert.ok(!X.interactables.some((i) => i.id === BOAT.id))
assert.equal([...X.phys.owners.values()].filter((o) => o.part === 'boat').length, 0)
// The same missing-data guard protects walking; do not erase real fall history or grant underwater air.
const { EngineFixedStep } = await import('../src/engine/engine-methods/fixed-step')
const fixed = () => EngineFixedStep.call({ tutorial() {}, events: { update() {} } } as never, 1 / 60)
X.player.pos.set(10, 2, 10)
X.player.prev.copy(X.player.pos)
X.player.body.setTranslation(X.player.pos, true)
X.player.vel.set(1, -3, 0)
X.player.fallV = -3
X.noises = []
boat.resetBoat()
const foot = X.player.pos.clone()
for (let i = 0; i < 120; i++) fixed()
assert.ok(X.player.pos.distanceTo(foot) < 1e-8, 'on-foot movement cannot fall into a missing chunk either')
assert.deepEqual(X.player.vel.toArray(), [1, -3, 0])
assert.equal(X.player.fallV, -3, 'waiting must not erase real fall history')
X.player.pos.set(a.x + 50, -26, 10)
X.player.body.setTranslation(X.player.pos, true)
X.player.air = 24
for (let i = 0; i < 60; i++) fixed()
assert.ok(Math.abs(X.player.air - 23) < 1e-6, 'underwater breathing still consumes air while waiting')
X.player.pos.copy(foot)
X.player.prev.copy(foot)
X.player.body.setTranslation(foot, true)
X.world.warm(10, 10, 0)
X.ctrl = X.phys.world.createCharacterController(0.02)
fixed()
assert.ok(X.player.pos.distanceTo(foot) > 0.01, 'walking resumes actual dynamics once terrain is ready')
boat.clearBoat()
X.world.clearAll()
X.phys.world.free()
console.log(
  'TRANSPORT STREAMING OK: shared phase budget/zero budget, finite pins/cancel, no synchronous approach warm, safe suspension/resume, momentum + independent look/legacy restore',
)
