import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { holdWeapon } from '../src/engine/anim/hold'
import { limpPose } from '../src/engine/anim/limp'
import { enemyModel } from '../src/engine/actors/spawning/enemy-model'
import { drone, hound, humanoid, swarmBeast, turret, type ActorModel } from '../src/engine/models'
import { NPC_LOOKS } from '../src/engine/models/actors/looks'
import { FIGURE } from '../src/engine/models/actors/parts/figure'
import { lookOf } from '../src/engine/models/actors/stock'
import { chamfer } from '../src/engine/models/sculpt'
import { ENEMIES } from '../src/game/data'
import { NPCS } from '../src/game/story'

const meshes = (model: ActorModel) => { const list: THREE.Mesh<THREE.BufferGeometry>[] = []; model.group.traverse((node) => { if (node instanceof THREE.Mesh) list.push(node as THREE.Mesh<THREE.BufferGeometry>) }); return list }
const triangles = (list: THREE.Mesh<THREE.BufferGeometry>[]) => list.reduce((sum, { geometry }) => sum + (geometry.index?.count ?? geometry.getAttribute('position').count) / 3, 0)
const settler = (who: string) => humanoid({ color: '#5d4a3a', accent: '#7a4a32', skin: '#b08a6a', who })
const fighter = () => humanoid({ color: '#5d4a3a', accent: '#7a4a32', skin: '#b08a6a', fighter: true, weapon: 'w_smg', who: 'боец' })

// Склад: копии делят геометрию, но не позу; разные имена дают разный облик.
{
  const a = settler('a'), b = settler('a'), other = settler('b')
  meshes(a).forEach((mesh, i) => assert.strictEqual(mesh.geometry, meshes(b)[i]!.geometry))
  a.legs[0]!.rotation.x = 1
  assert.ok(Math.abs(b.legs[0]!.rotation.x) < 1e-9, 'поза одной копии не трогает другую')
  assert.ok(a.legs[0] !== b.legs[0] && a.group.getObjectById(a.legs[0]!.id) === a.legs[0], 'ссылки ведут в свою копию')
  assert.notStrictEqual(meshes(a)[0]!.geometry, meshes(other)[0]!.geometry)
  assert.equal(lookOf('e3_5', 4), lookOf('e3_5', 4))
}
// Каждая модель: конечные вершины, мало вызовов, вдали вдвое легче и возвращается обратно.
const all: Record<string, ActorModel> = { hound: hound('#3a4636', '#a8ff7a'), swarm: swarmBeast('#3a4a3c', '#8aff4a'), drone: drone('#33383c', '#ff4a2a'), turret: turret('#34383a', '#ff3a1a'), settler: settler('a') }
for (const def of Object.values(ENEMIES)) for (const look of [0, 1, 2, 3]) all[`${def.id}:${look}`] = enemyModel(def, look)
for (const [id, npc] of Object.entries(NPCS)) all[id] = humanoid({ color: npc.color, accent: npc.color, skin: npc.skin, robot: npc.robot, who: id, look: NPC_LOOKS[id] })
for (const [name, model] of Object.entries(all)) {
  const list = meshes(model), full = triangles(list), before = list.map(({ geometry }) => geometry)
  for (const { geometry } of list) for (const attribute of [geometry.getAttribute('position'), geometry.getAttribute('normal')]) assert.ok(attribute.array.every(Number.isFinite), `${name}: в геометрии нет NaN`)
  assert.ok(list.length <= 17, `${name}: ${list.length} вызовов`)
  assert.ok(full > 2000 && full < 26000, `${name}: ${full} треугольников`)
  model.distant!(true)
  assert.ok(triangles(list) < full * 0.85, `${name}: вдали легче, ${full} → ${triangles(list)}`)
  model.distant!(false)
  list.forEach((mesh, i) => assert.strictEqual(mesh.geometry, before[i], `${name}: подробная модель вернулась`))
  model.group.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(model.group)
  if (model.kind !== 'drone') assert.ok(Math.abs(box.min.y) < 0.03 * model.group.scale.y + 0.01, `${name}: стоит на земле, низ ${box.min.y.toFixed(3)}`)
}
// У каждого именного жителя, кроме робота, облик задан вручную.
for (const [id, npc] of Object.entries(NPCS)) assert.ok(npc.robot || NPC_LOOKS[id], `облик ${id}`)

// Хват: кисти на оружии при любом прицеливании, отдаче и перезарядке; кости не растягиваются.
{
  const model = fighter(), wrist = new THREE.Vector3(), palm = (i: number) => { model.group.updateMatrixWorld(true); return model.elbows![i]!.localToWorld(wrist.set(0, -FIGURE.foreArm + 0.005, 0)).clone() }
  for (const aim of [0, 0.3, 0.7, 1]) for (const kick of [0, 1]) {
    holdWeapon(model, aim, kick, 0)
    assert.ok(palm(0).distanceTo(model.gun!.getWorldPosition(new THREE.Vector3())) < 0.02, `рукоять, прицел ${aim}`)
    const along = model.gun!.worldToLocal(palm(1))
    assert.ok(Math.hypot(along.x, along.y - 0.075) < 0.03 && along.z > 0.15, `цевьё, прицел ${aim}: ${along.toArray().map((v) => v.toFixed(2))}`)
  }
  for (let load = 0; load <= 1; load += 0.1) { holdWeapon(model, 1, 0, load); assert.ok([...model.arms, ...model.elbows!].every(({ quaternion: q }) => [q.x, q.y, q.z, q.w].every(Number.isFinite))) }
  holdWeapon(model, 1, 0, 0)
  const bore = new THREE.Vector3(0, 0, 1).applyQuaternion(model.gun!.getWorldQuaternion(new THREE.Quaternion()))
  assert.ok(bore.z > 0.99, 'вскинутый ствол смотрит вперёд')
  limpPose(model)
  assert.equal(model.gun!.visible, false)
}
// Фаска: замкнутая коробка своего размера, грани смотрят наружу.
{
  const box = chamfer(0.2, 0.1, 0.3, 0.02), at = box.getAttribute('position'), index = box.index!, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()
  box.computeBoundingBox()
  assert.deepEqual(box.boundingBox!.getSize(a).toArray().map((v) => +v.toFixed(3)), [0.2, 0.1, 0.3])
  let volume = 0
  for (let i = 0; i < index.count; i += 3) { a.fromBufferAttribute(at, index.getX(i)); b.fromBufferAttribute(at, index.getX(i + 1)); c.fromBufferAttribute(at, index.getX(i + 2)); volume += a.dot(b.clone().cross(c)) / 6 }
  assert.ok(volume > 0.2 * 0.1 * 0.3 * 0.9 && volume < 0.006, `объём ${volume}`)
  assert.equal(index.count / 3, 44)
}
console.log(`ACTORS OK: ${Object.keys(all).length} обликов, склад, дальняя модель, хват, падение`)
