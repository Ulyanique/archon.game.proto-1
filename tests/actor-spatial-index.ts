import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import {
  invalidateActorSpatialIndex,
  queryActorsNear,
  rebuildActorSpatialIndex,
  updateActorSpatialIndex,
} from '../src/engine/actors/spatial-index'

type TestActor = { id: number; pos: THREE.Vector3 }
const actors: TestActor[] = []
for (let i = 0; i < 1200; i++) {
  const x = ((i * 7919) % 1703) - 850
  const z = ((i * 3571) % 1901) - 950
  actors.push({ id: i, pos: new THREE.Vector3(x + (i % 7) * 0.13, 0, z - (i % 11) * 0.07) })
}

const out: TestActor[] = []
const small = [
  { id: 2001, pos: new THREE.Vector3(-1, 0, 0) },
  { id: 2002, pos: new THREE.Vector3(1, 0, 0) },
  { id: 2003, pos: new THREE.Vector3(1.01, 0, 0) },
]
assert.deepEqual(queryActorsNear(small as any, 0, 0, 1, out as any).map((a) => Number(a.id)).sort(), [2001, 2002])
rebuildActorSpatialIndex(actors as any)
for (let query = 0; query < 80; query++) {
  const x = ((query * 127) % 1601) - 800
  const z = ((query * 311) % 1801) - 900
  const radius = [1.35, 25, 30, 45, 90][query % 5]
  const indexed = queryActorsNear(actors as any, x, z, radius, out as any).map((a) => Number(a.id)).sort((a, b) => a - b)
  const brute = actors
    .filter((a) => (a.pos.x - x) ** 2 + (a.pos.z - z) ** 2 <= radius * radius)
    .map((a) => a.id)
    .sort((a, b) => a - b)
  assert.deepEqual(indexed, brute, `radius query matches a full scan at case ${query}`)
}

const moved = actors[17]
const beforeKey = queryActorsNear(actors as any, moved.pos.x, moved.pos.z, 0.1, out as any).map((a) => Number(a.id))
assert.deepEqual(beforeKey, [moved.id])
moved.pos.set(2048, 0, -2048)
updateActorSpatialIndex(moved as any)
assert.deepEqual(queryActorsNear(actors as any, 2048, -2048, 0.1, out as any).map((a) => Number(a.id)), [moved.id])
assert.deepEqual(queryActorsNear(actors as any, 17, -17, 0.1, out as any), [])

const replacement = actors.slice(1)
invalidateActorSpatialIndex()
assert.deepEqual(
  queryActorsNear(replacement as any, replacement[0].pos.x, replacement[0].pos.z, 0.1, out as any).map((a) => Number(a.id)),
  [replacement[0].id],
  'array mutation/replacement invalidates the cached broad-phase',
)
console.log('ACTOR SPATIAL INDEX OK: 80 exact scans, negative coordinates, relocation and invalidation')
