// Контракт чистого переноса: хеши геометрии/поз/материалов и процедурных данных
// зафиксированы ДО декомпозиции b403e2b. Обновление не входит в обычный npm test.
import './stubs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import * as THREE from 'three'
import * as models from '../src/engine/models'
import { kitMesh, bulbFixture, consoleAssembly, humanDoorLeaf, disposeAssembly } from '../src/engine/assemblies'
import type { KitKind } from '../src/engine/kit-contract'
import { materials } from '../src/engine/materials'
import { finishPixels } from '../src/engine/finishes'
import { wearPixels } from '../src/engine/weathering'
import { groundLayerPixels, groundMaskPixels } from '../src/engine/ground-surfaces'
import { WEAPONS, FISTS } from '../src/game/data'
import { siteSpecsFor } from '../src/engine/sites'
import { siteForCell } from '../src/engine/terrain'
const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex')
const bytes = (a: ArrayBufferView) =>
  createHash('sha256')
    .update(new Uint8Array(a.buffer, a.byteOffset, a.byteLength))
    .digest('hex')
const material = (m: THREE.Material): unknown => {
  const out: Record<string, unknown> = { type: m.type, name: m.name }
  for (const k of [
    'color',
    'emissive',
    'emissiveIntensity',
    'roughness',
    'metalness',
    'opacity',
    'transparent',
    'side',
    'depthWrite',
    'alphaTest',
    'vertexColors',
    'bumpScale',
  ]) {
    const v = (m as any)[k]
    out[k] = v?.isColor ? v.toArray() : v
  }
  for (const k of ['map', 'roughnessMap', 'bumpMap']) {
    const t = (m as any)[k] as THREE.Texture | undefined
    if (t) {
      const image = t.image as { width?: number; height?: number; data?: Uint8Array }
      out[k] = {
        colorSpace: t.colorSpace,
        wrapS: t.wrapS,
        wrapT: t.wrapT,
        repeat: t.repeat.toArray(),
        size: [image?.width, image?.height],
        data: image?.data ? bytes(image.data) : undefined,
      }
    }
  }
  return out
}
const mesh = (root: THREE.Object3D) => {
  const nodes: unknown[] = []
  root.traverse((o) => {
    const m = o as THREE.Mesh
    nodes.push({
      type: o.type,
      name: o.name,
      p: o.position.toArray(),
      q: o.quaternion.toArray(),
      s: o.scale.toArray(),
      visible: o.visible,
      geometry: m.geometry
        ? {
            index: m.geometry.index ? bytes(m.geometry.index.array) : null,
            attributes: Object.fromEntries(
              Object.entries(m.geometry.attributes).map(([k, a]) => [
                k,
                { size: a.itemSize, normalized: a.normalized, data: bytes(a.array) },
              ]),
            ),
          }
        : undefined,
      material: m.material ? (Array.isArray(m.material) ? m.material.map(material) : material(m.material)) : undefined,
    })
  })
  return hash(nodes)
}
const result: Record<string, string> = {}
for (const [name, m] of Object.entries(materials())) result['material:' + name] = hash(material(m))
for (const kind of ['limePlaster', 'castConcrete', 'paintedSteel'] as const) {
  const p = finishPixels(kind)
  result['finish:' + kind] = hash([bytes(p.color), bytes(p.roughness), bytes(p.height)])
}
for (const kind of ['rain', 'splash', 'repair', 'rust', 'shoe', 'paintChip', 'dust'] as const)
  for (let v = 0; v < 4; v++) result[`wear:${kind}:${v}`] = bytes(wearPixels(kind, v))
for (const kind of ['dust', 'packed', 'gravel'] as const) result['ground:' + kind] = bytes(groundLayerPixels(kind))
result['ground:mask'] = bytes(groundMaskPixels())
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
for (const kind of kinds) for (let v = 0; v < 4; v++) result[`kit:${kind}:${v}`] = mesh(kitMesh(kind, v))
for (const [name, build] of Object.entries({
  humanoid: () => models.humanoid({ color: '#547160', accent: '#9e7f54', skin: '#bd9871' }),
  robot: () => models.humanoid({ color: '#547160', accent: '#9e7f54', skin: '#bd9871', robot: true, heavy: true }),
  hound: () => models.hound('#63584a', '#95876c'),
  swarm: () => models.swarmBeast('#63584a', '#95876c'),
  drone: () => models.drone('#63584a', '#95876c'),
  turret: () => models.turret('#63584a', '#95876c'),
}))
  result['actor:' + name] = mesh(build().group)
for (const kind of ['table', 'chair', 'shelf', 'bed', 'lockerbank', 'desk', 'cratebox', 'stove', 'barrelfire']) {
  const g = models.furnitureMesh(kind)
  if (g) result['furniture:' + kind] = mesh(g)
}
for (const kind of ['jobs', 'generator', 'vending', 'medstation', 'intercom', 'breaker_ext', 'breaker_main', 'router', 'unknown']) {
  const m = models.deviceMesh(kind)
  result['device:' + kind] = hash([m.size, mesh(m.g)])
  disposeAssembly(m.g)
}
for (const w of [...Object.values(WEAPONS), FISTS]) {
  const g = models.weaponModel(w)
  result['weapon:' + w.id] = mesh(g.group)
  models.disposeWeaponModel(g.group)
}
for (const [name, g] of Object.entries({
  crate: models.crateMesh(),
  barrel: models.barrelMesh('fuel'),
  pickup: models.pickupMesh('component'),
  locker: models.lockerMesh(),
  terminal: models.terminalMesh().g,
  door: models.doorMesh(1.4, 2.8),
  humanDoor: humanDoorLeaf(1.4, 2.8),
  bulb: bulbFixture(),
  console: consoleAssembly().g,
}))
  result['prop:' + name] = mesh(g)
for (const [x, z] of [
  [0, 0],
  [0, 1],
  [1, 0],
  [-1, 0],
  [0, -1],
  [2, -3],
  [-3, 1],
]) {
  const s = siteForCell(x, z)
  if (s) result[`site:${x}:${z}`] = hash([...siteSpecsFor(s).values()])
}
const fixture = new URL('./fixtures/modularity.json', import.meta.url)
if (process.env.RECORD_MODULARITY === '1') writeFileSync(fixture, JSON.stringify(result, null, 2) + '\n')
else assert.deepEqual(result, JSON.parse(readFileSync(fixture, 'utf8')), 'декомпозиция изменила процедурный результат')
console.log(`MODULARITY OK: ${Object.keys(result).length} точных контрактов до/после`)
