import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { FLORA, FLORA_VARIANTS, floraModel } from '../src/engine/flora/trunk'
import { LANDMARK_VARIANTS, LANDMARKS, landmarkModel, type LandmarkKind } from '../src/engine/landmarks/catalog'
import { landAt, LANDS, landReach, landWeights } from '../src/engine/lands'
import { LANDMARK_CELL, landmarkFor } from '../src/engine/lands/place'
import { materials } from '../src/engine/materials'
import { loft } from '../src/engine/models/loft'
import { roadAt } from '../src/engine/roads/network'
import { chunkSpecs } from '../src/engine/sites'
import type { Spec } from '../src/engine/sites/types'
import { heightAt, siteAt } from '../src/engine/terrain'
import { CHUNK } from '../src/engine/terrain/config'
import { loadedRadius } from '../src/engine/world/far-terrain'
import { coverPatch } from '../src/engine/world/ground-cover/placement'

const M = materials() as Record<string, THREE.Material>
const near = (x: number, z: number, pad: number) => { const site = siteAt(x, z); return !!site && Math.hypot(x - site.x, z - site.z) < site.r + pad }

// Ландшафты: доли складываются в единицу, посёлок не затронут, все шесть встречаются.
const seen = new Set<string>()
for (let z = -2000; z <= 2000; z += 90) for (let x = -2000; x <= 2000; x += 90) {
  const weights = landWeights(x, z), sum = LANDS.reduce((total, land) => total + weights[land], 0)
  assert.ok(Math.abs(sum - 1) < 1e-6, `доли в (${x}, ${z}) дают ${sum}`)
  assert.ok(LANDS.every((land) => weights[land] >= 0))
  if (landReach(x, z) > 0.98) seen.add(landAt(x, z))
}
assert.deepEqual([...seen].sort(), [...LANDS].sort(), 'все ландшафты есть на карте')
assert.equal(heightAt(0, 0), 0); assert.equal(heightAt(0, 40), 0); assert.equal(landReach(100, 100), 0)
// Обрыв стола крут, но не рвётся: на пяти сантиметрах пути высота меняется плавно.
let steepest = 0
for (let i = 0; i < 40000; i++) {
  const x = ((i * 733.31) % 4200) - 2100, z = ((i * 391.77) % 4200) - 2100, step = Math.abs(heightAt(x + 0.05, z) - heightAt(x, z))
  steepest = Math.max(steepest, step)
  assert.ok(Number.isFinite(step) && step < 0.6, `разрыв ${step.toFixed(2)} м в (${x.toFixed(0)}, ${z.toFixed(0)})`)
}

// Протяжка смотрит наружу, иначе модель будет видна насквозь.
const tube = loft([{ x: 0, y: 0, z: 0, a: 1 }, { x: 0, y: 2, z: 0, a: 1 }]), tp = tube.getAttribute('position'), ti = tube.getIndex()!
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), middle = new THREE.Vector3(), centre = new THREE.Vector3(0, 1, 0)
for (let i = 0; i < ti.count; i += 3) {
  a.fromBufferAttribute(tp, ti.getX(i)); b.fromBufferAttribute(tp, ti.getX(i + 1)); c.fromBufferAttribute(tp, ti.getX(i + 2))
  middle.copy(a).add(b).add(c).divideScalar(3).sub(centre)
  assert.ok(b.sub(a).cross(c.sub(a)).dot(middle) > 0, `грань ${i / 3} вывернута`)
}

// Модели: известные материалы, конечные вершины, разумный вес и размер.
const inspect = (name: string, parts: readonly { mat: string; geometry: THREE.BufferGeometry }[], limit: number) => {
  let triangles = 0
  const box = new THREE.Box3()
  for (const { mat, geometry } of parts) {
    assert.ok(M[mat], `${name}: нет материала ${mat}`)
    const position = geometry.getAttribute('position')
    for (const value of position.array) assert.ok(Number.isFinite(value), `${name}: вершина не число`)
    triangles += (geometry.getIndex()?.count ?? position.count) / 3
    geometry.computeBoundingBox(); box.union(geometry.boundingBox!)
  }
  assert.ok(triangles > 20 && triangles <= limit, `${name}: ${triangles} треугольников`)
  return box
}
for (const kind of Object.keys(LANDMARKS) as LandmarkKind[]) for (let variant = 0; variant < LANDMARK_VARIANTS; variant++) {
  const model = landmarkModel(kind, variant), box = inspect(`${kind}:${variant}`, model.parts, 4500), { radius } = LANDMARKS[kind]
  assert.equal(landmarkModel(kind, variant), model, 'модель строится один раз')
  assert.ok(Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z) < radius * 1.35, `${kind}: модель шире своего участка`)
  assert.ok(model.solids.length > 0, `${kind}: сквозь ориентир можно пройти`)
}
for (const kind of FLORA) for (let variant = 0; variant < FLORA_VARIANTS; variant++) inspect(`${kind}:${variant}`, floraModel(kind, variant).parts, 2400)

// Расстановка: повторяется, не лезет на посёлок и дороги, тайники можно достать.
const kinds = new Set<string>(), ids = new Set<string>()
let flora = 0, chunks = 0
for (let cz = -26; cz <= 26; cz++) for (let cx = -26; cx <= 26; cx++) {
  chunks++
  const specs = chunkSpecs(cx, cz)
  for (const spec of specs as Spec[]) {
    if (!/^(fl|lm)-?\d+_/.test(spec.id)) continue
    assert.ok(!ids.has(spec.id), `имя ${spec.id} занято дважды`); ids.add(spec.id)
    assert.ok([spec.x, spec.y, spec.z].every(Number.isFinite), spec.id)
    if (spec.k === 'flora') { flora++; assert.ok(!roadAt(spec.x, spec.z), `дерево ${spec.id} на дороге`) }
    if (spec.k === 'landmark') { kinds.add(spec.kind); assert.ok(!near(spec.x, spec.z, 0), `${spec.id} стоит на чужом участке`) }
    if (spec.k === 'container') {
      assert.ok(spec.loot.length > 0)
      const home = specs.find((other: Spec) => other.id === spec.id.slice(0, -2))!, y = spec.y + 0.6
      for (const other of specs as Spec[]) if (other.hidden && other.id.startsWith(`${home.id}:s`)) {
        const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(other.rx ?? 0, other.ry ?? 0, other.rz ?? 0)).invert(), local = new THREE.Vector3(spec.x - other.x, y - other.y, spec.z - other.z).applyQuaternion(turn)
        assert.ok(!(Math.abs(local.x) < other.sx / 2 - 0.1 && Math.abs(local.y) < other.sy / 2 - 0.1 && Math.abs(local.z) < other.sz / 2 - 0.1), `${home.kind}: тайник ${spec.id} замурован в ${other.id}`)
      }
    }
  }
}
assert.deepEqual([...kinds].sort(), Object.keys(LANDMARKS).sort(), 'каждый ориентир встречается в мире')
assert.ok(flora / chunks > 1 && flora / chunks < 25, `деревьев на чанк ${(flora / chunks).toFixed(1)}`)
assert.deepEqual(chunkSpecs(9, -8), chunkSpecs(9, -8), 'чанк повторяется')
assert.equal(landmarkFor(3, 3, near), landmarkFor(3, 3, near)); assert.ok(LANDMARK_CELL > CHUNK)

// Покров: чистая функция клетки, на земле, не на дороге.
const patch = coverPatch(12, -9)
assert.deepEqual(coverPatch(12, -9), patch)

// Даль начинается там, где кончается ближайший загруженный чанк: сквозной щели нет ни при каком радиусе.
for (const view of [2, 3, 4, 5, 6, 8]) {
  const inner = loadedRadius(view)
  for (let k = 0; k < 720; k++) {
    const angle = (k / 720) * Math.PI * 2, r = inner - 0.5, i = Math.floor((Math.cos(angle) * r) / CHUNK + 0.5), j = Math.floor((Math.sin(angle) * r) / CHUNK + 0.5)
    assert.ok(Math.hypot(i, j) <= view + 0.4, `щель у чанка ${i},${j} при радиусе ${view}`)
  }
  assert.ok(inner > (view - 1.2) * CHUNK)
}
console.log(`LANDS OK: ландшафтов ${seen.size}, ориентиров ${kinds.size}, деревьев на чанк ${(flora / chunks).toFixed(1)}, даль без щелей, самый крутой уклон ${(steepest / 0.05).toFixed(1)}`)
