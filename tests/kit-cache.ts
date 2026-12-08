import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { kitMesh } from '../src/engine/assemblies'
import { templates } from '../src/engine/assemblies/resources'
import type { KitKind } from '../src/engine/kit-contract'
const kinds: KitKind[] = [
  'civicBench',
  'drainChannel',
  'pallet',
  'roadsideRubble',
  'flue',
  'workbench',
  'partsBin',
  'cableTray',
  'sign-workshop',
  'supplyStack',
  'medicalCabinet',
  'waitingCanopy',
  'wallVent',
  'utilityBox',
  'marketStall',
  'streetLamp',
  'downpipe',
  'tree',
  'poplar',
  'bench',
  'planter',
  'sink',
  'radiator',
  'medicalBed',
  'bin',
  'litter',
  'bulkhead',
  'window',
  'sign-clinic',
  'sign-admin',
  'sign-market',
  'sign-bar',
  'sign-gate',
]
let count = 0
for (const kind of kinds)
  for (const variant of [0, 1, 2, 3, -1, -5, 4, 7, 1.9, -2.1]) {
    const normalized = Math.abs(Math.floor(variant)) % 4
    const a = kitMesh(kind, variant),
      b = kitMesh(kind, normalized),
      template = templates.get(`${kind}:${normalized}`)!
    assert.notStrictEqual(a, b)
    assert.notStrictEqual(a, template)
    assert.notStrictEqual(b, template)
    assert.equal(a.name, `kit:${kind}`)
    const one: THREE.Object3D[] = [],
      two: THREE.Object3D[] = []
    a.traverse((o) => one.push(o))
    b.traverse((o) => two.push(o))
    assert.equal(one.length, two.length)
    for (let i = 0; i < one.length; i++) {
      assert.notStrictEqual(one[i], two[i])
      assert.deepEqual(one[i].position.toArray(), two[i].position.toArray())
      if ((one[i] as THREE.Mesh).isMesh) {
        assert.strictEqual((one[i] as THREE.Mesh).geometry, (two[i] as THREE.Mesh).geometry)
        assert.strictEqual((one[i] as THREE.Mesh).material, (two[i] as THREE.Mesh).material)
      }
    }
    a.position.x += 20
    a.children[0].visible = !a.children[0].visible
    const c = kitMesh(kind, normalized)
    assert.deepEqual(c.position.toArray(), b.position.toArray())
    assert.equal(c.children[0].visible, b.children[0].visible)
    count++
  }
// Проверяем защиту и от значений за пределами статического KitKind.
for (const kind of ['unknown', '__proto__', 'constructor']) {
  const g = kitMesh(kind as KitKind)
  assert.equal(g.children.length, 0)
  assert.equal(g.name, `kit:${kind}`)
}
assert.ok(kitMesh('sign-unknown' as KitKind).children.length > 0, 'Неизвестная вывеска сохраняет fallback текста')
console.log(`KIT CACHE OK: ${count} комбинаций 33 моделей/вариантов, отдельные иерархии и общие geometry/material, fallback`)
