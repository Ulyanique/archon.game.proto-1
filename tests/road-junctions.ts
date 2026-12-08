import './stubs'
import assert from 'node:assert/strict'
import { buildRoadJunctions, junctionHeightAt } from '../src/engine/roads/junctions'
import { roadGeometry } from '../src/engine/roads/geometry'
import { roadAt, roadJunctions, roadNetwork } from '../src/engine/roads/network'
import { roadbedHeight } from '../src/engine/roads/earthworks'
import type { RoadRoute } from '../src/engine/roads/types'
import { Physics } from '../src/engine/physics'
import { buggyPhysics } from '../src/engine/vehicles/buggy/physics'

function fixture(angles: number[], x = 0, z = 0): RoadRoute[] {
  return angles.map((angle, i) => {
    const dx = Math.cos(angle),
      dz = Math.sin(angle),
      a = { x, y: 0, z },
      m = { x: x + dx * 10, y: 0, z: z + dz * 10 },
      b = { x: x + dx * 60, y: 0, z: z + dz * 60 }
    return {
      id: `arm${i}`,
      expanded: 0,
      cost: 60,
      segments: [
        { id: `${i}:0`, a, b: m, kind: 'surface', length: 10, width: 6, chainage: 0 },
        { id: `${i}:1`, a: m, b, kind: 'surface', length: 50, width: 6, chainage: 10 },
      ],
    }
  })
}
function upward(v: Float32Array, i: number) {
  return (v[i + 5] - v[i + 2]) * (v[i + 6] - v[i]) - (v[i + 3] - v[i]) * (v[i + 8] - v[i + 2])
}
const fixtures = [
  fixture([0, Math.PI / 2, Math.PI]),
  fixture([0, (2 * Math.PI) / 3, (4 * Math.PI) / 3]),
  fixture([0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]),
  fixture([Math.PI, (3 * Math.PI) / 2, (7 * Math.PI) / 4], 64, 64),
]
for (const routes of [...fixtures, roadNetwork()]) {
  const js = buildRoadJunctions(routes),
    segments = routes.flatMap((r) => r.segments)
  for (const j of js) {
    const patch = roadGeometry([], () => 0, [j])
    for (const d of patch)
      for (let i = 0; i < d.vertices.length; i += 9) {
        assert.ok(upward(d.vertices, i) > 1e-8, `${d.material}: no reversed/degenerate junction faces`)
        const v = d.vertices,
          x = (v[i] + v[i + 3] + v[i + 6]) / 3,
          z = (v[i + 2] + v[i + 5] + v[i + 8]) / 3
        const h = junctionHeightAt(j, x, z)
        if (d.material === 'shoulder') assert.equal(h, null, 'shoulder must not cross asphalt')
        if (d.material === 'asphalt') {
          assert.notEqual(h, null, 'fan is contained in footprint')
          assert.ok(Math.abs((v[i + 1] + v[i + 4] + v[i + 7]) / 3 - h! - 0.06) < 1e-5, 'query matches physical triangle')
        }
      }
    // Every arm opening coincides with the end of the retained ribbon (including reversed routes).
    for (const a of j.arms) {
      const x = j.x + a.dx * j.reach,
        z = j.z + a.dz * j.reach
      assert.ok(Math.abs(junctionHeightAt(j, x, z)! - a.endY) < 1e-6)
      for (const side of [-1, 1]) {
        const px = x - a.dz * a.half * side,
          pz = z + a.dx * a.half * side
        const retained = roadGeometry(
          segments,
          () => 0,
          js,
          () => false,
        ).find((d) => d.material === 'asphalt')!.vertices
        let seam = false
        for (let k = 0; k < retained.length; k += 3)
          if (Math.hypot(retained[k] - px, retained[k + 2] - pz) < 1e-4 && Math.abs(retained[k + 1] - a.endY - 0.06) < 1e-5) seam = true
        assert.ok(seam, 'no gap or crown step at approach cut')
      }
    }
  }
  // Emission split into chunk owners must be identical in size to a single combined build;
  // every chunk receives global topology even if the node itself belongs to its neighbour.
  const total = roadGeometry(segments, () => 0, js).reduce((n, d) => n + d.vertices.length, 0)
  const chunks = new Set(segments.map((s) => `${Math.floor((s.a.x + s.b.x) / 128)},${Math.floor((s.a.z + s.b.z) / 128)}`))
  js.forEach((j) => chunks.add(`${Math.floor(j.x / 64)},${Math.floor(j.z / 64)}`))
  let split = 0
  for (const key of chunks) {
    const owner = (x: number, z: number) => `${Math.floor(x / 64)},${Math.floor(z / 64)}` === key
    split += roadGeometry(
      segments.filter((s) => owner((s.a.x + s.b.x) / 2, (s.a.z + s.b.z) / 2)),
      () => 0,
      js,
      (j) => owner(j.x, j.z),
    ).reduce((n, d) => n + d.vertices.length, 0)
  }
  assert.equal(split, total, 'no duplicate/missing chunk patch')
}
const crossJ = buildRoadJunctions(fixtures[2])[0]
assert.equal(junctionHeightAt(crossJ, 5, 5), null, 'old radius-six asphalt petal is gone')
assert.equal(junctionHeightAt(buildRoadJunctions(fixtures[0])[0], 0, -4), null, 'T has a straight back edge, no asphalt bulb')
assert.equal(junctionHeightAt(roadJunctions()[1], 108, 116), null, 'the screenshot junction has no rear circular petal')
for (const j of roadJunctions())
  for (let z = j.bounds.minZ; z <= j.bounds.maxZ; z += 0.75)
    for (let x = j.bounds.minX; x <= j.bounds.maxX; x += 0.75) {
      const y = junctionHeightAt(j, x, z)
      if (y === null) continue
      assert.ok(Math.abs(roadAt(x, z)!.y - y) < 1e-8)
      assert.ok(Math.abs(roadbedHeight(x, z, 123) - y) < 1e-8, 'earthworks use the same contour, not a circular pad')
    }
// The 5 m earthwork blend must not override the longitudinal grade beyond a cut.
for (const j of roadJunctions())
  for (const a of j.arms)
    for (const extra of [0.01, 0.5, 1, 2, 3, 4, 5, 6]) {
      const x = j.x + a.dx * (j.reach + extra),
        z = j.z + a.dz * (j.reach + extra)
      const actual = roadAt(x, z)!
      assert.ok(Math.abs(roadAt(x, z, 5)!.y - actual.y) < 1e-8, 'padding cannot override approach grade')
      assert.ok(Math.abs(roadbedHeight(x, z, 123) - actual.y) < 1e-8, 'no earthwork lip behind the patch')
    }
// Real suspension-driven continuous crossings in both axes, not teleporting through a seam.
for (const heading of [0, Math.PI / 2]) {
  const physics = await Physics.create()
  const routes = fixtures[2],
    js = buildRoadJunctions(routes)
  for (const d of roadGeometry(
    routes.flatMap((r) => r.segments),
    () => 0,
    js,
  ))
    if (d.solid) physics.staticTrimesh(d.vertices, d.indices, { kind: 'static' })
  const dx = Math.sin(heading),
    dz = Math.cos(heading),
    car = buggyPhysics(physics, -dx * 25, 0.9, -dz * 25, heading)
  let maxY = -Infinity,
    minY = Infinity
  for (let t = 0; t < 420; t++) {
    car.step(1 / 60, { throttle: t < 120 ? 0 : 1, steer: 0, brake: false, parking: t < 120 })
    physics.step()
    if (t > 120) {
      const y = car.body.translation().y
      minY = Math.min(minY, y)
      maxY = Math.max(maxY, y)
    }
  }
  const p = car.body.translation()
  assert.ok(p.x * dx + p.z * dz > 15, 'buggy crosses the entire junction on wheel forces')
  assert.ok(minY > 0.35 && maxY < 0.95, 'no falling or launch at patch/approach seam')
  car.dispose()
  physics.world.free()
}
console.log('ROAD JUNCTIONS OK: T/Y/cross/acute, real network, normals, shoulders, shared heights, chunk ownership, suspension crossings')
