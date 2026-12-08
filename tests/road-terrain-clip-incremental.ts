import assert from 'node:assert/strict'
import { clipTunnelTerrain, createTunnelTerrainClip } from '../src/engine/roads/terrain-cut'

const triangleCount = 240,
  vertices = new Float32Array(triangleCount * 9),
  indices = new Uint32Array(triangleCount * 3)
for (let triangle = 0; triangle < triangleCount; triangle++) {
  const offset = triangle * 9,
    x = triangle % 24,
    z = Math.floor(triangle / 24)
  vertices.set([x, 0, z, x + 0.3, 0, z, x, 0, z + 0.3], offset)
  indices.set([triangle * 3, triangle * 3 + 1, triangle * 3 + 2], triangle * 3)
}
const opening = (x: number) => x > 6 && x < 14,
  expected = clipTunnelTerrain(vertices, indices, opening),
  task = createTunnelTerrainClip(vertices, indices, opening)
assert.ok(task, 'a custom opening creates a clipping task')
assert.equal(task.done, false)
assert.equal(task.result, null, 'partial clip indices are never published')

let turns = 0
while (!task.done) {
  const before = task.progress.completed
  assert.equal(task.process(11), task.progress.completed === triangleCount)
  const work = task.progress.completed - before
  assert.ok(work > 0 && work <= 11, 'each turn clips at most its source-triangle budget')
  assert.equal(task.result === null, !task.done)
  turns++
}
assert.ok(turns > 1)
assert.deepEqual(task.result, expected, 'incremental clip preserves synchronous triangle ownership/order exactly')
assert.equal(task.progress.completed, triangleCount)
console.log(`INCREMENTAL TUNNEL TERRAIN CLIP OK: ${triangleCount} triangles in ${turns} bounded turns, exact facade equivalence`)
