import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { X } from '../src/engine/ctx'
import { Physics } from '../src/engine/physics'
import { LEASH, PhotoRig } from '../src/engine/photo/rig'
import { photo, usePhoto } from '../src/engine/photo/state'
import { createPlayer } from '../src/engine/player/body'
import { Input } from '../src/engine/player/input'
import { WorldRenderPipeline } from '../src/engine/render-pipeline'
import { worldPaused } from '../src/game/session'
import { G, useGame } from '../src/game/store'

X.phys = await Physics.create()
X.scene = new THREE.Scene()
X.camera = new THREE.PerspectiveCamera(75, 1.6, 0.08, 6500)
X.camera.position.set(0, 1.6, 0)
createPlayer(0, 0.95, 0)
X.phys.staticBox(0, -0.05, 0, 60, 0.05, 60, 0, { kind: 'static' })
X.phys.staticBox(0, 2, -4, 6, 2, 0.1, 0, { kind: 'static' })
X.phys.world.step()
useGame.setState({ screen: 'game', paused: true, locked: false })

const rig = new PhotoRig(), camera = X.camera
const fly = (seconds: number, ...keys: string[]) => {
  Input.keys.clear()
  for (const key of keys) Input.keys.add(key)
  for (let i = 0; i < seconds * 60; i++) rig.place(camera, 1 / 60)
  Input.keys.clear()
}
rig.place(camera, 1)
assert.deepEqual(camera.position.toArray(), [0, 1.6, 0], 'выключенный режим не трогает камеру игрока')
rig.start()
assert.ok(photo().on && worldPaused(G()), 'мир остаётся на паузе')
const body = X.player.pos.clone()
fly(3, 'KeyW')
assert.ok(camera.position.z < -3 && camera.position.z > -3.75, `стена не пропускает: ${camera.position.z.toFixed(2)}`)
fly(2, 'KeyW', 'KeyQ')
assert.ok(camera.position.y > 0.2 && camera.position.y < 0.5, 'в пол не проваливается')
fly(20, 'ShiftLeft', 'KeyS')
assert.ok(Math.abs(camera.position.distanceTo(new THREE.Vector3(0, 1.6, 0)) - LEASH) < 0.05, 'поводок держит')
assert.ok(X.player.pos.equals(body), 'игрок стоит на месте')
rig.look(0, 99999)
fly(0.1)
assert.ok(camera.rotation.x < Math.PI / 2, 'камера не переворачивается через верх')
usePhoto.setState({ fov: 30, roll: 10 })
fly(0.1)
assert.equal(camera.fov, 30)
assert.ok(Math.abs(camera.rotation.z - Math.PI / 18) < 1e-6)

// ── резкость и снимок ──
camera.position.set(0, 1.6, 0); camera.rotation.set(0, 0, 0); camera.updateMatrixWorld(true)
rig.focusAt(0, 0)
assert.ok(Math.abs(photo().focus - 3.9) < 0.11, 'резкость на стене')
let shots = 0
const canvas = { toBlob(done: (blob: null) => void) { shots++; done(null) } } as unknown as HTMLCanvasElement
rig.finish(canvas)
assert.equal(shots, 0)
rig.shoot(() => {})
rig.finish(canvas); rig.finish(canvas)
assert.equal(shots, 1, 'один запрос — один снимок')
rig.stop()
assert.equal(photo().on, false)

// ── конвейер ──
const renderer = { extensions: { has: () => true }, capabilities: { maxSamples: 4 }, getPixelRatio: () => 1, render() {} } as unknown as THREE.WebGLRenderer
const pipeline = new WorldRenderPipeline(renderer, X.scene, camera), names = () => pipeline.composer?.passes.map((pass) => pass.constructor.name)
pipeline.configure('low')
pipeline.setFocus(5, 1)
assert.equal(pipeline.composer, undefined, 'на низком качестве размытия нет и сбоя нет')
pipeline.configure('medium')
const usual = names()
pipeline.setFocus(5, 0)
assert.deepEqual(names(), usual, 'обычный кадр без лишнего прохода')
pipeline.setFocus(5, 0.5); pipeline.setFocus(7, 0.6)
assert.deepEqual(names(), ['RenderPass', 'ContactAOPass', 'FocusPass', 'FinishPass', 'SMAAPass'])
pipeline.setFocus(5, 0)
assert.deepEqual(names(), usual)
pipeline.setFocus(5, 1); pipeline.configure('high')
assert.deepEqual(names(), usual, 'смена качества не тянет старую глубину')
pipeline.setFocus(5, 1); pipeline.dispose()
X.phys.world.free()
console.log('PHOTO OK: пауза, стены, поводок, резкость, снимок, проход только по требованию')
