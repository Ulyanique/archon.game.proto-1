import assert from 'node:assert/strict'
import { MINE } from '../src/engine/subsurface/layout'
import { createMineTerrainCut, cutMineTerrain } from '../src/engine/subsurface/terrain-cut'
import { Chunk } from '../src/engine/world/chunk'
import { prepareTerrain } from '../src/engine/world/chunk-build/terrain'

const resolution = 32,
  side = resolution + 1,
  vertices = new Float32Array(side * side * 3),
  colors = new Float32Array(side * side * 3),
  uv = new Float32Array(side * side * 2),
  indices = new Uint32Array(resolution * resolution * 6),
  ox = MINE.x - 32,
  oz = MINE.z - 64
for (let z = 0; z <= resolution; z++)
  for (let x = 0; x <= resolution; x++) {
    const vertex = z * side + x,
      point = vertex * 3
    vertices[point] = ox + x * 2
    vertices[point + 1] = MINE.floor + ((x + z) % 3) * 0.02
    vertices[point + 2] = oz + z * 2
    colors[point] = x / resolution
    colors[point + 1] = z / resolution
    colors[point + 2] = 0.5
    uv[vertex * 2] = x / resolution
    uv[vertex * 2 + 1] = z / resolution
  }
let next = 0
for (let z = 0; z < resolution; z++)
  for (let x = 0; x < resolution; x++) {
    const a = z * side + x,
      b = a + 1,
      c = a + side,
      d = c + 1
    indices[next++] = a
    indices[next++] = c
    indices[next++] = b
    indices[next++] = b
    indices[next++] = c
    indices[next++] = d
  }

const expected = cutMineTerrain(vertices, indices, colors, uv),
  task = createMineTerrainCut(vertices, indices, colors, uv)
assert.ok(expected && task, 'fixture must cross the authored mine portal/floor footprint')
assert.equal(task.done, false)
const limit = 17
let calls = 0
while (!task.done) {
  const before = task.progress.completed
  task.process(limit)
  const done = task.progress.completed - before
  assert.ok(done > 0 && done <= limit, 'each incremental turn consumes only its declared triangle budget')
  calls++
}
assert.ok(calls > 1)
assert.deepEqual(task.result!.vertices, expected.vertices)
assert.deepEqual(task.result!.indices, expected.indices)
assert.deepEqual(task.result!.colors, expected.colors)
assert.deepEqual(task.result!.uv, expected.uv)

const terrainChunk = new Chunk(Math.floor(MINE.x / 64), Math.floor((MINE.z - 64) / 64)),
  chunkX = terrainChunk.cx * 64,
  chunkZ = terrainChunk.cz * 64
let terrainTurns = 0,
  ready = false
while (!ready && terrainTurns < 100) {
  ready = prepareTerrain(terrainChunk, chunkX, chunkZ, 16)
  terrainTurns++
  if (!ready) assert.equal(terrainChunk.verts, null, 'partially cut mine terrain is never published as collidable')
}
assert.ok(ready && terrainChunk.verts && terrainChunk.idx && terrainChunk.terrainColors && terrainChunk.terrainUv)
assert.ok(terrainTurns > 16, 'real terrain chunk yields across its mine-subtraction triangle batches')
assert.ok(terrainChunk.idx!.every((index) => index < terrainChunk.verts!.length / 3))

console.log(
  `CHUNK TERRAIN CUT OK: ${calls} bounded cut turns, bit-identical output; real mine terrain publishes only after ${terrainTurns} work turns`,
)
