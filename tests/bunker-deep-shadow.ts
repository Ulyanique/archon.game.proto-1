// Глубокие меши бункера: сбор по мировому верху и переключение castShadow.
import * as THREE from 'three'
import assert from 'node:assert/strict'
import {
  BUNKER_DEEP_Y,
  clearDeepMeshes,
  collectDeepMeshes,
  deepMeshesHiddenFromAO,
  registerDeepMeshes,
  setDeepMeshesSurfaceMode,
  updateDeepSurfaceMode,
  worldMaxY,
} from '../src/engine/home/bunker/deep-shadow'

const root = new THREE.Group()
const deep = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2))
deep.position.set(0, -10, 0)
deep.castShadow = true
const deepNoCast = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1))
deepNoCast.position.set(1, -8, 1)
deepNoCast.castShadow = false
const surface = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2))
surface.position.set(3, 5, 0)
const straddler = new THREE.Mesh(new THREE.BoxGeometry(1, 20, 1))
straddler.position.set(-3, -5, 0) // верх на +5: не глубокий
root.add(deep, deepNoCast, surface, straddler)
const scene = new THREE.Scene()
scene.add(root)
root.updateWorldMatrix(true, true)

assert.ok(worldMaxY(deep) < BUNKER_DEEP_Y, `deep maxY ${worldMaxY(deep)}`)
assert.ok(worldMaxY(surface) >= BUNKER_DEEP_Y)
assert.ok(worldMaxY(straddler) >= BUNKER_DEEP_Y)

const found = collectDeepMeshes(root)
assert.equal(found.length, 2)
assert.ok(found.some((e) => e.mesh === deep && e.castShadow === true))
assert.ok(found.some((e) => e.mesh === deepNoCast && e.castShadow === false))

// Поверхностный режим: castShadow снят у всех; подземный — исходный у каждого свой.
setDeepMeshesSurfaceMode(found, true)
assert.equal(deep.castShadow, false)
assert.equal(deepNoCast.castShadow, false)
setDeepMeshesSurfaceMode(found, false)
assert.equal(deep.castShadow, true)
assert.equal(deepNoCast.castShadow, false)

// Поворот вокруг Z не ломает мировой максимум (наклонный ящик над порогом).
const tilted = new THREE.Mesh(new THREE.BoxGeometry(10, 1, 1))
tilted.position.set(0, -3, 5)
tilted.rotation.z = Math.PI / 4
root.add(tilted)
root.updateWorldMatrix(true, true)
assert.ok(worldMaxY(tilted) > BUNKER_DEEP_Y, `tilted maxY ${worldMaxY(tilted)}`)

// Реестр: поверхность снимает тени и прячет меши от GTAO, подземелье возвращает всё.
clearDeepMeshes()
assert.equal(deepMeshesHiddenFromAO().length, 0)
updateDeepSurfaceMode(undefined) // камеры ещё нет — no-op
registerDeepMeshes(found)
updateDeepSurfaceMode(-10)
assert.equal(deep.castShadow, true)
assert.equal(deepNoCast.castShadow, false)
assert.equal(deepMeshesHiddenFromAO().length, 0)
updateDeepSurfaceMode(5)
assert.equal(deep.castShadow, false)
assert.equal(deepMeshesHiddenFromAO().length, 2)
assert.ok(deepMeshesHiddenFromAO().includes(deep))
updateDeepSurfaceMode(5) // та же сторона порога — состояние не меняется
assert.equal(deep.castShadow, false)
updateDeepSurfaceMode(-10)
assert.equal(deep.castShadow, true)
assert.equal(deepNoCast.castShadow, false)
assert.equal(deepMeshesHiddenFromAO().length, 0)
clearDeepMeshes()
updateDeepSurfaceMode(5) // пустой реестр ничего не трогает
assert.equal(deep.castShadow, true)

console.log('BUNKER SHADOW LAYERS OK')
