import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { cellOf, megaForCell, type Mega, type Site } from '../src/engine/terrain'
import { siteCache } from '../src/engine/terrain/sites'
import { MegaManager } from '../src/engine/world/mega-manager'

// Исходные кандидаты 01e2b4f: в пустыне их больше быть не должно;
// в явно заданном городе должны сохраниться ID, геометрические параметры и seed.
const candidates: { i: number; j: number; m: Mega }[] = [
  {
    i: 1,
    j: 1,
    m: { id: 'm1_1', x: 967.2461841627955, z: 905.8173646871, type: 'spire', seed: 807366253, w: 96.79824702674523, h: 624.5015323534608 },
  },
  {
    i: 1,
    j: 0,
    m: {
      id: 'm1_0',
      x: 814.3960860278457,
      z: 185.25975970551372,
      type: 'slab',
      seed: 181520271,
      w: 127.66036898363382,
      h: 462.19321123789996,
    },
  },
  {
    i: 2,
    j: 0,
    m: {
      id: 'm2_0',
      x: 1885.0439626909792,
      z: -221.17449386045337,
      type: 'cooling',
      seed: 121665296,
      w: 129.5599659672007,
      h: 584.0738582191989,
    },
  },
]
const saved = new Map(siteCache)
let checks = 0
try {
  // Проверяется не только защищённый круг около (0,0), но и удалённая пустошь.
  for (let j = -32; j <= 32; j++)
    for (let i = -32; i <= 32; i++) {
      assert.equal(megaForCell(i, j), null, `Небоскрёб вне города: ${i},${j}`)
      checks++
    }
  for (const { i, j, m } of candidates) {
    const ci = cellOf(m.x),
      cj = cellOf(m.z),
      key = ci + ',' + cj
    const city: Site = { id: 'test-city', type: 'city', name: 'Тестовый город', x: m.x, z: m.z, ci, cj, y0: 0, r: m.w * 2.5 + 10 }
    for (const type of ['hub', 'hamlet', 'ruin', 'camp', 'bunker', 'outpost', 'lab', 'archive', 'raidcamp', 'relay']) {
      siteCache.set(key, { ...city, type })
      assert.equal(megaForCell(i, j), null, 'Не город: ' + type)
      checks++
    }
    siteCache.set(key, city)
    assert.deepEqual(megaForCell(i, j), m)
    assert.deepEqual(megaForCell(i, j), megaForCell(i, j), 'Городской силуэт должен быть детерминирован')
    siteCache.set(key, { ...city, x: m.x + 20, r: m.w * 2.5 + 19 })
    assert.equal(megaForCell(i, j), null, 'Основание выходит за границу города')
    siteCache.set(key, { ...city, x: m.x + 20, r: m.w * 2.5 + 21 })
    assert.deepEqual(megaForCell(i, j), m, 'Основание полностью внутри города')
    siteCache.set(key, city)

    // Проверяется настоящий построитель всех трёх моделей, а не только фильтр данных.
    const scene = new THREE.Scene(),
      calls: string[] = []
    const phys = {
      staticBox: () => {
        calls.push('add')
        return {}
      },
      removeCollider: () => calls.push('remove'),
    }
    const manager = new MegaManager(scene, phys as any),
      fog = new THREE.Color('#9a9384')
    manager.update(m.x, m.z, fog, 0)
    assert.equal(manager.built.size, 1)
    assert.deepEqual(calls, ['add'])
    const built = manager.built.get(m.id)!
    assert.ok(built.g.children.length > 0)
    let meshes = 0,
      disposed = 0
    built.g.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (mesh.isMesh) {
        meshes++
        mesh.geometry.addEventListener('dispose', () => disposed++)
      }
    })
    assert.ok(meshes > 0)
    manager.update(m.x + 1000, m.z, fog, 0)
    assert.equal(manager.built.size, 1)
    assert.deepEqual(calls, ['add', 'remove'])
    manager.update(m.x, m.z, fog, 0)
    assert.deepEqual(calls, ['add', 'remove', 'add'])
    siteCache.set(key, { ...city, type: 'hamlet' })
    manager.update(m.x, m.z, fog, 0)
    assert.equal(manager.built.size, 0)
    assert.equal(manager.group.children.length, 0)
    assert.equal(disposed, meshes)
    assert.deepEqual(calls, ['add', 'remove', 'add', 'remove'])
    manager.silMat.dispose()
    manager.lightMat.dispose()
    siteCache.delete(key)
    checks += 12
  }
  const empty = new MegaManager(new THREE.Scene(), {
    staticBox: () => {
      throw Error('Коллизия башни в пустыне')
    },
  } as any)
  for (const [x, z] of [
    [0, 58],
    [330, -10],
    [0, -400],
    [900, 900],
    [-2500, 3200],
  ]) {
    empty.update(x, z, new THREE.Color('#9a9384'), 0)
    assert.equal(empty.built.size, 0)
    assert.equal(empty.group.children.length, 0)
    checks++
  }
  empty.silMat.dispose()
  empty.lightMat.dispose()
  console.log(`DESERT SKYLINE OK: ${checks} проверок — пустошь без башен; 3 городские модели, границы, коллизии и очистка`)
} finally {
  siteCache.clear()
  for (const [key, site] of saved) siteCache.set(key, site)
}
