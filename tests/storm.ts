import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { X } from '../src/engine/ctx'
import { Physics } from '../src/engine/physics'
import { createPlayer } from '../src/engine/player/body'
import { heightAt } from '../src/engine/terrain'
import { cachesNear } from '../src/engine/weather/caches'
import { activeFront, cacheInCell, CACHE_CELL, forecast, frontOfSlot, frontStrength, REACH, sideOf, SLOT_HOURS, toFront, type StormFront } from '../src/engine/weather/front'
import { findShelter } from '../src/engine/weather/shelter'
import { calmWeather, stormCover, weather, windPace } from '../src/engine/weather/state'
import { clearStormView, stormView } from '../src/engine/weather/view'
import { stormWallMaterial, StormWall } from '../src/engine/weather/wall'
import { Atmosphere } from '../src/engine/world/atmosphere'

// ── маршрут ──
const fronts = Array.from({ length: 200 }, (_, i) => frontOfSlot(i))
const storms = fronts.filter((front): front is StormFront => !!front)
assert.ok(storms.length > 140 && storms.length < 190, `бури бывают, но не каждый раз: ${storms.length}`)
assert.ok(storms.filter((front) => front.hot).length > 10)
for (const front of storms) {
  assert.ok(front.start >= front.id * SLOT_HOURS && front.end <= (front.id + 1) * SLOT_HOURS, 'бури не накладываются')
  assert.ok(Math.abs(Math.hypot(front.dirX, front.dirZ) - 1) < 1e-9 && front.dirX > 0.6, 'идут с запада')
  assert.equal(frontStrength(front, front.start - 0.01, front.x, front.z), 0)
  assert.equal(frontStrength(front, front.start, front.x, front.z), 0, 'начинается далеко')
  assert.ok(front.approach >= REACH && front.x - front.dirX * front.approach < -1500, 'старт западнее посёлка')
  // Ни в одной точке пути сила не включается рывком, даже у самой линии старта.
  for (const back of [0, 200, front.length / 2, front.length]) {
    const x = front.x - front.dirX * (front.approach + back), z = front.z - front.dirZ * (front.approach + back)
    assert.ok(frontStrength(front, front.start + 1 / 80, x, z) < 0.05)
    if (back) assert.equal(forecast(front, front.start + 0.1, x, z).phase, 'none', 'за линией старта бури нет')
  }
}
assert.equal(frontOfSlot(-1), null)
const first = frontOfSlot(0)!
assert.ok(first.start > 12, 'новая игра начинается в 9:30 без бури')
assert.equal(activeFront(9.5), null)
const hit = first.start + first.approach / first.speed
assert.equal(activeFront(hit), first)
assert.ok(frontStrength(first, hit + 0.4, first.x, first.z) > 0.55, 'в середине пути буря сильная')
const before = forecast(first, hit - 1, first.x, first.z)
assert.equal(before.phase, 'coming')
assert.ok(Math.abs(before.hours - 1) < 1e-6 && Math.abs(before.meters - first.speed) < 1e-6, 'прогноз точный')
assert.equal(forecast(first, hit + 0.1, first.x, first.z).phase, 'inside')
assert.equal(forecast(first, hit + first.length / first.speed + 0.1, first.x, first.z).phase, 'passed')
assert.equal(forecast(first, hit, first.x - first.dirZ * 9000, first.z + first.dirX * 9000).phase, 'none', 'сбоку бури нет')
const { along } = toFront(first, hit, first.x + first.dirX * 100, first.z + first.dirZ * 100)
assert.ok(Math.abs(along - 100) < 1e-6)
// Непрерывность: за секунду реального времени сила не прыгает.
for (let time = first.start, last = 0; time < first.end; time += 1 / 80) { const force = frontStrength(first, time, first.x, first.z); assert.ok(Math.abs(force - last) < 0.12); last = force }
assert.equal(sideOf(1, 0), 'запада'); assert.equal(sideOf(0, 1), 'севера'); assert.equal(sideOf(0.7, -0.7), 'юго-запада')

// ── тайники ──
const cells = Array.from({ length: 41 * 41 }, (_, n) => [Math.floor(first.x / CACHE_CELL) + (n % 41) - 20, Math.floor(first.z / CACHE_CELL) + Math.floor(n / 41) - 20])
const open = (time: number) => cells.map(([i, j]) => cacheInCell(first, time, i, j)).filter((item) => !!item)
assert.equal(open(first.start).length, 0, 'до бури тайников нет')
assert.ok(open(first.end).length > 10, `после бури есть что искать: ${open(first.end).length}`)
assert.equal(new Set(open(first.end).map((item) => item!.id)).size, open(first.end).length)
assert.equal(open(first.end + 60).length, 0, 'песок снова заносит')
const wide = cachesNear(first.end, first.x, first.z, 1200)
assert.ok(wide.length > 0 && wide.every((item) => Math.hypot(item.x - first.x, item.z - first.z) <= 1200))
assert.deepEqual(cachesNear(first.end, first.x, first.z, 1200), wide, 'после загрузки те же места')

// ── ветер и мгла ──
calmWeather()
assert.equal(stormCover(), 0); assert.equal(windPace(-1, 0), 1)
Object.assign(weather, { storm: 1, exposure: 1, dirX: 1, dirZ: 0 })
assert.ok(windPace(-1, 0) < 0.7 && windPace(1, 0) > 1 && Math.abs(windPace(0, 1) - 1) < 1e-9)
assert.equal(stormCover(), 1)
weather.exposure = 0
assert.equal(windPace(-1, 0), 1, 'в укрытии ветер не держит')
calmWeather()

// ── укрытие ──
X.phys = await Physics.create()
createPlayer(0, 1, 0)
const shield = (x: number, y: number, z: number, hx: number, hy: number, hz: number) => X.phys.staticBox(x, y, z, hx, hy, hz, 0, { kind: 'static' })
X.phys.world.step()
assert.equal(findShelter(false, 1, 0), 'open')
assert.equal(findShelter(true, 1, 0), 'roof')
const rock = shield(-3, 1, 0, 0.6, 2, 2)
X.phys.world.step()
assert.equal(findShelter(false, 1, 0), 'lee', 'скала с наветренной стороны')
assert.equal(findShelter(false, -1, 0), 'open', 'с подветренной не помогает')
X.phys.world.removeCollider(rock, false)
shield(0, 5, 0, 3, 0.1, 3)
X.phys.world.step()
assert.equal(findShelter(false, 1, 0), 'roof')

// ── вид ──
const scene = new THREE.Scene(), atmosphere = new Atmosphere(scene, 0), eye = new THREE.Vector3()
atmosphere.update(eye, 12, 0, 10)
const clear = atmosphere.fog.density, sun = atmosphere.sun.intensity
for (let i = 0; i < 200; i++) { clearStormView(atmosphere); atmosphere.update(eye, 12, 0, 0.1); stormView(atmosphere, 1, false) }
assert.ok(atmosphere.fog.density > clear + 0.02 && atmosphere.fog.density < clear + 0.03, 'плотность не накапливается от кадра к кадру')
assert.ok(atmosphere.sun.intensity < sun * 0.4)
clearStormView(atmosphere); atmosphere.update(eye, 12, 0, 0.1)
assert.ok(Math.abs(atmosphere.fog.density - clear) < 1e-4 && Math.abs(atmosphere.sun.intensity - sun) < 1e-6, 'после бури вид возвращается')
const wall = new StormWall(scene), mesh = scene.getObjectByName('weather:storm-wall')!
wall.update(first, hit, 10, 0, atmosphere)
assert.ok(mesh.visible)
assert.ok(new THREE.Vector3(1, 0, 0).applyEuler(mesh.rotation).distanceTo(new THREE.Vector3(first.dirX, 0, first.dirZ)) < 1e-6, 'стена развёрнута по ходу')
assert.ok(Math.hypot(mesh.position.x - first.x, mesh.position.z - first.z) < 1e-6)
const high = frontOfSlot(28)!, ground = (mesh as THREE.Mesh).geometry.getAttribute('ground')
wall.update(high, high.start + high.approach / high.speed, 10, 0, atmosphere)
assert.ok(Math.abs(ground.getX(ground.count - 1 - 32) - heightAt(high.x, high.z)) < 2, 'стена стоит на рельефе, а не на нулевой высоте')
wall.update(null, hit, 10, 0, atmosphere); assert.equal(mesh.visible, false)
wall.dispose(); assert.equal(stormWallMaterial(), stormWallMaterial())
X.phys.world.free()
console.log(`STORM OK: ${storms.length} бурь на 200 окон, прогноз, укрытия, тайники (${wide.length} в километре), вид без накопления`)
