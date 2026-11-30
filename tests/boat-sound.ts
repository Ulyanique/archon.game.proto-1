import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { X } from '../src/engine/ctx'
import { Physics } from '../src/engine/physics'
import { createPlayer } from '../src/engine/player/body'
import { useGame, G } from '../src/game/store'
import { boatPhysics } from '../src/engine/vehicles/boat/physics'
import { resetBoat, currentBoat, clearBoat, stepBoat, syncBoat, renderBoat } from '../src/engine/vehicles/boat/runtime'
import { boatEngineSound } from '../src/engine/vehicles/boat/sound'
import { HARBORS, berth } from '../src/engine/harbor/layout'
import { BOAT } from '../src/engine/vehicles/boat/config'
import { AudioManager } from '../src/engine/audio/manager'
import { recordingContext } from './audio-runtime/context'

// Actual force reporting is passive: no new buoyancy/propulsion conditions.
for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
  const phys = await Physics.create()
  const b = boatPhysics(phys, 0, 0.2, 0, yaw, () => ({ level: 0, depth: 20, flowX: 0, flowZ: 0 }))
  for (const throttle of [-1, 0, 1]) {
    b.step(1 / 60, { throttle, steer: 0 })
    assert.equal(b.signals.throttle, throttle)
    assert.equal(b.signals.propellerWet, true)
    assert.ok(Math.abs(b.signals.thrust - throttle * BOAT.thrust * (throttle < 0 ? 0.45 : 1)) < 1e-6)
  }
  b.body.setTranslation({ x: 0, y: 5, z: 0 }, true)
  b.step(1 / 60, { throttle: 1, steer: 0 })
  assert.equal(b.signals.thrust, 0, 'no stale thrust after propeller emerges')
  assert.equal(b.signals.propellerWet, false)
  b.dispose()
  phys.world.free()
}
X.scene = new THREE.Scene()
X.phys = await Physics.create()
X.world = {
  warm: () => {},
  preparePhysics: () => true,
  physicsCoverageReady: () => true,
  cancelPhysicsPreparation: () => {},
} as unknown as typeof X.world
X.interactables = []
const a = berth(HARBORS[0])
createPlayer(a.x, a.y + 2, a.z)
useGame.setState({ screen: 'game', locked: true, paused: false, gameOver: false })
resetBoat({
  pos: [a.x, a.y, a.z],
  rotation: [0, Math.sin(Math.PI / 4), 0, Math.cos(Math.PI / 4)],
  occupied: true,
  moored: true,
  port: 0,
  cameraMode: 'chase',
})
const b = currentBoat()!
assert.equal(boatEngineSound(b), null, 'no uninitialised contact telemetry on load')
for (let i = 0; i < 180; i++) {
  stepBoat(1 / 60)
  X.phys.step()
  syncBoat()
}
renderBoat(1)
const idle = boatEngineSound(b)!
assert.ok(idle && idle.profile === 'outboard' && idle.frequency === 30)
assert.ok(new THREE.Vector3().copy(idle.position).distanceTo(b.local(0, 0.65, -2.56)) < 1e-4, 'source at actual outboard powerhead')
b.prev.x -= 2
renderBoat(0.5)
assert.ok(Math.abs(boatEngineSound(b)!.position.x - idle.position.x + 1) < 1e-4, 'motor source follows render interpolation')
b.prev.copy(b.current)
renderBoat(1)
b.moored = false
b.physics.step(1 / 60, { throttle: 1, steer: 0 })
const loaded = boatEngineSound(b)!
assert.ok(loaded.frequency > idle.frequency && loaded.gain > idle.gain)
const look = [X.player.yaw, X.player.pitch]
X.player.yaw += 0.7
X.player.pitch = 0.3
assert.deepEqual(boatEngineSound(b), loaded, 'looking around does not change motor load/position')
;[X.player.yaw, X.player.pitch] = look
b.physics.body.setLinvel({ x: 8, y: 0, z: 0 }, true)
b.physics.step(1 / 60, { throttle: 0, steer: 0 })
assert.equal(boatEngineSound(b)!.frequency, 30, 'drift/waves do not rev an idle engine')
b.physics.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
b.physics.step(1 / 60, { throttle: -1, steer: 0 })
assert.equal(boatEngineSound(b)!.frequency, loaded.frequency)
assert.ok(boatEngineSound(b)!.gain < loaded.gain, 'reverse applies the existing weaker thrust')
// Bow down: some hull samples remain wet while the stern propeller rises out.
b.physics.body.setRotation(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.4), true)
b.physics.step(1 / 60, { throttle: 1, steer: 0 })
assert.ok(b.physics.wet > 0 && !b.physics.signals.propellerWet)
assert.ok(boatEngineSound(b)!.frequency > loaded.frequency, 'unloaded propeller has a different sound target')
b.physics.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true)
b.physics.step(1 / 60, { throttle: 0, steer: 0 })
for (const state of [{ paused: true }, { locked: false }, { menu: 'inventory' as const }, { gameOver: true }]) {
  const old = G()
  useGame.setState(state)
  assert.equal(boatEngineSound(b), null)
  useGame.setState(old)
}
b.suspended = true
assert.equal(boatEngineSound(b), null)
b.suspended = false
X.player.dead = true
assert.equal(boatEngineSound(b), null)
X.player.dead = false
b.occupied = false
assert.equal(boatEngineSound(b), null)
b.occupied = true
b.current.y = -26
assert.equal(boatEngineSound(b), null, 'submerged powerhead is silent')
clearBoat()
X.phys.world.free()
assert.equal(boatEngineSound(null), null)

const trace = recordingContext(),
  audio = new AudioManager()
audio.ready = true
audio.ctx = trace.context
audio.sfxBus = trace.context.createGain()
const sample = { profile: 'outboard' as const, frequency: 95, gain: 0.06, position: { x: 0, y: 1, z: 2 } }
audio.vehicleEngine(sample)
const voice = audio.engineVoice!,
  creates = trace.calls.filter((c: any) => c[0] === 'create').length
assert.equal(voice.profile, 'outboard')
assert.equal(trace.calls.filter((c: any) => c[0] === 'periodic-wave').length, 1)
for (let i = 0; i < 600; i++) audio.vehicleEngine(sample)
assert.equal(trace.calls.filter((c: any) => c[0] === 'create').length, creates)
assert.equal(trace.calls.filter((c: any) => c[0] === 'periodic-wave').length, 1)
audio.vehicleEngine({ ...sample, profile: 'buggy' })
assert.notEqual(audio.engineVoice, voice, 'a different timbre must replace, not layer, the voice')
assert.equal(trace.calls.filter((c: any) => c[1] === 'stop').length, 2)
assert.equal(trace.calls.filter((c: any) => c[1] === 'disconnect').length, 6)
audio.vehicleEngine(sample)
assert.equal(trace.calls.filter((c: any) => c[1] === 'stop').length, 4)
audio.vehicleEngine(null, true)
voice.dispose()
assert.equal(trace.calls.filter((c: any) => c[1] === 'stop').length, 6)
assert.equal(trace.calls.filter((c: any) => c[1] === 'disconnect').length, 18)
console.log(
  'BOAT SOUND OK: actual thrust/reverse/immersion, no hull-speed revs, ventilation/flooding, gates, bounded outboard wave/reuse/profile switch/disposal',
)
