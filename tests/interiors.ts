import './stubs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import * as THREE from 'three'
import { Chunk, World, lampIntensity, lampPriority } from '../src/engine/world'
import { furnitureMesh } from '../src/engine/models'
import { siteForCell, CHUNK } from '../src/engine/terrain'
import { siteSpecsFor, type Spec } from '../src/engine/sites'
import { Engine } from '../src/engine/engine'
import { X } from '../src/engine/ctx'
import { G } from '../src/game/store'

// Проверяем именно сборку чанка, не отдельно существующий furnitureMesh.
for (const [cx, cz] of [[0, 0], [5, -3], [-5, 3]]) {
  const scene = new THREE.Scene(), world = new World(scene, {} as any)
  const chunk = new Chunk(cx, cz), x = cx * CHUNK + 10, z = cz * CHUNK + 20
  const desk: Spec = { id: 'test-desk', k: 'furn', kind: 'desk', x, y: 2, z, ry: Math.PI / 2 }
  chunk.specs = [desk, { id: 'test-fire', k: 'furn', kind: 'barrelfire', x: x + 3, y: 2, z, ry: 0 }]
  world.chunks.set(chunk.key, chunk)
  ;(world as any).build(chunk)
  const expected = furnitureMesh('desk')!
  expected.position.set(x, 2, z); expected.rotation.y = desk.ry; expected.updateMatrixWorld(true)
  const lights: THREE.PointLight[] = []
  expected.traverse((o) => { if (o instanceof THREE.PointLight) lights.push(o) })
  for (const light of lights) {
    const p = light.getWorldPosition(new THREE.Vector3())
    const actual = chunk.lamps.find((l) => l.source === light.userData.lampKind)!
    assert.ok(actual, `нет источника ${light.userData.lampKind}`)
    assert.ok(p.distanceTo(new THREE.Vector3(actual.x, actual.y, actual.z)) < 1e-6, `потерян перенос чанка ${cx},${cz}`)
    assert.equal(actual.intensity, light.intensity)
    assert.equal(actual.distance, light.distance)
    assert.equal(actual.color, light.color.getHex())
    assert.ok(world.lampsNear(x, z, 4).some((l) => l.source === actual.source && Math.abs(l.x - actual.x) < 1e-6))
  }
  assert.equal(chunk.fires?.length, 1)
  assert.ok(chunk.lamps.some((l) => l.source === 'fire' && l.x === x + 3 && l.z === z), 'огонь должен иметь источник в том же чанке')
  // Раньше ранний break создавал только конусы: корпус бочки вообще пропадал.
  const barrel = furnitureMesh('barrelfire')!
  const shellMaterial = (barrel.children.find((o) => o instanceof THREE.Mesh) as THREE.Mesh).material
  assert.ok(chunk.group.children.some((o) => o instanceof THREE.Mesh && o.material === shellMaterial), 'нет корпуса очага')
  const owned = chunk.geos.length
  let disposed = 0, sparkMaterialDisposed = false
  for (const geo of chunk.geos) geo.addEventListener('dispose', () => { disposed++ })
  ;(chunk.fires![0].sparks.material as THREE.Material).addEventListener('dispose', () => { sparkMaterialDisposed = true })
  world.clearAll()
  assert.equal(disposed, owned)
  assert.ok(sparkMaterialDisposed)
  assert.equal(scene.children.length, 0)
}
console.log('ok   мебель: мировые координаты ±чанк, поворот, цвет/сила/радиус, свет и корпус очага, освобождение буферов')

// Настоящий движок не должен превращать монитор/настольную лампу в фонарь 60 / 30 м.
const e = new Engine()
e.lamps = Array.from({ length: 8 }, () => new THREE.PointLight(0xffffff, 0)); e.flash = new THREE.SpotLight(); e.maxLights = 2
const task = { x: 5, y: 1.1, z: 0, kind: 'amber' as const, source: 'task' as const, indoor: true, intensity: 8, distance: 5.5, color: 0xffd7a0, d: 5 }
const street = { x: 1, y: 4, z: 0, kind: 'amber' as const, d: 1 }
assert.ok(lampPriority(task, true) < lampPriority(street, true))
X.player = { pos: new THREE.Vector3(), flash: false } as any
X.phys = { raycast: () => ({ dist: 3 }) } as any
X.world = { lampsNear: () => [street, task] } as any
X.now = 0.25
const oldPower = G().flags.power
try {
  G().flags.power = 0
  e.updateLights(1)
  assert.equal(e.assigned[0].source, 'task')
  assert.equal(e.lamps[0].intensity, 8)
  assert.equal(e.lamps[0].distance, 5.5)
  assert.equal(e.lamps[0].color.getHex(), task.color)
  assert.equal(lampIntensity(task, 0, 0, 0), 8)
} finally { if (oldPower === undefined) delete G().flags.power; else G().flags.power = oldPower }
console.log('ok   пул света сохраняет параметры мебели и отдаёт рабочему свету приоритет внутри')

// Не-хабовые сайты сохраняют прежние ID, противников, геометрию, лут и замки.
// Приёмная-9 намеренно перестроена и проверяется отдельно в tests/hub.ts.
const specs: Spec[] = []
let hamlets = 0, labs = 0
for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
  const site = siteForCell(i, j); if (!site || site.type === 'hub') continue
  const all = [...siteSpecsFor(site).values()].flat()
  specs.push(...all.filter((s) => s.k !== 'lamp').sort((a, b) => a.id.localeCompare(b.id)))
  if (site.type === 'hamlet') {
    hamlets++
    for (const side of ['west', 'east']) {
      assert.ok(all.some((s) => s.id === `${site.id}:light-${side}` && s.ceil && s.kind === 'amber'))
    }
  }
  if (site.type === 'lab') { labs++; assert.ok(all.some((s) => s.k === 'lamp' && s.ceil && s.kind === 'white')) }
}
assert.ok(hamlets > 0 && labs > 0)
assert.equal(specs.length, 1030)
assert.equal(createHash('sha256').update(JSON.stringify(specs)).digest('hex'), 'ae1d40d91d9322709d7fccefe09b54ecbd2331d7c449dd419f882d9253a4ea27')
console.log('ok   1030 не-хабовых не-световых спецификаций не изменены: seed, постоянные ID, противники и лут')
console.log('\nINTERIORS OK')
