// Пул искр (ctx/particles): переиспользование Mesh и материалов без dispose на каждом кадре.
import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { X } from '../src/engine/ctx'
import { FX_POOL, fxPoolStats, sparks, updateFx } from '../src/engine/ctx/particles'

X.scene = new THREE.Scene()
X.fxMeshes = []
X.fxLights = []

let disposes = 0
const originalDispose = THREE.Material.prototype.dispose
THREE.Material.prototype.dispose = function () {
  disposes++
  return originalDispose.call(this)
}

const pos = new THREE.Vector3(1, 1, 1)
const up = new THREE.Vector3(0, 1, 0)

// Прогрев: первый бой создаёт объекты.
for (let f = 0; f < 600; f++) {
  if (f % 3 === 0) sparks(pos, up, 0xffa030, 14, 6)
  updateFx(1 / 60)
}

// Установившийся режим: ни одного dispose и почти нет новых объектов.
const before = { ...FX_POOL }
disposes = 0
for (let f = 0; f < 3000; f++) {
  if (f % 3 === 0) sparks(pos, up, 0xffa030, 14, 6)
  updateFx(1 / 60)
}
assert.equal(disposes, 0, 'в установившемся бою материалы искр не уничтожаются')
assert.ok(FX_POOL.created - before.created <= 10, 'новые Mesh появляются только при росте пика боя, а не каждый кадр')
assert.ok(FX_POOL.reused - before.reused > 10000, 'искры берутся из пула')

// Сцена и список эффектов совпадают: освобождённые искры убраны из сцены.
const sparkEntries = X.fxMeshes.filter((f) => f.kind === 'spark')
assert.equal(X.scene.children.length, X.fxMeshes.length, 'в сцене только живые эффекты')
assert.ok(sparkEntries.every((f) => f.pooled === true))
assert.ok(X.fxMeshes.length <= 140, 'список искр ограничен')

// Переиспользованная искра получает свой цвет и полную непрозрачность.
for (let f = 0; f < 200; f++) updateFx(0.1)
assert.equal(X.fxMeshes.length, 0)
sparks(pos, up, 0x66ccff, 1, 1)
const reused = X.fxMeshes[0]
assert.equal((reused.m.material as THREE.MeshBasicMaterial).color.getHex(), 0x66ccff)
assert.equal((reused.m.material as THREE.MeshBasicMaterial).opacity, 1)
updateFx(0.1)
assert.ok((reused.m.material as THREE.MeshBasicMaterial).opacity < 1, 'непрозрачность убывает со временем жизни')

// Взрыв не пулится: его материал уничтожается как раньше.
for (let f = 0; f < 200; f++) updateFx(0.1)
const blastMat = new THREE.MeshBasicMaterial()
const blast = new THREE.Mesh(new THREE.BoxGeometry(), blastMat)
X.scene.add(blast)
X.fxMeshes.push({ m: blast, t: 0, life: 0.4, vel: new THREE.Vector3(), kind: 'blast' })
disposes = 0
for (let f = 0; f < 20; f++) updateFx(0.05)
assert.equal(disposes >= 1, true, 'взрыв освобождается с dispose')
assert.equal(X.scene.children.includes(blast), false)

// Пул ограничен: лишние освобождённые искры уничтожаются, а не копятся.
const stats = fxPoolStats()
assert.ok(stats.free <= 160, `свободных искр не больше 160, сейчас ${stats.free}`)

console.log('fx-pool: ok', JSON.stringify(fxPoolStats()))
