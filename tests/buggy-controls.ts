import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Physics, RAPIER } from '../src/engine/physics'
import { BUGGY_LAYOUT as L } from '../src/engine/vehicles/buggy/config'
import { buggyPhysics } from '../src/engine/vehicles/buggy/physics'
import { X } from '../src/engine/ctx'
import { createPlayer } from '../src/engine/player/body'
import { useGame, G } from '../src/game/store'
import { Input } from '../src/engine/player/input'
import { EngineOnKey } from '../src/engine/engine-methods/on-key'
import {
  clearBuggy,
  currentBuggy,
  resetBuggy,
  saveBuggy,
  stepBuggy,
  syncBuggy,
  toggleVehicleCamera,
  vehicleCamera,
  vehicleHud,
} from '../src/engine/vehicles/buggy'
import { enterBuggy, exitBuggy } from '../src/engine/vehicles/buggy/access'

// Driver's right is forward × world-up, NOT world +X. Test four headings and reverse.
for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2])
  for (const reverse of [false, true])
    for (const steer of [-0.6, 0.6]) {
      const phys = await Physics.create()
      phys.staticBox(0, -0.1, 0, 100, 0.1, 100, 0, { kind: 'static' })
      const b = buggyPhysics(phys, 0, 0.9, 0, yaw)
      const tick = (n: number, throttle: number, steer = 0) => {
        for (let i = 0; i < n; i++) {
          b.step(1 / 60, { throttle, steer, brake: false, parking: throttle === 0 })
          phys.step()
        }
      }
      tick(120, 0)
      tick(90, reverse ? -1 : 1)
      const start = new THREE.Vector3().copy(b.body.translation())
      const forward = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw)
      const right = forward.clone().cross(new THREE.Vector3(0, 1, 0))
      tick(60, reverse ? -1 : 1, steer)
      const lateral = new THREE.Vector3().copy(b.body.translation()).sub(start).dot(right)
      const nose = new THREE.Vector3(0, 0, 1).applyQuaternion(new THREE.Quaternion().copy(b.body.rotation())).dot(right)
      assert.ok(
        lateral * Math.sign(steer) > 0.1,
        `руль относительно водителя: yaw=${yaw}, reverse=${reverse}, steer=${steer}, lateral=${lateral}`,
      )
      assert.ok(
        nose * Math.sign(steer) * (reverse ? -1 : 1) > 0.025,
        'при реверсе нос поворачивается в противоположную сторону без инверсии руля',
      )
      const inner = steer > 0 ? 0 : 1,
        outer = steer > 0 ? 1 : 0
      assert.ok(
        Math.abs(b.controller.wheelSteering(inner)!) > Math.abs(b.controller.wheelSteering(outer)!),
        'Ackermann: внутреннее колесо повёрнуто сильнее',
      )
      b.dispose()
      phys.world.free()
    }

// Runtime inputs, event routing, camera geometry/collision and backwards-compatible saves.
X.scene = new THREE.Scene()
X.phys = await Physics.create()
X.phys.staticBox(0, -0.1, 0, 200, 0.1, 200, 0, { kind: 'terrain' })
X.world = {
  physReady: () => true,
  warm: () => {},
  preparePhysics: () => true,
  preparePhysicsPath: () => true,
  cancelPhysicsPreparation: () => {},
  physicsCoverageReady: () => true,
} as unknown as typeof X.world
X.interactables = []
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
const tick = (n: number) => {
  for (let i = 0; i < n; i++) {
    stepBuggy(1 / 60)
    X.phys.step()
    syncBuggy()
  }
}
for (const control of ['keyboard', 'gamepad'])
  for (const side of [-1, 1]) {
    Input.keys.clear()
    Input.pad.mx = Input.pad.mz = 0
    resetBuggy()
    tick(120)
    enterBuggy(currentBuggy()!)
    Input.keys.add(G().settings.bindings.forward)
    tick(90)
    const b = currentBuggy()!,
      start = b.current.clone(),
      right = new THREE.Vector3(0, 0, 1).applyQuaternion(b.currentQ).cross(new THREE.Vector3(0, 1, 0))
    if (control === 'keyboard') Input.keys.add(G().settings.bindings[side < 0 ? 'left' : 'right'])
    else Input.pad.mx = side
    tick(60)
    assert.ok(b.current.clone().sub(start).dot(right) * side > 0.1, `${control}: левая/правая команда в runtime`)
  }
Input.keys.clear()
Input.pad.mx = Input.pad.mz = 0
resetBuggy()
tick(120)
let b = currentBuggy()!
enterBuggy(b)
let opened = ''
const engine = {
  openTab: (tab: string) => {
    opened = tab
  },
} as any
const key = (code: string, repeat = false) => EngineOnKey.call(engine, { code, repeat, preventDefault() {} } as KeyboardEvent)
const cam = new THREE.PerspectiveCamera(75, 1.6, 0.08, 1000)
vehicleCamera(cam, 1)
assert.ok(cam.position.distanceTo(b.local(L.driverX, L.eyeY, L.seatZ)) < 1e-6, 'из кабины — левая точка глаз нового водительского места')
assert.ok(L.driverX > 0, 'forward +Z means LEFT is +X; do not mirror the cockpit back to RHD')
assert.equal(b.model.steeringTilt.position.x, L.driverX)
const poseQ = b.currentQ.clone()
for (const heading of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
  b.currentQ.setFromAxisAngle(new THREE.Vector3(0, 1, 0), heading)
  b.prevQ.copy(b.currentQ)
  vehicleCamera(cam, 1)
  const left = new THREE.Vector3(0, 1, 0).cross(new THREE.Vector3(0, 0, 1).applyQuaternion(b.currentQ))
  assert.ok(cam.position.clone().sub(b.current).dot(left) > 0.39, 'actual camera is left of centre at every heading')
  const entry = X.interactables.find((i) => i.kind === 'vehicle')!.pos()
  assert.ok(entry.clone().sub(b.current).dot(left) > 0.9, 'boarding interaction follows LEFT side')
}
b.currentQ.copy(poseQ)
b.prevQ.copy(poseQ)
vehicleCamera(cam, 1)

const pos = b.current.clone(),
  q = b.currentQ.clone()
key(G().settings.bindings.vehicleCamera)
assert.equal(b.cameraMode, 'chase')
assert.equal(opened, '')
key(G().settings.bindings.vehicleCamera, true)
assert.equal(b.cameraMode, 'chase', 'автоповтор не переключает камеру туда-сюда')
vehicleCamera(cam, 1)
assert.ok(cam.position.distanceTo(b.current) > 4, 'третье лицо находится вне шасси')
const toCar = b.current
  .clone()
  .add(new THREE.Vector3(0, 0.7, 0))
  .sub(cam.position)
  .normalize()
assert.ok(cam.getWorldDirection(new THREE.Vector3()).dot(toCar) > 0.98, 'камера смотрит на машину, не назад')
assert.deepEqual(b.current.toArray(), pos.toArray())
assert.deepEqual(b.currentQ.toArray(), q.toArray())
assert.ok(vehicleHud()?.includes('вид: сзади'))
const wall = b.local(0, 1.2, -3)
const collider = X.phys.staticBox(wall.x, wall.y, wall.z, 2, 2, 0.2, 0, { kind: 'static' })
X.phys.step()
syncBuggy()
vehicleCamera(cam, 1)
assert.ok(cam.position.z > wall.z + 0.4, 'внешняя камера поджимается перед стеной')
assert.equal(
  X.phys.world.intersectionWithShape(
    cam.position,
    { x: 0, y: 0, z: 0, w: 1 },
    new RAPIER.Ball(0.24),
    undefined,
    undefined,
    undefined,
    b.physics.body,
    (c) => X.phys.owners.get(c.handle)?.kind !== 'player',
  ),
  null,
  'камера не внутри коллайдера',
)
cam.fov = 110
cam.aspect = 4
cam.updateProjectionMatrix()
vehicleCamera(cam, 1)
const nearRadius = Math.hypot(cam.near * Math.tan((110 * Math.PI) / 360) * cam.aspect, cam.near * Math.tan((110 * Math.PI) / 360), cam.near)
assert.equal(
  X.phys.world.intersectionWithShape(
    cam.position,
    { x: 0, y: 0, z: 0, w: 1 },
    new RAPIER.Ball(nearRadius),
    undefined,
    undefined,
    undefined,
    b.physics.body,
    (c) => X.phys.owners.get(c.handle)?.kind !== 'player',
  ),
  null,
  'near-plane защищён и при широком FOV/ultrawide',
)
cam.fov = 75
cam.aspect = 1.6
cam.updateProjectionMatrix()
X.phys.removeCollider(collider)
for (const pitch of [-1.5, 1.5]) {
  X.player.pitch = pitch
  vehicleCamera(cam, 1)
  assert.ok(cam.position.y > 0.25, 'свободный обзор не опускает камеру под грунт')
}
X.player.pitch = 0
const saved = saveBuggy()!
assert.equal(saved.cameraMode, 'chase')
resetBuggy(saved)
b = currentBuggy()!
assert.equal(b.cameraMode, 'chase')
assert.ok(b.occupied)
useGame.setState({ paused: true })
key(G().settings.bindings.vehicleCamera)
assert.equal(b.cameraMode, 'chase')
assert.equal(toggleVehicleCamera(), false)
useGame.setState({ paused: false, menu: 'settings' } as any)
assert.equal(toggleVehicleCamera(), false)
useGame.setState({ menu: null })
useGame.setState({ settings: { ...G().settings, bindings: { ...G().settings.bindings, vehicleCamera: 'KeyC' } } })
key('KeyC')
assert.equal(b.cameraMode, 'cockpit')
assert.equal(opened, '', 'переназначение камеры на C не открывает персонажа за рулём')
key('KeyC')
assert.equal(b.cameraMode, 'chase')
assert.ok(exitBuggy(b))
assert.ok(
  X.player.pos
    .clone()
    .sub(b.current)
    .dot(new THREE.Vector3(1, 0, 0).applyQuaternion(b.currentQ)) > 1,
  'default dismount is on driver LEFT',
)
assert.equal(toggleVehicleCamera(), false)
cam.position.set(5, 6, 7)
vehicleCamera(cam, 1)
assert.deepEqual(cam.position.toArray(), [5, 6, 7], 'после выхода камера снова принадлежит пешему контроллеру')
const aim = G().aimPart
key(G().settings.bindings.aimpart)
assert.notEqual(G().aimPart, aim, 'V пешком сохраняет выбор части тела')
const legacy = { ...saved }
delete legacy.cameraMode
resetBuggy(legacy)
assert.equal(currentBuggy()!.cameraMode, 'cockpit', 'старые сохранения без cameraMode загружаются')
clearBuggy()
X.phys.world.free()
console.log(
  'BUGGY CONTROLS OK: A/D и стик относительно водителя; 4 курса × вперёд/реверс; V/переназначение/пауза/сейв; камера/стена/грунт/выход',
)
