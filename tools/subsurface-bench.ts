import { X } from '../src/engine/ctx'
import { spawnMineWorksite } from '../src/engine/subsurface/worksite'
import { despawnChunk } from '../src/engine/interact/despawning'
// CPU only: Canvas stub, not a GPU/FPS benchmark.
import '../tests/stubs'
import * as THREE from 'three'
import { Physics } from '../src/engine/physics'
import { World } from '../src/engine/world/streaming'
import { MINE, mineEnd, mineSectionAt } from '../src/engine/subsurface/layout'
const phys = await Physics.create(),
  scene = new THREE.Scene(),
  world = new World(scene, phys)
X.scene = scene
X.phys = phys
X.world = world
X.interactables = []
X.actors = []
X.props = []
X.doors = []
X.lifts = []
X.propMods = {}
world.onActivate = (c) => spawnMineWorksite(c.cx, c.cz, c.key)
world.onDeactivate = (c) => despawnChunk(c.key)
const result: unknown[] = []
for (const [x, z] of [
  [0, 58],
  [MINE.x, MINE.z],
  [mineEnd.x, mineEnd.z],
]) {
  const start = performance.now()
  world.warm(x, z, 1)
  let meshes = 0,
    triangles = 0,
    bytes = 0
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    meshes++
    triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3
    for (const a of Object.values(o.geometry.attributes)) bytes += a.array.byteLength
    bytes += o.geometry.index?.array.byteLength ?? 0
  })
  result.push({
    x,
    z,
    warmMs: performance.now() - start,
    meshes,
    triangles,
    geometryBytes: bytes,
    colliders: phys.world.colliders.len(),
  })
  world.clearAll()
}
let checksum = 0
const times = []
for (let r = 0; r < 5; r++) {
  const t = performance.now()
  for (let i = 0; i < 10000; i++)
    checksum += mineSectionAt(MINE.x + 32 + Math.cos(i) * 30, 109 + (i % 150), MINE.z - 150 + Math.sin(i) * 30)?.distance ?? 0
  times.push(performance.now() - t)
}
console.log(
  JSON.stringify(
    {
      chunks: result,
      queries: 10000,
      medianQueryMs: times.sort((a, b) => a - b)[2],
      checksum,
    },
    null,
    2,
  ),
)
phys.world.free()
