// Round-trip hero-prop: плотный меш → LOD при упаковке → GLB → загрузка → LOD → повторный круг.
// Плюс: коллайдер берётся только по уровню 0, клон через SkeletonUtils сохраняет уровни.
import * as THREE from 'three'
import assert from 'node:assert/strict'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { LOD_MIN_TRIANGLES, restoreLOD, triangleCount, wrapMeshLOD } from '../src/utils/lod'
import { collisionMesh } from '../src/engine/scene/bodies'

// GLTFExporter в бинарном режиме читает Blob через FileReader; в Node его нет.
class StubFileReader {
  result: ArrayBuffer | null = null
  onloadend: (() => void) | null = null
  readAsArrayBuffer(blob: Blob) {
    void blob.arrayBuffer().then((bytes) => { this.result = bytes; this.onloadend?.() })
  }
}
;(globalThis as { FileReader?: unknown }).FileReader = StubFileReader

const dense = new THREE.Mesh(
  new THREE.TorusKnotGeometry(1, 0.35, 200, 30),
  new THREE.MeshStandardMaterial({ name: 'brass', color: 0xb8a888, roughness: 0.4, metalness: 0.8 }),
)
dense.name = 'knot'
dense.position.set(1, 2, 3)
dense.rotation.y = 0.7
const small = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x888888 }))
small.name = 'plain-box'
const root = new THREE.Group()
root.add(dense, small)
root.updateMatrixWorld(true)
const origTris = triangleCount(dense.geometry)
assert.ok(origTris >= LOD_MIN_TRIANGLES * 4, `плотный меш: ${origTris} треугольников`)
const origPos = dense.geometry.getAttribute('position').array.slice()

await wrapMeshLOD(root)
const wrapped = root.getObjectByName('knot')
assert.ok(wrapped instanceof THREE.LOD, 'плотный меш обёрнут в LOD')
const levels = (wrapped as THREE.LOD).levels
assert.equal(levels.length, 3)
const counts = levels.map((level) => triangleCount((level.object as THREE.Mesh).geometry))
assert.ok(counts[0]! > counts[1]! && counts[1]! > counts[2]!, `треугольники по уровням убывают: ${counts}`)
assert.equal(counts[0], origTris)
assert.ok(levels[1]!.distance > 0 && levels[2]!.distance > levels[1]!.distance, 'дистанции растут')
assert.deepEqual(Array.from((levels[0]!.object as THREE.Mesh).geometry.getAttribute('position').array), Array.from(origPos))
assert.ok(root.getObjectByName('plain-box') instanceof THREE.Mesh, 'мелкий меш не тронут')
assert.ok(!(root.getObjectByName('plain-box') instanceof THREE.LOD))

async function roundTrip(source: THREE.Object3D): Promise<THREE.Object3D> {
  const bytes = await new GLTFExporter().parseAsync(source, { binary: true }) as ArrayBuffer
  assert.ok(bytes.byteLength > 1000, 'GLB непустой')
  const scene = (await new GLTFLoader().parseAsync(bytes, '')).scene
  restoreLOD(scene)
  return scene
}

const findLOD = (scene: THREE.Object3D): THREE.LOD => {
  let found: THREE.LOD | null = null
  scene.traverse((node) => { if (node instanceof THREE.LOD && !found) found = node })
  assert.ok(found, 'LOD найден в дереве')
  return found as THREE.LOD
}

const once = await roundTrip(root)
const lodOnce = findLOD(once)
assert.equal(lodOnce.levels.length, 3)
assert.equal(triangleCount((lodOnce.levels[0]!.object as THREE.Mesh).geometry), origTris)
// Дистанции переживают круг без ×10: GLTFLoader срезает точку из имён, поэтому в имени дециметры.
const d1 = lodOnce.levels[1]!.distance, d2 = lodOnce.levels[2]!.distance
assert.ok(d1 > 15 && d1 < 60, `LOD1 дистанция правдоподобна: ${d1}`)
assert.ok(d2 / d1 > 2.3 && d2 / d1 < 2.7, `LOD2/LOD1 ≈ 2.5: ${d2 / d1}`)
// Материал уровня 0 пережил круг: имя, цвет, металл.
const mat = (lodOnce.levels[0]!.object as THREE.Mesh).material as THREE.MeshStandardMaterial
assert.equal(mat.name, 'brass')
assert.equal(mat.color.getHex(), 0xb8a888)
assert.equal(mat.metalness, 0.8)

// Второй круг: восстановленный LOD снова упаковывается и собирается.
for (const level of lodOnce.levels) level.object.visible = true
const twice = await roundTrip(once)
const lodTwice = findLOD(twice)
assert.equal(lodTwice.levels.length, 3)
assert.equal(triangleCount((lodTwice.levels[0]!.object as THREE.Mesh).geometry), origTris)

// Клон загрузки (так models.ts клонирует на каждое размещение) не теряет уровни.
const cloned = clone(twice)
const lodCloned = findLOD(cloned)
assert.equal(lodCloned.levels.length, 3)

// Коллайдер: только уровень 0 плотного меша + мелкий ящик, без упрощённых копий.
const host = new THREE.Group()
host.add(twice)
twice.updateMatrixWorld(true)
const shape = collisionMesh({ root: host, model: twice } as never)
assert.ok(shape, 'коллайдер построен')
assert.equal(shape.indices.length, origTris * 3 + 36, 'в коллайдере только полные треугольники уровня 0 и ящика')

console.log('ASSET LOD OK')
