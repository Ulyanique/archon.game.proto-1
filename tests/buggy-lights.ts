import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Physics } from '../src/engine/physics'
import { X } from '../src/engine/ctx'
import { createPlayer } from '../src/engine/player/body'
import { G, useGame } from '../src/game/store'
import { Engine } from '../src/engine/engine'
import { Input } from '../src/engine/player/input'
import { buggyModel } from '../src/engine/vehicles/buggy/model'
import { buggyPhysics } from '../src/engine/vehicles/buggy/physics'
import { BUGGY } from '../src/engine/vehicles/buggy/config'
import { validBuggySave } from '../src/engine/vehicles/buggy/save'
import {
  clearBuggy,
  currentBuggy,
  resetBuggy,
  stepBuggy,
  syncBuggy,
  saveBuggy,
  vehicleHud,
  toggleBuggyLights,
} from '../src/engine/vehicles/buggy'
import { enterBuggy, exitBuggy } from '../src/engine/vehicles/buggy/access'

// Signals are derived from the SAME demand that applies wheel service brakes.
for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2])
  for (const speed of [-4, 0, 4])
    for (const throttle of [-1, 0, 1])
      for (const brake of [false, true]) {
        const p = await Physics.create(),
          b = buggyPhysics(p, 0, 4, 0, yaw)
        b.body.setLinvel({ x: Math.sin(yaw) * speed, y: 0, z: Math.cos(yaw) * speed }, true)
        b.step(1 / 60, { throttle, steer: 0, brake, parking: false })
        const changing = (throttle < 0 && speed > 1) || (throttle > 0 && speed < -1),
          expectedBrake = brake || changing
        assert.equal(b.signals.braking, expectedBrake)
        assert.equal(b.signals.reverse, throttle < 0 && !changing && !brake)
        assert.ok(Math.abs(b.controller.wheelBrake(0)! - (expectedBrake ? BUGGY.serviceBrake : throttle === 0 ? 1.4 : 0)) < 1e-5)
        b.step(1 / 60, { throttle: 0, steer: 0, brake: true, parking: true })
        assert.ok(!b.signals.braking && !b.signals.reverse, 'parked unoccupied car is not constantly braking/reversing')
        b.dispose()
        p.world.free()
      }
const m = buggyModel(),
  other = buggyModel(),
  l = m.lighting
let disposed = 0
for (const mat of [l.front, l.rear, l.reverse]) mat.addEventListener('dispose', () => disposed++)
l.update({ powered: true, headlights: true, braking: false, reverse: false })
assert.ok(l.beam.visible && l.beam.intensity === 1600 && l.front.emissiveIntensity > 0)
assert.equal(l.rear.emissiveIntensity, 0.3)
assert.equal(l.reverse.emissiveIntensity, 0)
assert.equal(l.beams.length, 2, 'one physical emitter per visible headlamp')
assert.ok(l.beams.every((b) => b.castShadow && b.map === l.pattern))
assert.deepEqual(
  l.beams.map((b) => b.position.toArray()),
  [
    [-0.59, 0.365, 1.655],
    [0.59, 0.365, 1.655],
  ],
)
assert.ok(l.front.emissiveIntensity <= 1, 'diffuser does not erase the optics with daytime white clipping')
assert.ok(l.beam.castShadow)
assert.deepEqual(l.beam.shadow.mapSize.toArray(), [512, 512])
assert.equal(other.lighting.front.emissiveIntensity, 0, 'one vehicle never changes shared world / other vehicle materials')
for (const powered of [true, false])
  for (const headlights of [true, false])
    for (const braking of [true, false])
      for (const reverse of [true, false]) {
        l.update({ powered, headlights, braking, reverse })
        assert.equal(l.beam.visible, powered && headlights)
        assert.equal(l.rear.emissiveIntensity, powered && braking ? 3 : powered && headlights ? 0.3 : 0)
        assert.equal(l.reverse.emissiveIntensity, powered && reverse ? 2 : 0)
      }
// Both actual shadow maps and the shared cookie must be released, once.
let shadowDisposed = 0,
  cookieDisposed = 0
l.pattern.addEventListener('dispose', () => cookieDisposed++)
for (const beam of l.beams) {
  beam.shadow.map = new THREE.WebGLRenderTarget(512, 512)
  beam.shadow.map.addEventListener('dispose', () => shadowDisposed++)
}
const pixels = l.pattern.image.data as Uint8Array,
  width = l.pattern.image.width
const sample = (x: number, y: number) => pixels[(y * width + x) * 4]
assert.equal(sample(64, 110), 0, 'cutoff suppresses above-axis light')
assert.ok(sample(64, 55) > sample(64, 20), 'hotspot extends ahead, not directly under the bumper')
assert.ok(sample(64, 55) > sample(0, 55), 'bounded horizontal falloff')
m.dispose()
l.dispose()
assert.equal(shadowDisposed, 2)
assert.equal(cookieDisposed, 1)
assert.ok(l.beams.every((b) => !b.parent && !b.target.parent))
assert.equal(disposed, 3)
assert.equal(l.beam.parent, null)
assert.equal(l.beam.target.parent, null)
other.dispose()

X.scene = new THREE.Scene()
X.phys = await Physics.create()
X.interactables = []
X.phys.staticBox(0, -0.1, 0, 200, 0.1, 200, 0, { kind: 'terrain' })
X.world = {
  preparePhysics: () => true,
  preparePhysicsPath: () => true,
  cancelPhysicsPreparation: () => {},
  physicsCoverageReady: () => true,
  warm: () => {},
  lampsNear: () => [],
} as unknown as typeof X.world
createPlayer(0, 1, 58)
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
const engine = new Engine()
engine.isIndoor = () => false
engine.flash = new THREE.SpotLight()
engine.lamps = Array.from({ length: 8 }, () => new THREE.PointLight())
let opened = ''
engine.openTab = (tab) => {
  opened = tab
}
const key = (code: string, repeat = false) => {
  engine.onKey({ code, repeat, preventDefault() {} } as KeyboardEvent)
  Input.keys.delete(code)
}
resetBuggy()
for (let i = 0; i < 150; i++) {
  stepBuggy(1 / 60)
  X.phys.step()
  syncBuggy()
}
let b = currentBuggy()!
enterBuggy(b)
X.player.flash = true
key(G().settings.bindings.flash)
b.render(1)
assert.ok(b.headlights)
assert.ok(X.player.flash, 'vehicle lamp does not rewrite the handheld preference')
engine.updateLights(1)
assert.equal(engine.flash.intensity, 0, 'no camera-attached handheld beam while driving buggy')
assert.ok(vehicleHud()!.includes('фары: ВКЛ'))
for (const changes of [{ paused: true }, { paused: false, menu: 'settings' }, { menu: null, locked: false }]) {
  useGame.setState(changes as any)
  key(G().settings.bindings.flash)
  assert.ok(b.headlights)
}
useGame.setState({ paused: false, menu: null, locked: true })
key(G().settings.bindings.flash, true)
assert.ok(b.headlights, 'key repeat cannot strobe lamps')
useGame.setState({ settings: { ...G().settings, bindings: { ...G().settings.bindings, flash: 'KeyC' } } })
key('KeyC')
assert.ok(!b.headlights)
assert.equal(opened, '', 'rebound menu key operates lamps while seated')
key('KeyC')
assert.ok(b.headlights)
const beam = b.model.lighting.beam
for (const alpha of [0, 0.3, 1]) {
  b.prevQ.setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.2)
  b.currentQ.setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.8)
  b.render(alpha)
  const direction = beam.target.getWorldPosition(new THREE.Vector3()).sub(beam.getWorldPosition(new THREE.Vector3())).normalize()
  X.player.yaw += 1
  X.player.pitch = 0.4
  b.render(alpha)
  assert.ok(
    beam.target.getWorldPosition(new THREE.Vector3()).sub(beam.getWorldPosition(new THREE.Vector3())).normalize().distanceTo(direction) <
      1e-8,
  )
  assert.ok(new THREE.Vector3(0, 0, 1).applyQuaternion(b.model.group.quaternion).dot(direction) > 0.99)
}
// Restore the real body pose after an interpolation-only render fixture.
b.currentQ.copy(b.physics.body.rotation())
b.prevQ.copy(b.currentQ)
const save = saveBuggy()!
assert.ok(validBuggySave(save))
resetBuggy(save)
b = currentBuggy()!
assert.ok(b.headlights && b.occupied)
assert.equal(validBuggySave({ ...save, headlights: 'yes' }), false)
const legacy = { ...save }
delete legacy.headlights
resetBuggy(legacy)
b = currentBuggy()!
assert.equal(b.headlights, false)
key('KeyC')
b.render(1)
b.dormant = true
b.render(1)
assert.equal(b.model.lighting.beam.visible, false)
b.dormant = false
b.render(1)
assert.equal(b.model.lighting.beam.visible, true)
// A drowned headlamp is off, but the saved switch preference is not lost.
b.current.set(6500, -25, 0)
b.prev.copy(b.current)
b.render(1)
assert.ok(b.headlights && !b.model.lighting.beam.visible)
assert.ok(vehicleHud()!.includes('НЕДОСТУПНЫ'))
b.current.copy(b.physics.body.translation())
b.prev.copy(b.current)
assert.ok(exitBuggy(b))
engine.updateLights(1)
assert.equal(engine.flash.intensity, 120)
assert.equal(toggleBuggyLights(), false)
useGame.setState({ settings: { ...G().settings, bindings: { ...G().settings.bindings, flash: 'KeyL' } } })
key('KeyL')
assert.equal(X.player.flash, false, 'on foot L is still the handheld flashlight')
clearBuggy()
assert.equal(X.scene.children.length, 0)
assert.ok([...X.phys.owners.values()].every((o) => o.kind !== 'vehicle'))
X.phys.world.free()
console.log(
  'BUGGY LIGHTS OK: actual tyre demand × 4 headings, brake/reverse/coasting, isolated materials and cleanup, L/rebind/UI/repeat, camera independence, load/legacy/dormant/submerged, handheld restored on foot',
)
