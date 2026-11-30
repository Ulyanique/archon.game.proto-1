// CPU/memory bookkeeping only; not a GPU FPS benchmark.
import '../tests/stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Physics } from '../src/engine/physics'
import { boatPhysics } from '../src/engine/vehicles/boat/physics'
import { boatModel } from '../src/engine/vehicles/boat/model'
import { harborSpecs, HARBORS, berth } from '../src/engine/harbor/layout'
import { World } from '../src/engine/world/streaming'
const phys = await Physics.create(),
  a = berth(),
  scene = new THREE.Scene(),
  world = new World(scene, phys)
const t = performance.now()
world.warm(a.x, a.z, 1)
const warmMs = performance.now() - t
const model = boatModel()
let meshes = 0,
  triangles = 0,
  geometryBytes = 0
model.group.traverse((o) => {
  if (o instanceof THREE.Mesh) {
    meshes++
    triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3
    for (const at of Object.values(o.geometry.attributes)) geometryBytes += at.array.byteLength
  }
})
let boat = boatPhysics(phys, a.x, a.y, a.z, a.yaw)
for (let n = 0; n < 600; n++) {
  boat.step(1 / 60, { throttle: 0, steer: 0 })
  phys.step()
}
const times = []
for (let j = 0; j < 5; j++) {
  const start = performance.now()
  for (let n = 0; n < 600; n++) {
    boat.step(1 / 60, { throttle: 0, steer: 0 })
    phys.step()
  }
  times.push(performance.now() - start)
}
boat.dispose()
model.dispose()
world.clearAll()
assert.equal(phys.owners.size, 0)
const cycles = []
for (let i = 0; i < 3; i++) {
  const t = performance.now()
  world.warm(a.x, a.z, 1)
  const b = boatPhysics(phys, a.x, a.y, a.z, a.yaw),
    m = boatModel()
  b.dispose()
  m.dispose()
  world.clearAll()
  assert.equal(phys.owners.size, 0)
  assert.equal(world.chunks.size, 0)
  cycles.push(performance.now() - t)
}
console.log(
  JSON.stringify(
    {
      warm9chunksMs: warmMs,
      nearbyHull: { meshes, triangles, geometryBytes, colliders: 5 },
      landings: HARBORS.map((h) => ({ id: h.id, berthChunkSpecs: harborSpecs(Math.floor((h.x + 14) / 64), Math.floor(h.z / 64)).length })),
      physics600stepsMedianMs: times.sort((a, b) => a - b)[2],
      streamingCyclesMs: cycles,
      afterUnload: { owners: phys.owners.size, chunks: world.chunks.size, sceneChildren: scene.children.length },
    },
    null,
    2,
  ),
)
phys.world.free()
