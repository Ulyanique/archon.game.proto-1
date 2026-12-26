import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import RAPIER from '@dimforge/rapier3d-compat'
import { X } from '../src/engine/ctx'
import { DEFAULT_WATER } from '../src/engine/scene/create'
import { SceneWaterRuntime } from '../src/engine/water/scene-water'
import { coastX, RIVER_MOUTH, riverZ, SEA_LEVEL } from '../src/engine/geography/region'
import { Physics } from '../src/engine/physics'
import { waterAt, waterSurfaceAt } from '../src/engine/water/column'
import { waterGeometry } from '../src/engine/water/geometry'
import { createWaterMaterial } from '../src/engine/water/material'
import { createSeaGrid } from '../src/engine/water/sea-grid'
import { setSceneWater, settleWaves, stepWaves, waveOffset, waves } from '../src/engine/water/state'
import { createWaveField, openWater, updateWaves, waveHeight, waveLimit, WAVES_GLSL } from '../src/engine/water/waves'
import { boatPhysics } from '../src/engine/vehicles/boat/physics'

// ── поле волн ──
const calm = createWaveField(), storm = createWaveField()
updateWaves(calm, 10, 0, 2.7)
updateWaves(storm, 10, 1, 2.7)
let mean = 0, top = -9, low = 9, n = 0
for (let x = 0; x < 2400; x += 3.1) for (let z = 0; z < 300; z += 7.3) { const h = waveHeight(storm, x, z); mean += h; top = Math.max(top, h); low = Math.min(low, h); n++ }
assert.ok(Math.abs(mean / n) < 0.08, `волны не меняют средний уровень: ${mean / n}`)
assert.ok(top > 1.5 && top <= waveLimit(storm) && low < -0.6, `шторм заметен: ${low}…${top}`)
assert.ok(top > -low, 'гребни острее впадин')
assert.ok(waveLimit(calm) < 0.7, 'в штиль вода почти ровная')
assert.equal(waveHeight(storm, 5, 5, openWater(0)), 0, 'у самого берега волны нет')
assert.ok(openWater(20) < 0.06 && openWater(1500) > 0.95)
const late = createWaveField()
updateWaves(late, 5e6, 0.5, 2.7)
assert.ok([2, 6, 10].every((i) => Math.abs(late.data[i]) <= Math.PI * 2 + 1e-4), 'фаза не растёт со временем игры')
assert.ok(!/undefined|NaN/.test(WAVES_GLSL))

// ── мир: море волнуется, река нет, пустыня сухая ──
settleWaves(40, 1)
const x = coastX(0) + 900
assert.equal(waterAt(x, 0)!.level, SEA_LEVEL, 'карта и навигация видят спокойный уровень')
const heights = Array.from({ length: 200 }, (_, i) => waterSurfaceAt(x + i * 2, 0)!.level - SEA_LEVEL)
assert.ok(Math.max(...heights) - Math.min(...heights) > 1.2)
assert.equal(waveOffset(3400, riverZ(3400)), 0)
assert.equal(waterSurfaceAt(0, 58), null)
assert.ok(waterSurfaceAt(coastX(0) + 1.5, 0)!.depth > 0, 'на мелководье волна не проваливает воду под дно')
stepWaves(1, 0)
assert.ok(waves.state > 0.9 && waves.state < 1, 'море успокаивается постепенно')
// Уровень NaN молча отключает и плавание, и удушье: волны обязаны идти от собственных часов.
const before = waves.data[2]
stepWaves(0.5, 0)
assert.ok(waves.data.every(Number.isFinite) && waves.data[2] !== before, 'волны движутся шагом физики')

// ── река в чанках, море одной сеткой ──
const mouth = waterGeometry(Math.floor(RIVER_MOUTH / 64) * 64, Math.floor(riverZ(RIVER_MOUTH) / 64) * 64, 64, 4, 'river')!
const ox = Math.floor(RIVER_MOUTH / 64) * 64, oz = Math.floor(riverZ(RIVER_MOUTH) / 64) * 64
for (let i = 0; i < mouth.positions.length; i += 3) assert.ok(mouth.positions[i] + ox <= coastX(mouth.positions[i + 2] + oz) + 0.6, 'река не перекрывает море')
assert.equal(waterGeometry(8000, 0, 64, 4, 'river'), null)
const grid = createSeaGrid(4200, 128)
const position = grid.geometry.attributes.position, index = grid.geometry.index!
assert.ok(position.count < 26000 && index.count % 3 === 0)
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), up = new THREE.Vector3()
for (let i = 0; i < index.count; i += 3) {
  a.fromBufferAttribute(position, index.getX(i)); b.fromBufferAttribute(position, index.getX(i + 1)); c.fromBufferAttribute(position, index.getX(i + 2))
  if (up.crossVectors(b.sub(a), c.sub(a)).y < 0) assert.fail('грань сетки смотрит вниз')
}
for (const kind of ['river', 'sea', 'scene'] as const) createWaterMaterial(kind).dispose()

// ── вода авторской сцены ──
setSceneWater({ level: 2, bottom: (px) => (px > 0 ? -1 : 5) })
settleWaves(3, 0.6)
assert.ok(Math.abs(waterSurfaceAt(4, 0)!.level - 2) < 2 && waterAt(4, 0)!.depth === 3)
assert.equal(waterAt(-4, 0), null, 'суша выше уровня воды')
setSceneWater(null)
assert.equal(waterAt(x, 0), null, 'море открытого мира не протекает в авторскую сцену')
setSceneWater(undefined)

// Дно находит физика: под листом рельефа и внутри острова воды нет, под мостом — есть.
const phys = await Physics.create()
{
  const authored = await Physics.create()
  X.phys = authored
  const solid = (points: number[], indices: number[]) => authored.own(authored.world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(points), new Uint32Array(indices), RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES)), { kind: 'static', surface: 'concrete' })
  const box = (cx: number, cy: number, w: number, h: number) => solid([-1, 1].flatMap((y) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([bx, bz]) => [cx + (bx * w) / 2, cy + (y * h) / 2, (bz * w) / 2])), [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 5, 1, 0, 4, 5, 1, 6, 2, 1, 5, 6, 2, 7, 3, 2, 6, 7, 3, 4, 0, 3, 7, 4])
  // Берег: слева +2 м, справа −4 м, один лист без изнанки.
  solid([-10, 2, -5, -10, 2, 5, 10, -4, 5, 10, -4, -5], [0, 1, 2, 0, 2, 3])
  box(30, 0, 4, 6)
  box(50, 3, 4, 1)
  authored.world.step()
  const water = new SceneWaterRuntime(new THREE.Group(), { ...DEFAULT_WATER, level: 0 }, 'low')
  const depth = (px: number) => waterAt(px, 0)?.depth ?? 0
  assert.equal(depth(-8), 0, 'под сушей воды нет')
  assert.ok(Math.abs(depth(8) - 3.4) < 0.01, `глубина у берега: ${depth(8)}`)
  assert.equal(depth(30), 0, 'внутри острова воды нет')
  assert.equal(depth(50), 60, 'мост не осушает воду')
  water.moveTo(1.5, 2)
  for (let i = 0; i < 130; i++) water.step(1 / 60)
  assert.ok(Math.abs(depth(8) - 4.9) < 0.01 && depth(-4) > 1, 'прилив затапливает берег')
  water.dispose()
  assert.equal(waterAt(x, 0)!.level, SEA_LEVEL, 'после сцены возвращается море мира')
  authored.world.free()
}

// ── лодка на волне ──
const boat = boatPhysics(phys, x, SEA_LEVEL + 0.3, 0, 0.4, waterSurfaceAt)
let tilt = 0, sunk = 0
const q = new THREE.Quaternion(), mast = new THREE.Vector3()
settleWaves(40, 1)
for (let i = 0; i < 60 * 60; i++) {
  stepWaves(1 / 60, 1)
  boat.step(1 / 60, { throttle: i > 600 ? 1 : 0, steer: 0 })
  phys.step()
  const p = boat.body.translation()
  assert.ok(Number.isFinite(p.y))
  tilt = Math.max(tilt, mast.set(0, 1, 0).applyQuaternion(q.copy(boat.body.rotation() as THREE.Quaternion)).angleTo(new THREE.Vector3(0, 1, 0)))
  sunk = Math.min(sunk, p.y - waterSurfaceAt(p.x, p.z)!.level)
}
assert.ok(tilt > 0.05 && tilt < 1.1, `лодку качает, но не переворачивает: ${tilt.toFixed(2)} рад`)
assert.ok(sunk > -1.2, `лодка не тонет: ${sunk.toFixed(2)} м`)
console.log(`WATER WAVES OK: шторм ${low.toFixed(1)}…${top.toFixed(1)} м, крен до ${(tilt * 57.3).toFixed(0)}°, осадка ${sunk.toFixed(2)} м, сетка ${position.count} вершин`)
