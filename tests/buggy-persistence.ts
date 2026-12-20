import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Physics } from '../src/engine/physics'
import { buggyPhysics } from '../src/engine/vehicles/buggy/physics'
import { BUGGY } from '../src/engine/vehicles/buggy/config'
import { validBuggySave, type BuggySave } from '../src/engine/vehicles/buggy/save'
import { saveVehicleMotion, restoreVehicleMotion } from '../src/engine/vehicles/motion'
import { X } from '../src/engine/ctx'
import { World } from '../src/engine/world/streaming'
import { createPlayer } from '../src/engine/player/body'
import { G, useGame } from '../src/game/store'
import { Input } from '../src/engine/player/input'
import { resetBuggy, clearBuggy, currentBuggy, stepBuggy, syncBuggy, saveBuggy, vehicleHud } from '../src/engine/vehicles/buggy'
import { enterBuggy, exitBuggy } from '../src/engine/vehicles/buggy/access'
let maxDeviation = 0,
  maxVerticalDeviation = 0
// Compare resumed dynamics to the same trajectory without a load, not to a frozen pose.
for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2])
  for (const reverse of [false, true])
    for (const steer of [-0.35, 0.35]) {
      const p = await Physics.create(),
        q = await Physics.create()
      for (const ph of [p, q]) ph.staticBox(0, -0.1, 0, 200, 0.1, 200, 0, { kind: 'terrain' })
      const b = buggyPhysics(p, 0, 0.9, 0, yaw)
      b.setDriverPresent(true)
      const run = (n: number, throttle: number, steer = 0) => {
        for (let i = 0; i < n; i++) {
          b.step(1 / 60, { throttle, steer, brake: false, parking: throttle === 0 })
          p.step()
        }
      }
      run(120, 0)
      run(90, reverse ? -1 : 1)
      run(24, reverse ? -1 : 1, steer)
      const motion = saveVehicleMotion(b.body),
        position = b.body.translation(),
        rotation = b.body.rotation()
      const saved: BuggySave = {
        pos: [position.x, position.y, position.z],
        rotation: [rotation.x, rotation.y, rotation.z, rotation.w],
        occupied: true,
        ...motion,
        steering: b.steering,
        wheels: [0, 1, 2, 3].map((i) => b.wheelState(i)),
      }
      assert.ok(validBuggySave(saved))
      const restored = buggyPhysics(q, ...saved.pos, 0, saved)
      restored.body.setRotation(rotation, true)
      restored.setDriverPresent(true)
      restoreVehicleMotion(restored.body, saved)
      assert.equal(restored.steering, b.steering)
      for (let i = 0; i < 4; i++)
        assert.deepEqual(restored.wheelState(i), b.wheelState(i), 'initial tyre phase and visual suspension do not reset')
      for (let i = 0; i < 120; i++) {
        const input = { throttle: reverse ? -1 : 1, steer, brake: false, parking: false }
        b.step(1 / 60, input)
        restored.step(1 / 60, input)
        p.step()
        q.step()
        const a = b.body.translation(),
          c = restored.body.translation(),
          distance = new THREE.Vector3().copy(a).distanceTo(c)
        maxDeviation = Math.max(maxDeviation, distance)
        maxVerticalDeviation = Math.max(maxVerticalDeviation, Math.abs(a.y - c.y))
        // Rapier contact warm-start caches are not serialized; allow < one third of the
        // 1.27 m reference width after two seconds, not an exact deterministic replay.
        assert.ok(distance < 0.4, `resumed trajectory diverged: ${distance}, yaw=${yaw}, reverse=${reverse}`)
        assert.ok(Math.abs(a.y - c.y) < 0.1, 'no suspension launch when reacquiring real contacts')
        assert.ok(new THREE.Vector3(0, 1, 0).applyQuaternion(new THREE.Quaternion().copy(restored.body.rotation())).y > 0.85)
      }
      b.dispose()
      restored.dispose()
      assert.equal(p.owners.size, 1)
      assert.equal(q.owners.size, 1)
      p.world.free()
      q.world.free()
    }
// Airborne restoration must preserve a real fall, not set vertical speed/height to the road.
{
  const p = await Physics.create(),
    b = buggyPhysics(p, 0, 5, 0)
  b.body.setLinvel({ x: 3, y: -2, z: 8 }, true)
  b.body.setAngvel({ x: 0.03, y: 0.2, z: -0.05 }, true)
  const motion = saveVehicleMotion(b.body),
    q = await Physics.create(),
    restored = buggyPhysics(q, 0, 5, 0)
  restoreVehicleMotion(restored.body, motion)
  for (let i = 0; i < 20; i++) {
    const input = { throttle: 0, steer: 0, brake: false, parking: false }
    b.step(1 / 60, input)
    restored.step(1 / 60, input)
    p.step()
    q.step()
  }
  assert.ok(new THREE.Vector3().copy(b.body.translation()).distanceTo(restored.body.translation()) < 1e-6)
  assert.ok(restored.body.linvel().y < -5)
  b.dispose()
  restored.dispose()
  p.world.free()
  q.world.free()
}
console.log(
  `BUGGY LOAD PHYSICS OK: 4 headings × forward/reverse × steering, 120-step trajectory deviation ${maxDeviation.toFixed(6)} m / vertical ${maxVerticalDeviation.toFixed(6)} m; airborne fall preserved`,
)

// Actual previous 25-inch chassis suspension/ride pose, not just missing optional keys.
// The bigger model must reacquire support without deleting the old state or launching it.
{
  const legacySmall: BuggySave = {
    pos: [0, 0.51, 0],
    rotation: [0, 0, 0, 1],
    occupied: true,
    steering: 0.53,
    wheels: [0, 1, 2, 3].map((i) => ({ length: 0.1935, rotation: (i - 2) * 0.7 })),
  }
  assert.ok(validBuggySave(legacySmall))
  const p = await Physics.create()
  p.staticBox(0, -0.1, 0, 30, 0.1, 30, 0, { kind: 'terrain' })
  const b = buggyPhysics(p, ...legacySmall.pos, 0, legacySmall)
  b.setDriverPresent(true)
  assert.ok(Math.abs(b.body.translation().y - 0.51) < 1e-6, 'no silent teleport of old rigid-body pose')
  for (let i = 0; i < 4; i++) assert.deepEqual(b.wheelState(i), legacySmall.wheels![i])
  let peakUp = 0
  for (let i = 0; i < 180; i++) {
    b.step(1 / 60, { throttle: 0, steer: 0, brake: false, parking: true })
    p.step()
    peakUp = Math.max(peakUp, b.body.linvel().y)
  }
  assert.ok(peakUp < 2, 'old small tyres do not cause a load-time launch')
  assert.ok(b.body.translation().y > 0.55 && b.body.translation().y < 0.75)
  b.dispose()
  p.world.free()
}

X.scene = new THREE.Scene()
X.phys = await Physics.create()
X.world = new World(X.scene, X.phys)
X.interactables = []
X.props = []
X.actors = []
X.projectiles = []
X.doors = []
X.lifts = []
X.fxLights = []
createPlayer(0, 1, 58)
X.world.warm(1.5, 68, 1)
useGame.setState({
  screen: 'game',
  locked: true,
  paused: false,
  gameOver: false,
  menu: null,
  dialogue: null,
  terminal: null,
  shop: null,
  jobsOpen: false,
})
let synchronous = 0
const warm = X.world.warm.bind(X.world)
X.world.warm = (...args: Parameters<World['warm']>) => {
  synchronous++
  warm(...args)
}
const tick = (n: number, pump = true) => {
  for (let i = 0; i < n; i++) {
    if (pump) X.world.update(X.player.pos.x, X.player.pos.z, 1)
    stepBuggy(1 / 60)
    X.phys.step()
    syncBuggy()
  }
}
resetBuggy()
tick(180)
enterBuggy(currentBuggy()!)
Input.keys.add(G().settings.bindings.forward)
tick(150)
Input.keys.clear()
let b = currentBuggy()!
assert.ok(new THREE.Vector3().copy(b.physics.body.linvel()).length() > 10)
b.cameraMode = 'chase'
X.player.yaw = b.yaw() + Math.PI + 0.4
X.player.pitch = 0.18
const saved = saveBuggy()!,
  look = X.player.yaw
resetBuggy(saved)
b = currentBuggy()!
assert.ok(b.occupied && !X.player.col.isEnabled())
assert.equal(b.cameraMode, 'chase')
assert.ok(Math.abs(b.physics.body.mass() - BUGGY.mass - BUGGY.driverMass) < 0.01)
assert.ok(new THREE.Vector3().copy(b.physics.body.linvel()).distanceTo(new THREE.Vector3(...saved.velocity!)) < 1e-6)
assert.ok(new THREE.Vector3().copy(b.physics.body.angvel()).distanceTo(new THREE.Vector3(...saved.angularVelocity!)) < 1e-6)
assert.ok(Math.abs(X.player.yaw - look) < 1e-6 && X.player.pitch === 0.18)
assert.equal(synchronous, 1, 'occupied load is the only explicit synchronous boundary')
assert.equal(exitBuggy(b), false, 'restoration does not bypass the ordinary moving exit gate')
const held = b.current.clone()
let emergencyChunks = 0
const ensure = X.world.ensurePhysicsCoverage.bind(X.world)
X.world.ensurePhysicsCoverage = (...args) => {
  const count = ensure(...args)
  emergencyChunks += count
  return count
}
X.world.clearAll()
tick(120, false)
assert.ok(!b.suspended && b.physics.body.isEnabled(), 'active motion cannot be frozen for missing chunks')
assert.ok(b.current.distanceTo(held) > 1, 'clearing streaming data cannot anchor the moving chassis')
assert.ok(emergencyChunks > 0 && emergencyChunks <= 4, 'only immediately needed collision chunks are completed')
assert.ok(!vehicleHud()!.includes('ГОТОВИТСЯ МЕСТНОСТЬ'))
assert.ok(X.world.physicsCoverageReady(b.current.x, b.current.z, 2))
assert.equal(exitBuggy(b), false)
tick(100)
assert.ok(!b.suspended && b.physics.body.isEnabled())
assert.ok(b.current.distanceTo(held) > 1)
assert.equal(synchronous, 1, 'emergency footprint completion never loads the old whole 3x3 neighbourhood')
Input.keys.add(G().settings.bindings.jump)
tick(180)
Input.keys.clear()
assert.ok(new THREE.Vector3().copy(b.physics.body.linvel()).length() < 0.5)
const blockers = [-1, 1].map((side) => {
  const v = b.local(side * 1.35, 0.5, -0.4)
  return X.phys.staticBox(v.x, v.y, v.z, 0.7, 1, 2, b.yaw(), { kind: 'static' })
})
X.phys.step()
syncBuggy()
assert.equal(exitBuggy(b), false)
for (const col of blockers) X.phys.removeCollider(col)
X.phys.step()
syncBuggy()
assert.equal(exitBuggy(b), true)
assert.ok(X.player.col.isEnabled())
const parked = b.current.clone()
X.player.pos.set(1000, 1, 1000)
tick(1, false)
assert.ok(b.dormant && !b.physics.body.isEnabled())
X.world.clearAll()
X.player.pos.copy(parked).add(new THREE.Vector3(3, 1, 0))
tick(1, false)
assert.ok(b.suspended && !b.physics.body.isEnabled())
assert.equal(synchronous, 1)
// A dormant return may wait for the ordinary bounded chunk queue (including road geometry).
tick(300)
assert.ok(!b.suspended && b.physics.body.isEnabled())
assert.ok(b.current.distanceTo(parked) < 0.2)
enterBuggy(b)
X.world.clearAll()
X.player.dead = true
tick(1, false)
assert.ok(!b.occupied && X.player.col.isEnabled())
tick(100)
assert.ok(!b.suspended)
assert.ok(Math.abs(b.physics.body.mass() - BUGGY.mass) < 0.01)
X.player.dead = false
const legacy = { ...saved }
delete legacy.velocity
delete legacy.angularVelocity
delete legacy.steering
delete legacy.wheels
delete legacy.cameraMode
assert.ok(validBuggySave(legacy))
resetBuggy(legacy)
b = currentBuggy()!
assert.equal(b.cameraMode, 'cockpit')
assert.ok(b.occupied)
assert.ok(new THREE.Vector3().copy(b.physics.body.linvel()).length() < 1e-8)
for (const bad of [
  null,
  { ...saved, pos: [NaN, 0, 0] },
  { ...saved, pos: new Array(3) },
  { ...saved, rotation: [0, 0, 0, 0] },
  { ...saved, velocity: [81, 0, 0] },
  { ...saved, angularVelocity: [0, 21, 0] },
  { ...saved, steering: NaN },
  { ...saved, steering: 1 },
  { ...saved, wheels: [] },
  { ...saved, wheels: new Array(4) },
  { ...saved, wheels: [null, null, null, null] },
  { ...saved, wheels: saved.wheels!.map((w) => ({ ...w, rotation: Infinity })) },
])
  assert.equal(validBuggySave(bad), false)
resetBuggy({ ...saved, velocity: [NaN, 0, 0] })
assert.ok(saveBuggy()!.pos.every(Number.isFinite))
clearBuggy()
X.world.clearAll()
assert.ok(!X.interactables.some((i) => i.id === BUGGY.id))
assert.ok([...X.phys.owners.values()].every((o) => o.kind !== 'vehicle'))
assert.equal(X.scene.children.length, 0)
X.phys.world.free()
console.log(
  'BUGGY LOAD RUNTIME OK: moving seat/mass/look/camera, blocked exit, active streaming continuity, cold/dormant wait without warm, death/load compatibility and cleanup',
)
