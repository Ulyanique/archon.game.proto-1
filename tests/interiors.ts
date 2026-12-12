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
import { disposeAssembly, kitMesh } from '../src/engine/assemblies'
import { buildBedDetails } from '../src/engine/home/details'
import { updateBedQuilt } from '../src/engine/home/cloth-simulation'
import { buildBathroomFixtures, buildWindowCurtains } from '../src/engine/home/props'
import { mat } from '../src/engine/materials'
import { bedStitch, bedTextile, linen } from '../src/engine/assemblies/resources'
import { cellular2Periodic } from '../src/engine/noise/cellular'

// Процедурные cellular-поля остаются детерминированными и бесшовными при повторе текстуры.
{
  const sample = cellular2Periodic(2.375, 6.125, 8, 8, 0x51a7)
  assert.equal(sample, cellular2Periodic(2.375, 6.125, 8, 8, 0x51a7))
  assert.equal(sample, cellular2Periodic(10.375, -1.875, 8, 8, 0x51a7))
  assert.notEqual(sample, cellular2Periodic(2.375, 6.125, 8, 8, 0x51a8))
  assert.ok(sample >= 0 && sample <= 1)
  assert.throws(() => cellular2Periodic(0, 0, 0, 8), RangeError)
}
console.log('ok   процедурный cellular-шум детерминирован и бесшовен')

// Домашние модели сохраняют читаемую составную форму после статической сборки.
{
  const tile = mat('bathTile') as THREE.MeshStandardMaterial
  assert.ok(tile.map && tile.bumpMap && tile.roughnessMap, 'плитка должна иметь цвет, микрорельеф и roughness-карту')
  assert.ok(tile.roughness > 0.3 && tile.roughness < 0.6 && tile.metalness < 0.05)
  const bath = buildBathroomFixtures()
  const bathParts = bath.userData.parts as string[]
  assert.ok(bathParts.includes('wc-bowl-shell') && bathParts.includes('wc-seat-ring') && bathParts.includes('wc-water-surface'))
  assert.ok(bathParts.includes('shower-curtain-pleated'), 'штора должна оставаться отдельной объёмной моделью со складками')
  assert.ok(bath.children.some((o) => o instanceof THREE.Mesh && (o.geometry.getAttribute('position')?.count ?? 0) > 500), 'сборка ванной должна сохранить детальную геометрию')
  disposeAssembly(bath)
  assert.ok(bedTextile.map && bedTextile.bumpMap && bedTextile.map !== linen.map, 'покрывало должно иметь собственную карту стёжки и микрорельефа')
  assert.ok(bedStitch.color.getHex() !== bedTextile.color.getHex(), 'нитка должна быть немного темнее ткани')
  const bed = buildBedDetails()
  assert.ok((bed.userData.parts as string[]).includes('quilted-cover'))
  assert.ok((bed.userData.parts as string[]).includes('bed-slat'), 'матрас должен лежать на реальных поперечных рейках каркаса')
  assert.ok(!(bed.userData.parts as string[]).includes('bed-skirt-side'), 'не должно оставаться неподдержанной декоративной юбки')
  assert.ok((bed.userData.parts as string[]).includes('mattress-shell'))
  assert.ok((bed.userData.parts as string[]).includes('headboard-upholstery'))
  assert.ok((bed.userData.parts as string[]).includes('bed-side-rail'), 'боковые рейки должны связывать изголовье с изножьем и поддерживать матрас')
  assert.ok((bed.userData.parts as string[]).includes('pillow-left') && (bed.userData.parts as string[]).includes('pillow-right'))
  const quilt = bed.getObjectByName('quilted-cover') as THREE.Mesh
  assert.ok(quilt?.isMesh && quilt.userData.restingFabricSurface, 'покрывало должно быть отдельной детальной тканевой поверхностью в устойчивом покое')
  const quiltPositions = quilt.geometry.getAttribute('position').array as Float32Array
  const quiltSurfaceVertices = 27 * 29
  assert.equal(quiltPositions.length / 3, quiltSurfaceVertices * 2, 'покрывало должно иметь закрытый верх и мягкую подкладку')
  const initial = quiltPositions.slice()
  const bedScene = new THREE.Scene()
  bedScene.add(bed)
  for (let i = 0; i < 30; i++) updateBedQuilt(0.05)
  assert.deepEqual(quiltPositions, initial, 'не потревоженное покрывало не должно самопроизвольно шевелиться')
  assert.ok(quiltPositions.every(Number.isFinite), 'геометрия ткани остаётся численно устойчивой')
  for (let vertex = 0; vertex < quiltPositions.length / 3; vertex++) {
    const i = vertex * 3
    assert.ok(quiltPositions[i + 1] >= 0.035, 'ткань не проваливается сквозь пол')
    if (vertex < quiltSurfaceVertices && Math.abs(quiltPositions[i]) <= 0.44) {
      assert.ok(quiltPositions[i + 1] >= 0.772, 'верх покрывала над матрасом не проваливается сквозь его поверхность')
    }
  }
  const centerVertex = 14 * 27 + 13
  const centerNode = centerVertex * 3 + 1
  assert.ok(quiltPositions[centerNode] >= 0.773, `ткань не проваливается сквозь поверхность матраса: y=${quiltPositions[centerNode]}`)
  assert.ok(Math.abs(quiltPositions[centerNode] - quiltPositions[(centerVertex + quiltSurfaceVertices) * 3 + 1] - 0.016) < 1e-5, 'у покрывала есть непрерывная мягкая толщина')
  bedScene.remove(bed)
  updateBedQuilt(1 / 60)
  disposeAssembly(bed)
  const curtains = buildWindowCurtains(1.5)
  assert.ok((curtains.userData.parts as string[]).includes('drape-upper-pleated'))
  assert.ok((curtains.userData.parts as string[]).includes('drape-lower-pleated'))
  disposeAssembly(curtains)
  const sink = kitMesh('sink', 1)
  assert.ok(sink.getObjectByName('basin-shell'), 'умывальник должен быть полой керамической чашей')
  assert.ok(sink.getObjectByName('faucet-spout-segment') && sink.getObjectByName('tap-lever'))
}
console.log('ok   плиточный finish, полая керамическая раковина, мягкие складки штор и постельные модели собираются')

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
