import './stubs'
import assert from 'node:assert/strict'
import { Physics } from '../src/engine/physics'
import { Chunk } from '../src/engine/world/chunk'
import { WorldActivatePhys } from '../src/engine/world/streaming-methods/activate-phys'

const phys = await Physics.create()
const chunk = new Chunk(20, 20)
chunk.specs = []
chunk.roadGeometryReady = true
chunk.verts = new Float32Array([0, 0, 0, 1, 0, 0, 0, 0, 1])
chunk.idx = new Uint32Array([0, 2, 1])
chunk.roadGeometry = [
  { material: 'asphalt', vertices: chunk.verts, indices: chunk.idx, solid: true },
  { material: 'concrete', vertices: chunk.verts, indices: chunk.idx, solid: true },
]
const callbacks: string[] = []
const world = { phys, onActivate: (c: Chunk) => callbacks.push(c.key) }

// Zero is a deterministic soft deadline: finish one non-preemptible owner, then
// yield without publishing chunk readiness. Resume must neither duplicate nor skip it.
assert.equal(WorldActivatePhys.call(world as never, chunk, Infinity, 0), false)
assert.equal(chunk.phys, false)
assert.equal(chunk.physBuild.terrain, true)
assert.equal(chunk.physBuild.road, 0)
assert.equal(chunk.cols.length, 1)
assert.equal(phys.owners.size, 1)

assert.equal(WorldActivatePhys.call(world as never, chunk, Infinity, 0), false)
assert.equal(chunk.phys, false)
assert.equal(chunk.physBuild.road, 1)
assert.equal(chunk.cols.length, 2)
assert.equal(phys.owners.size, 2)

assert.equal(WorldActivatePhys.call(world as never, chunk, Infinity), true)
assert.equal(chunk.phys, true)
assert.equal(chunk.physBuild.road, 2)
assert.equal(chunk.cols.length, 3)
assert.equal(phys.owners.size, 3)
assert.deepEqual(callbacks, [chunk.key], 'activation callback runs once after the complete owner set')

for (const collider of chunk.cols) phys.removeCollider(collider)
assert.equal(phys.owners.size, 0)
phys.world.free()
console.log('CHUNK ACTIVATION SOFT BUDGET OK: yields between colliders, resumes once, publishes only complete owner set')
