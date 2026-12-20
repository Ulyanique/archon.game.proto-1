import './stubs'
import assert from 'node:assert/strict'
import { roadGeometry, type RoadGeometry } from '../src/engine/roads/geometry'
import { roadsNear, roadJunctions } from '../src/engine/roads/network'
import { buildRoads } from '../src/engine/roads/render'
import { Chunk } from '../src/engine/world/chunk'
import { WorldActivatePhys } from '../src/engine/world/streaming-methods/activate-phys'

const cx = 0,
  cz = 0,
  ox = cx * 64,
  oz = cz * 64
const segments = roadsNear(ox + 32, oz + 32).filter(
  (s) => Math.floor((s.a.x + s.b.x) / 2 / 64) === cx && Math.floor((s.a.z + s.b.z) / 2 / 64) === cz,
)
const junctions = roadJunctions()
const expected = roadGeometry(segments, undefined, junctions, (j) => Math.floor(j.x / 64) === cx && Math.floor(j.z / 64) === cz)
const chunk = new Chunk(cx, cz)

assert.equal(buildRoads(chunk, false, 1), false, 'one work item cannot publish an incomplete chunk')
assert.equal(chunk.roadGeometryReady, false)
assert.deepEqual(chunk.roadGeometry, [], 'partial accumulators stay private to the builder')
assert.equal(WorldActivatePhys.call({} as never, chunk), false, 'collider activation rejects incomplete road data')
assert.equal(chunk.phys, false)
assert.equal(chunk.cols.length, 0, 'no collision owners can observe partial road data')

let turns = 1
while (!buildRoads(chunk, false, 1)) {
  turns++
  assert.equal(chunk.roadGeometryReady, false)
  assert.deepEqual(chunk.roadGeometry, [])
  assert.ok(turns < 10000, 'incremental road build must eventually finish')
}
assert.ok(turns > 1, 'fixture exercises multiple bounded turns')
assert.equal(chunk.roadGeometryReady, true)
assert.equal(chunk.roadGeometry.length, expected.length)
for (let i = 0; i < expected.length; i++) {
  const actual: RoadGeometry = chunk.roadGeometry[i]
  const reference: RoadGeometry = expected[i]
  assert.equal(actual.material, reference.material)
  assert.equal(actual.solid, reference.solid)
  assert.deepEqual(actual.vertices, reference.vertices, `${actual.material} vertices match synchronous output exactly`)
  assert.deepEqual(actual.indices, reference.indices, `${actual.material} indices match synchronous output exactly`)
}
assert.equal(buildRoads(chunk, false, 1), true, 'ready geometry is not needlessly rebuilt')
console.log(`INCREMENTAL ROAD GEOMETRY OK: ${segments.length} segments, ${turns} bounded turns, exact synchronous equivalence`)
