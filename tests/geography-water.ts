import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import {
  coastX,
  habitable,
  REGION_START,
  RIVER_MOUTH,
  riverLevel,
  riverWidth,
  riverZ,
  SEA_LEVEL,
} from '../src/engine/geography/region'
import { heightAt, siteForCell } from '../src/engine/terrain'
import { waterAt } from '../src/engine/water/column'
import { waterGeometry } from '../src/engine/water/geometry'
import { breathe, MAX_AIR } from '../src/engine/water/swimming'
import { X } from '../src/engine/ctx'
import { Physics } from '../src/engine/physics'
import { World } from '../src/engine/world/streaming'
import { createPlayer } from '../src/engine/player/body'
import { stepPlayer } from '../src/engine/player/movement'
import { Input } from '../src/engine/player/input'
import { useGame } from '../src/game/store'
import { damagePlayer } from '../src/engine/combat/damage'
import { waterView } from '../src/engine/water/view'
import { Atmosphere } from '../src/engine/world/atmosphere'

assert.equal(waterAt(0, 58), null)
assert.equal(waterGeometry(0, 0), null)
assert.equal(heightAt(0, 0), 0, 'старт остаётся пустыней')
for (let x = 2830; x < RIVER_MOUTH; x += 8) {
  const w = waterAt(x, riverZ(x))
  assert.ok(w && w.depth > 1.9, `непрерывное русло ${x}`)
  assert.ok(w.flowX > 0 && riverLevel(x + 1) <= w.level, 'течение вниз по водной поверхности')
  assert.ok(heightAt(x, riverZ(x) + riverWidth(x) + 110) > w.level, 'каньон имеет берега выше воды')
}
assert.ok(Math.abs(RIVER_MOUTH - coastX(riverZ(RIVER_MOUTH))) < 1e-6)
assert.ok(Math.abs(riverLevel(RIVER_MOUTH) - SEA_LEVEL) < 1e-8)
const mountain = heightAt(3400, -650),
  floor = heightAt(3400, riverZ(3400))
assert.ok(mountain - floor > 200, 'горный хребет, а не плоский шум')
assert.ok(waterAt(11000, 100)?.depth! > 1000, 'глубоководный бассейн с настоящим дном')
for (let ci = 6; ci <= 30; ci++)
  for (let cj = -6; cj <= 6; cj++) {
    const site = siteForCell(ci, cj)
    if (site) assert.equal(habitable(site.x, site.z, site.r + 60), true, 'поселение не затоплено')
  }
assert.equal(waterGeometry(11008, 64)!.positions.length, 18, 'вдали от берега достаточно двух треугольников')
for (const [cx, cz] of [
  [3392, 448],
  [3392, 512],
  [6144, 0],
  [6208, 0],
  [6272, 0],
]) {
  const d = waterGeometry(cx, cz)
  if (!d) continue
  assert.ok(d.positions.every(Number.isFinite))
  for (let i = 0; i < d.positions.length; i += 9) {
    const v = d.positions
    assert.ok(
      (v[i + 5] - v[i + 2]) * (v[i + 6] - v[i]) - (v[i + 3] - v[i]) * (v[i + 8] - v[i + 2]) > 0,
      'береговая обрезка без вырожденных/обратных граней',
    )
  }
}
const seaX = Math.floor((coastX(0) + 200) / 64) * 64
const mesh = waterGeometry(seaX, 0)!,
  neighbor = waterGeometry(seaX + 64, 0)!
assert.ok(mesh.positions.length > 0 && mesh.positions.length <= 16 * 16 * 6 * 3)
const edge = (d: typeof mesh, x: number) =>
  Array.from({ length: d.positions.length / 3 }, (_, i) => [
    d.positions[i * 3],
    d.positions[i * 3 + 1],
    d.positions[i * 3 + 2],
  ])
    .filter((p) => Math.abs(p[0] - x) < 1e-6)
    .map((p) => p.slice(1).join(','))
    .sort()
assert.deepEqual([...new Set(edge(mesh, 64))], [...new Set(edge(neighbor, 0))], 'шов воды на границе чанков')
const riverMesh = waterGeometry(3392, 448)!,
  riverNeighbor = waterGeometry(3456, 448)!
assert.deepEqual(
  [...new Set(edge(riverMesh, 64))],
  [...new Set(edge(riverNeighbor, 0))],
  'наклонная река без шва между чанками',
)
for (let i = 0; i < mesh.positions.length; i += 9) {
  const v = mesh.positions
  assert.ok(
    (v[i + 5] - v[i + 2]) * (v[i + 6] - v[i]) - (v[i + 3] - v[i]) * (v[i + 8] - v[i + 2]) > 0,
    'нормали воды вверх',
  )
}

X.scene = new THREE.Scene()
X.phys = await Physics.create()
X.world = new World(X.scene, X.phys)
X.now = 0
X.props = []
X.actors = []
X.interactables = []
X.noises = []
X.fxLights = []
X.fxMeshes = []
X.propMods = {}
X.ctrl = X.phys.world.createCharacterController(0.02)
X.ctrl.setUp({ x: 0, y: 1, z: 0 })
X.ctrl.enableAutostep(0.42, 0.2, false)
X.ctrl.enableSnapToGround(0.3)
const x = 3400,
  z = riverZ(x) + riverWidth(x) + 6,
  level = riverLevel(x)
X.world.warm(x, z, 1)
// warm() готовит физику и террейн; вода и остальной визуал достраивает стриминг.
for (let i = 0; i < 4000; i++) {
  X.world.update(x, z, Infinity)
  let done = true
  for (let j = -1; j <= 1; j++)
    for (let k = -1; k <= 1; k++) {
      const c = X.world.chunks.get(`${Math.floor(x / 64) + k},${Math.floor(z / 64) + j}`)
      if (c && !c.rendered) done = false
    }
  if (done) break
}
X.phys.step()
const bottomHit = X.phys.raycast(new THREE.Vector3(x, level + 2, riverZ(x)), new THREE.Vector3(0, -1, 0), 10)
assert.ok(bottomHit && bottomHit.point.y < level - 2, 'вода — объём, не твёрдый горизонтальный коллайдер')
createPlayer(x, heightAt(x, z) + 0.94, z)
useGame.setState({
  screen: 'game',
  locked: true,
  paused: false,
  gameOver: false,
  menu: null,
  dialogue: null,
  shop: null,
  terminal: null,
  jobsOpen: false,
  hp: 100,
})
const start = X.player.pos.clone()
Input.keys.add('KeyW')
for (let i = 0; i < 360; i++) {
  stepPlayer(1 / 60)
  X.phys.step()
}
Input.keys.clear()
assert.ok(X.player.pos.z < start.z - 8, 'реальный проход с берега в русло, не перенос позиции')
assert.ok(Math.abs(X.player.pos.y - (level - 0.35)) < 0.5, `плавание у поверхности: ${X.player.pos.y} / ${level}`)
assert.ok(X.player.pos.y > heightAt(X.player.pos.x, X.player.pos.z) + 0.9, 'игрок не ходит по дну')
const surface = waterAt(X.player.pos.x, X.player.pos.z)!
X.player.pos.y = level - 2
X.player.air = MAX_AIR
let damage = 0
for (let i = 0; i < 26 * 60; i++) damage += breathe(X.player, surface, 1 / 60)
assert.equal(X.player.air, 0)
assert.ok(damage >= 12)
X.player.invuln = 0
damagePlayer(12, undefined, true)
assert.equal(useGame.getState().hp, 88)
X.player.pos.y = level
for (let i = 0; i < 6 * 60; i++) breathe(X.player, surface, 1 / 60)
assert.ok(X.player.air > 23.9, 'воздух восстанавливается при всплытии')
const { resetBuggy, currentBuggy, clearBuggy } = await import('../src/engine/vehicles/buggy')
const { enterBuggy, exitBuggy } = await import('../src/engine/vehicles/buggy/access')
const carZ = riverZ(x),
  carBottom = heightAt(x, carZ)
resetBuggy({ pos: [x, carBottom + 0.6, carZ], rotation: [0, 0, 0, 1], occupied: false })
const floodedCar = currentBuggy()!
enterBuggy(floodedCar)
assert.equal(floodedCar.occupied, true)
floodedCar.physics.body.setLinvel({ x: 0, y: -3, z: 0 }, true)
assert.equal(exitBuggy(floodedCar), true, 'из тонущего неподвижного по горизонтали багги можно выбраться в воду')
assert.equal(X.player.col.isEnabled(), true)
clearBuggy()
let waterDisposed = 0,
  waterCount = 0
X.scene.traverse((o) => {
  if (o.name === 'water:surface') {
    waterCount++
    ;(o as THREE.Mesh).geometry.addEventListener('dispose', () => waterDisposed++)
  }
})
assert.ok(waterCount > 0)
X.world.clearAll()
assert.equal(waterDisposed, waterCount)
X.world.warm(11000, 100, 1)
X.phys.step()
const deep = waterAt(11000, 100)!
const deepHit = X.phys.raycast(new THREE.Vector3(11000, deep.bottom + 10, 100), new THREE.Vector3(0, -1, 0), 20)
assert.ok(deepHit && SEA_LEVEL - deepHit.point.y > 1000, 'океанское дно существует в Rapier, не только в функции высот')
X.world.clearAll()
X.phys.world.free()
const atmo = new Atmosphere(new THREE.Scene(), 0)
atmo.update(new THREE.Vector3(x, level + 1, z), 12, 0, 1 / 60)
const density = atmo.fog.density,
  sun = atmo.sun.intensity
assert.equal(waterView(atmo, new THREE.Vector3(x, level - 2, riverZ(x))), true)
assert.equal(atmo.dome.visible, false)
assert.ok(atmo.sun.intensity < sun, 'свет затухает с глубиной')
assert.equal(waterView(atmo, new THREE.Vector3(x, level + 1, riverZ(x))), false)
assert.equal(atmo.dome.visible, true)
assert.equal(atmo.fog.density, density)
assert.equal(atmo.sun.intensity, sun)
console.log(
  `GEOGRAPHY & WATER OK: пустыня <${REGION_START}м, исток→каньон→море, горы, океан >1км, плавание/Rapier, дыхание, атмосфера, швы/освобождение`,
)
