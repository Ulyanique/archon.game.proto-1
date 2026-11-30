import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { AudioManager } from '../src/engine/audio/manager'
import { recordingContext } from './audio-runtime/context'
import { X } from '../src/engine/ctx'
import { Physics } from '../src/engine/physics'
import { createPlayer } from '../src/engine/player/body'
import { useGame, G } from '../src/game/store'
import { resetBuggy, currentBuggy, clearBuggy } from '../src/engine/vehicles/buggy/runtime'
import { buggyEngineSound } from '../src/engine/vehicles/buggy/sound'
import { BUGGY } from '../src/engine/vehicles/buggy/config'

const trace = recordingContext(),
  c = trace.context,
  a = new AudioManager()
const sample = { frequency: 70, gain: 0.06, position: { x: 4, y: 2, z: -7 } }
a.vehicleEngine(sample)
assert.equal(a.engineVoice, undefined, 'no nodes/autoplay before audio unlock')
a.ready = true
a.ctx = c
a.sfxBus = c.createGain()
const created = () => trace.calls.filter((v: any) => v[0] === 'create' && v[1].split(':').length === 2).length
const stops = () => trace.calls.filter((v: any) => v[1] === 'stop').length
const disconnects = () => trace.calls.filter((v: any) => v[1] === 'disconnect').length
const n = created()
a.vehicleEngine(sample)
assert.equal(created() - n, 6, 'exactly two oscillators, two gains, one filter and one spatial panner')
const voice = a.engineVoice!
for (let i = 0; i < 600; i++) a.vehicleEngine({ ...sample, frequency: 30 + (i % 100) })
assert.equal(created() - n, 6, 'no new nodes per render')
assert.equal(a.engineVoice, voice)
a.vehicleEngine(null)
Object.assign(c, { currentTime: 12.6 })
a.vehicleEngine(null)
assert.equal(a.engineVoice, voice, 'short release avoids hard cut and retains one reusable graph')
a.vehicleEngine(sample)
assert.equal(a.engineVoice, voice, 'restart during release reuses the same graph')
a.vehicleEngine(null)
Object.assign(c, { currentTime: 12.81 })
a.vehicleEngine(null)
assert.equal(a.engineVoice, undefined)
assert.equal(stops(), 2)
assert.equal(disconnects(), 6)
voice.dispose()
assert.equal(stops(), 2, 'dispose is idempotent')
for (let i = 0; i < 4; i++) {
  a.vehicleEngine(sample)
  a.vehicleEngine(null, true)
  assert.equal(a.engineVoice, undefined)
}
assert.equal(stops(), 10, 'repeated reset releases both oscillators exactly once')
a.vol.sfx = 0
const quiet = created()
a.vehicleEngine(sample)
assert.equal(created(), quiet, 'muted effects allocate no engine graph')
a.vol.sfx = 0.8
a.vol.master = 0
a.vehicleEngine(sample)
assert.equal(created(), quiet)
a.vol.master = 0.8
Object.assign(c, { state: 'suspended' })
a.vehicleEngine(sample)
assert.equal(created(), quiet, 'suspended audio cannot create/restart sources')
Object.assign(c, { state: 'running' })
a.vehicleEngine(sample)
a.suspend(true)
assert.equal(a.engineVoice, undefined, 'visibility suspension releases the engine')
Object.assign(c, { state: 'running' })
a.vehicleEngine(sample)
a.titleAmbient(true)
assert.equal(a.engineVoice, undefined, 'title transition releases the engine')
a.vehicleEngine({ ...sample, frequency: NaN })
assert.equal(a.engineVoice, undefined)

// Real Rapier inputs: sound follows force demand, not a second render-time input read.
X.scene = new THREE.Scene()
X.phys = await Physics.create()
X.world = { warm: () => {}, cancelPhysicsPreparation: () => {} } as unknown as typeof X.world
X.interactables = []
createPlayer(0, 1, 58)
useGame.setState({ screen: 'game', locked: true, paused: false, gameOver: false })
resetBuggy({ pos: [0, 0.65, 0], rotation: [0, 0, 0, 1], occupied: true })
const b = currentBuggy()!
b.render(1)
const source = new THREE.Vector3().copy(buggyEngineSound(b)!.position)
assert.ok(source.distanceTo(b.local(0, 0.02, -1)) < 1e-6, 'source is at the rendered rear engine compartment')
b.prev.x -= 2
b.render(0.5)
assert.ok(Math.abs(buggyEngineSound(b)!.position.x - source.x + 1) < 1e-6, 'source follows chassis interpolation')
b.prev.copy(b.current)
b.render(1)
const step = (throttle: number, speed = 0, brake = false, parking = false) => {
  b.physics.body.setLinvel({ x: 0, y: 0, z: speed }, true)
  b.physics.step(1 / 60, { throttle, steer: 0, brake, parking })
}
step(0)
const idle = buggyEngineSound(b)!
step(1)
const loaded = buggyEngineSound(b)!
assert.ok(loaded.frequency > idle.frequency && loaded.gain > idle.gain)
assert.equal(b.physics.signals.drive, 1)
assert.ok(Math.abs(b.physics.controller.wheelEngineForce(2)! - BUGGY.driveForce / 2) < 1e-6)
step(-1)
assert.equal(buggyEngineSound(b)!.frequency, loaded.frequency, 'reverse demand is audible too')
step(-1, 4)
assert.equal(b.physics.signals.drive, 0, 'direction-change braking is not engine traction')
step(1, 0, true)
assert.equal(b.physics.signals.drive, 0)
step(1, 0, false, true)
assert.equal(b.physics.signals.drive, 0)
step(1, BUGGY.maxSpeed + 1)
assert.equal(b.physics.signals.drive, 0)
step(1)
const before = buggyEngineSound(b)!
X.player.yaw += 1
X.player.pitch = 0.4
assert.deepEqual(buggyEngineSound(b), before, 'camera look does not alter the engine source/pitch')
for (const field of ['occupied', 'dormant', 'suspended'] as const) {
  const original = b[field]
  b[field] = field !== 'occupied'
  assert.equal(buggyEngineSound(b), null, field)
  b[field] = original
}
X.player.dead = true
assert.equal(buggyEngineSound(b), null)
X.player.dead = false
for (const state of [
  { paused: true },
  { menu: 'inventory' as const },
  { jobsOpen: true },
  { locked: false },
  { gameOver: true },
  { screen: 'title' as const },
]) {
  const old = G()
  useGame.setState(state)
  assert.equal(buggyEngineSound(b), null)
  useGame.setState(old)
}
b.current.set(6500, -25, 0)
assert.equal(buggyEngineSound(b), null, 'flooded engine is silent')
clearBuggy()
X.phys.world.free()
assert.equal(buggyEngineSound(null), null)
console.log(
  'BUGGY SOUND OK: real force demand/idle/reverse/braking, independent look, gates, lazy six-node graph/reuse/release/reset/mute/suspend/title',
)
