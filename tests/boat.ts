import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Physics } from '../src/engine/physics'
import { boatPhysics } from '../src/engine/vehicles/boat/physics'
import { BOAT } from '../src/engine/vehicles/boat/config'
import { boatModel } from '../src/engine/vehicles/boat/model'
import { HARBORS, berth, harborSpecs } from '../src/engine/harbor/layout'
import { waterAt } from '../src/engine/water/column'
const sea = () => ({ level: 0, depth: 20, flowX: 0, flowZ: 0 })
const idle = { throttle: 0, steer: 0 },
  go = { throttle: 1, steer: 0 }
for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2])
  for (const steer of [-1, 1]) {
    const p = await Physics.create(),
      b = boatPhysics(p, 0, 0.6, 0, yaw, sea)
    for (let i = 0; i < 300; i++) {
      b.step(1 / 60, idle)
      p.step()
    }
    assert.ok(Math.abs(b.body.mass() - BOAT.mass) < 0.01)
    assert.ok(b.body.translation().y > 0.15 && b.body.translation().y < 0.3, 'Archimedes, not a hidden support plane')
    const dry = b.body.translation().y
    b.body.collider(0).setMass(BOAT.mass + BOAT.driverMass)
    b.body.recomputeMassPropertiesFromColliders()
    for (let i = 0; i < 300; i++) {
      b.step(1 / 60, idle)
      p.step()
    }
    assert.ok(b.body.translation().y < dry - 0.025, 'driver load increases displacement')
    for (let i = 0; i < 240; i++) {
      b.step(1 / 60, go)
      p.step()
    }
    const pos = new THREE.Vector3().copy(b.body.translation()),
      heading = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw)
    assert.ok(pos.dot(heading) > 10, 'propeller thrust moves the boat')
    for (let i = 0; i < 120; i++) {
      b.step(1 / 60, { ...go, steer })
      p.step()
    }
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(new THREE.Quaternion().copy(b.body.rotation())),
      right = new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw))
    assert.ok(forward.dot(right) * steer > 0.15, 'A/D are driver-relative on all four headings')
    assert.ok(
      new THREE.Vector3(0, 1, 0).applyQuaternion(new THREE.Quaternion().copy(b.body.rotation())).y > 0.9,
      'normal steering does not capsize hull',
    )
    b.dispose()
    assert.equal(p.owners.size, 0)
    p.world.free()
  }
const p = await Physics.create(),
  b = boatPhysics(p, 0, 0.5, 0, 0, sea)
for (let i = 0; i < 600; i++) {
  b.step(1 / 60, go)
  p.step()
}
assert.ok(b.body.linvel().z > 3 && b.body.linvel().z < 6, 'finite displacement-mode drag, not unlimited acceleration')
for (let i = 0; i < 600; i++) {
  b.step(1 / 60, idle)
  p.step()
}
assert.ok(Math.abs(b.body.linvel().z) < 0.6, 'water resistance slows a released throttle')
for (let i = 0; i < 240; i++) {
  b.step(1 / 60, { throttle: -1, steer: 0 })
  p.step()
}
assert.ok(b.body.linvel().z < -1, 'reverse thrust, weaker than forward')
b.dispose()
p.world.free()
for (const query of [() => null, () => ({ level: 0, depth: 0.2, flowX: 0, flowZ: 0 })]) {
  const p = await Physics.create(),
    b = boatPhysics(p, 0, query() ? 0.2 : 5, 0, 0, query)
  for (let i = 0; i < 60; i++) {
    b.step(1 / 60, go)
    p.step()
  }
  assert.ok(Math.abs(b.body.translation().z) < 0.02, 'no propulsive flight / shallow dry propeller thrust')
  b.dispose()
  p.world.free()
}
const currentWorld = await Physics.create(),
  drift = boatPhysics(currentWorld, 0, 0.3, 0, 0, () => ({ ...sea(), flowX: 1 }))
for (let i = 0; i < 300; i++) {
  drift.step(1 / 60, idle)
  currentWorld.step()
}
assert.ok(drift.body.translation().x > 2, 'water-relative drag carries an unmoored hull with current')
drift.dispose()
currentWorld.world.free()
for (const h of HARBORS) {
  const a = berth(h)
  assert.ok(waterAt(a.x, a.z)!.depth > 0.75)
  const specs = harborSpecs(Math.floor((h.x + 14) / 64), Math.floor(h.z / 64))
  assert.ok(specs.some((s) => s.id.endsWith('deck2')))
  assert.ok(specs.some((s) => s.id.includes('pile')))
}
const model = boatModel()
let meshes = 0,
  triangles = 0
model.group.traverse((o) => {
  if (o instanceof THREE.Mesh) {
    meshes++
    triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3
  }
})
assert.ok(meshes < 20 && triangles < 12000, `boat rendering budget: ${meshes} / ${triangles}`)
model.dispose()
console.log(
  `BOAT PHYSICS OK: buoyancy/load, 4 headings A/D, drag/reverse/current, no dry thrust, landing depths; ${meshes} meshes / ${triangles} triangles`,
)
// Real runtime: lazy creation, mooring forces, load/unload, old/malformed saves and safe boarding/exit.
const { X } = await import('../src/engine/ctx'),
  { World } = await import('../src/engine/world/streaming'),
  { createPlayer } = await import('../src/engine/player/body')
const { useGame } = await import('../src/game/store'),
  boat = await import('../src/engine/vehicles/boat/runtime')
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
createPlayer(0, 1, 58)
boat.resetBoat()
assert.equal(boat.currentBoat(), null, 'no distant boat model or active rigid body at desert spawn')
const a = berth()
X.player.pos.set(a.x, -22, 0)
X.player.prev.copy(X.player.pos)
X.player.body.setTranslation(X.player.pos, true)
X.world.warm(a.x, 0, 1)
boat.resetBoat()
const tick = (n: number) => {
  for (let i = 0; i < n; i++) {
    boat.stepBoat(1 / 60)
    X.phys.step()
    boat.syncBoat()
  }
}
tick(600)
assert.ok(boat.currentBoat()!.current.distanceTo(new THREE.Vector3(a.x, -23.78, a.z)) < 0.2, 'two real rope springs hold berth')
assert.equal(boat.enterBoat(), true)
assert.equal(X.player.col.isEnabled(), false)
tick(120)
const blockedExit = X.phys.staticBox(a.x, HARBORS[0].y + 1, 0, 3, 1, 0.9, 0, { kind: 'static' })
X.phys.step()
boat.useBoat()
assert.equal(boat.currentBoat()!.occupied, true, 'blocked deck must not enable unsafe exit')
X.phys.removeCollider(blockedExit)
X.phys.step()
assert.equal(boat.useBoat(), true)
assert.equal(boat.currentBoat()!.occupied, false)
assert.equal(X.player.col.isEnabled(), true)
assert.ok(Math.abs(X.player.pos.y - HARBORS[0].y - 0.95) < 0.01, 'safe deck exit, not into water')
boat.enterBoat()
boat.toggleMooring()
assert.equal(boat.currentBoat()!.moored, false)
boat.useBoat()
assert.equal(boat.currentBoat()!.occupied, true, 'E must not teleport out at sea')
boat.toggleMooring()
tick(180)
const saved = boat.saveBoat()
boat.resetBoat(saved)
assert.equal(boat.currentBoat()!.occupied, true)
assert.equal(boat.currentBoat()!.moored, true)
assert.deepEqual(boat.saveBoat().pos, saved.pos)
boat.useBoat()
X.player.pos.set(0, 1, 58)
tick(1)
assert.equal(boat.currentBoat(), null, 'distant boat resources are actually released')
const parked = boat.saveBoat()
X.player.pos.set(a.x, -22, 0)
tick(1)
assert.ok(boat.currentBoat()!.current.distanceTo(new THREE.Vector3(...parked.pos)) < 0.05)
boat.enterBoat()
X.player.dead = true
tick(1)
assert.equal(boat.currentBoat()!.occupied, false)
assert.equal(X.player.col.isEnabled(), true)
assert.ok(Math.abs(boat.currentBoat()!.physics.body.mass() - BOAT.mass) < 0.01, 'death releases driver load')
X.player.dead = false
boat.resetBoat({ pos: [NaN, 0, 0] })
assert.ok(boat.saveBoat().pos.every(Number.isFinite), 'invalid save cannot poison Rapier')
boat.clearBoat()
X.world.clearAll()
assert.ok(!X.interactables.some((i) => i.id === BOAT.id))
assert.equal([...X.phys.owners.values()].filter((o) => o.part === 'boat').length, 0)
X.phys.world.free()
useGame.setState({ hudMsg: null })
console.log('BOAT RUNTIME OK: lazy streaming, mooring, load/exit, occupied save/restore, malformed legacy save, unload/free')
