import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { roarLevel, ROAR_RANGE, stormRoar } from '../src/engine/audio/ambience/storm-roar'
import { X } from '../src/engine/ctx'
import type { Engine } from '../src/engine/engine'
import { Physics } from '../src/engine/physics'
import { createPlayer } from '../src/engine/player/body'
import { Rescue } from '../src/engine/rescue'
import { Trail } from '../src/engine/rescue/trail'
import { rescueVehicle, uprightness, type RescuableVehicle } from '../src/engine/rescue/vehicle'
import { frontOfSlot } from '../src/engine/weather/front'
import { StormRuntime } from '../src/engine/weather/runtime'
import { TUTORIAL, tutorialProgress } from '../src/game/tutorial'
import { restartedTutorial, skippedTutorial } from '../src/game/tutorial/progress'
import { useGame } from '../src/game/store'
import { recordingContext } from './audio-runtime/context'

// ── след ──
const crumb = (x: number) => ({ x, y: 1, z: 0, yaw: x })
const trail = new Trail(3, 4)
for (const x of [0, 1, 2, 3, 6, 9, 12, 15]) trail.add(crumb(x))
assert.equal(trail.length, 4, 'след ограничен и не хранит соседние точки')
assert.equal(trail.back({ x: 15.5, y: 1, z: 0 }, 3, () => true)?.x, 12, 'ближние точки пропускаются')
assert.equal(trail.back({ x: 15.5, y: 1, z: 0 }, 3, ({ x }) => x < 10)?.x, 9, 'занятая точка пропускается')
assert.equal(trail.back({ x: 9, y: 1, z: 0 }, 3, () => true)?.x, 6, 'повторный вызов уводит дальше')
assert.equal(trail.back({ x: 6, y: 1, z: 0 }, 3, () => true), null)

// ── пешком ──
X.phys = await Physics.create()
X.scene = new THREE.Scene()
createPlayer(0, 1, 0)
X.phys.staticBox(0, -0.05, 0, 40, 0.05, 40, 0, { kind: 'static' })
useGame.setState({ screen: 'game', flags: { editor_level_preview: true } })
X.phys.world.step()
const engine = { combat: false, sceneRuntime: { spawn: { x: -7, y: 0, z: 2, yaw: 1, pitch: 0 } } } as unknown as Engine
const rescue = new Rescue()
const walk = (x: number, z: number, grounded = true) => {
  X.player.pos.set(x, 0.95, z)
  X.player.grounded = grounded
  rescue.track(1)
}
for (const x of [0, 4, 8, 12]) walk(x, 0)
walk(16, 0, false)
engine.combat = true
assert.match(rescue.use(engine), /В бою нельзя/)
assert.equal(X.player.pos.x, 16, 'отказ не двигает игрока')
engine.combat = false
const block = X.phys.staticBox(12, 1, 0, 0.6, 1, 0.6, 0, { kind: 'static' })
X.phys.world.step()
assert.match(rescue.use(engine), /назад/)
assert.equal(X.player.pos.x, 8, 'в воздухе точек нет, а занятое место пропущено')
assert.ok(Math.abs(X.player.pos.y - 0.95) < 0.02 && X.player.vel.length() === 0)
X.phys.world.removeCollider(block, false)
rescue.reset()
assert.match(rescue.use(engine), /в начало/)
assert.deepEqual([X.player.pos.x, X.player.pos.z], [-7, 2], 'без следа — к точке появления сцены')
X.player.dead = true
assert.match(rescue.use(engine), /нельзя/)
X.player.dead = false

// ── машина ──
const { RAPIER } = await import('../src/engine/physics')
const body = X.phys.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(5, 1, 5))
X.phys.world.createCollider(RAPIER.ColliderDesc.cuboid(0.9, 0.4, 1.6), body)
const car: RescuableVehicle = {
  physics: { body },
  current: new THREE.Vector3(5, 1, 5),
  prev: new THREE.Vector3(5, 1, 5),
  currentQ: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI),
  prevQ: new THREE.Quaternion(),
  yaw() { const f = new THREE.Vector3(0, 0, 1).applyQuaternion(this.currentQ); return Math.atan2(f.x, f.z) },
}
body.setLinvel({ x: 9, y: 0, z: 0 }, true)
const ruts = new Trail(5)
ruts.add({ x: -10, y: 1, z: 5, yaw: 0.5 })
assert.ok(uprightness(car) < -0.99)
assert.equal(rescueVehicle(car, ruts, 0.9), 'righted')
assert.ok(uprightness(car) > 0.999 && Math.abs(car.current.x - 5) < 1e-6 && body.linvel().x === 0, 'перевёрнутая встаёт на месте')
assert.equal(rescueVehicle(car, ruts, 0.9), 'back')
assert.ok(Math.abs(car.current.x + 10) < 1e-6 && Math.abs(car.yaw() - 0.5) < 1e-6 && Math.abs(body.translation().x + 10) < 1e-6)
assert.equal(rescueVehicle(car, ruts, 0.9), null, 'без следа машина остаётся на месте')

// ── обучение ──
const flags = { tut_move: true, tut_menu: true, quest_x: 3 }
assert.equal(skippedTutorial(flags).tut_move, true)
assert.equal((skippedTutorial(flags) as Record<string, unknown>).tut_done, true)
const again = restartedTutorial({ ...skippedTutorial(flags), ...Object.fromEntries(TUTORIAL.map((step) => [step.flag, true])) })
assert.deepEqual(again, { quest_x: 3 }, 'заново — без следов обучения, остальное цело')
assert.equal(tutorialProgress(again), 0)

// ── направление бури на слух ──
const front = frontOfSlot(4)!, storm = new StormRuntime()
const hit = front.start + front.approach / front.speed
storm.front = front
X.player.pos.set(front.x, 1, front.z)
const early = storm.bearing(hit - 1)!, late = storm.bearing(hit - 0.2)!
assert.ok(Math.abs(early.x + front.dirX) < 1e-9 && Math.abs(early.z + front.dirZ) < 1e-9, 'звук стоит с наветренной стороны')
assert.ok(early.meters > late.meters)
assert.ok(roarLevel(late, false).gain > roarLevel(early, false).gain && roarLevel(late, false).cutoff > roarLevel(early, false).cutoff, 'ближе — громче и резче')
assert.ok(roarLevel(late, true).gain < roarLevel(late, false).gain * 0.4, 'за стенами глухо')
assert.equal(roarLevel({ ...late, meters: ROAR_RANGE }, false).gain, 0)
assert.equal(roarLevel(null, false).gain, 0)
storm.front = null
assert.equal(storm.bearing(hit), null)
const { context } = recordingContext(), clock = context as unknown as { currentTime: number }
const voice = stormRoar(context as unknown as AudioContext, {} as AudioNode, {} as AudioBuffer), ear = { x: 0, y: 0, z: 0 }
assert.equal(voice.update({ gain: 0.1, cutoff: 300 }, late, ear), true)
assert.equal(voice.update({ gain: 0, cutoff: 90 }, null, ear), true, 'сначала затухает')
clock.currentTime += 7
assert.equal(voice.update({ gain: 0, cutoff: 90 }, null, ear), false, 'умолкший голос можно освободить')
voice.dispose()
X.phys.world.free()
console.log('RESCUE OK: след, пешком, машина, пропуск обучения, направление бури')
