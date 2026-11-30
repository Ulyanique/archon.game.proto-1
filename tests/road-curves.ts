import './stubs'
import assert from 'node:assert/strict'
import { roadNetwork, roadJunctions } from '../src/engine/roads/network'
import { joinRoadEndpoints } from '../src/engine/roads/joins'
import type { RoadRoute, RoadSegment } from '../src/engine/roads/types'
import { roadGeometry } from '../src/engine/roads/geometry'
import { heightAt } from '../src/engine/terrain/height'
const routes = roadNetwork(),
  js = roadJunctions()
const geometry = roadGeometry(
  routes.flatMap((r) => r.segments),
  undefined,
  js,
)
let seams = 0,
  flipped = 0,
  intrusions = 0,
  worst = 0,
  where: unknown
for (const r of routes)
  for (let i = 1; i < r.segments.length; i++) {
    const a = r.segments[i - 1],
      b = r.segments[i]
    if (!a.endOffset) continue
    assert.deepEqual(a.endOffset, b.startOffset)
    const pieces = [a, b].map((s) => roadGeometry([s], undefined, js, () => false))
    for (const material of ['asphalt', 'shoulder', 'marking']) {
      const vertices = pieces.map((p) => p.find((d) => d.material === material)?.vertices)
      if (!vertices[0] || !vertices[1]) continue
      const atSeam = (v: Float32Array) => {
        const out: string[] = []
        for (let k = 0; k < v.length; k += 3) {
          // Match every vertex on the shared oblique cross-section.
          const x = v[k] - a.b.x,
            z = v[k + 2] - a.b.z
          if (Math.abs(x * a.endOffset!.z - z * a.endOffset!.x) < 2e-4 && (material !== 'marking' || Math.hypot(x, z) > 1))
            out.push([v[k], v[k + 1], v[k + 2]].join(','))
        }
        return [...new Set(out)].sort()
      }
      const left = atSeam(vertices[0]),
        right = atSeam(vertices[1])
      if (left.length && right.length) assert.deepEqual(left, right, `${a.id}/${b.id} ${material}: exact shared section`)
    }
    seams++
  }
const gridHeight = (x: number, z: number) => {
  const gx = Math.floor(x / 2) * 2,
    gz = Math.floor(z / 2) * 2,
    u = (x - gx) / 2,
    v = (z - gz) / 2
  const a = heightAt(gx, gz),
    b = heightAt(gx + 2, gz),
    c = heightAt(gx, gz + 2),
    d = heightAt(gx + 2, gz + 2)
  return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v)
}
for (const g of geometry)
  if (['asphalt', 'shoulder'].includes(g.material))
    for (let i = 0; i < g.vertices.length; i += 9) {
      const v = g.vertices
      const normal = (v[i + 5] - v[i + 2]) * (v[i + 6] - v[i]) - (v[i + 3] - v[i]) * (v[i + 8] - v[i + 2])
      if (normal <= 1e-8) flipped++
      if (g.material !== 'asphalt') continue
      for (const weights of [
        [1 / 3, 1 / 3, 1 / 3],
        [0.998, 0.001, 0.001],
        [0.001, 0.998, 0.001],
        [0.001, 0.001, 0.998],
      ]) {
        const at = (axis: number) => weights.reduce((sum, w, k) => sum + w * v[i + k * 3 + axis], 0)
        const x = at(0),
          y = at(1),
          z = at(2)
        // Bridge/tunnel terrain is intentionally separate; inspect surface pavement.
        if (
          !routes.some((r) =>
            r.segments.some((s) => s.kind !== 'surface' && Math.hypot(x - (s.a.x + s.b.x) / 2, z - (s.a.z + s.b.z) / 2) < s.length / 2 + 6),
          )
        ) {
          const difference = gridHeight(x, z) - y
          if (difference > 0.001) intrusions++
          if (difference > worst) {
            worst = difference
            where = { x, y, z }
          }
        }
      }
    }
console.log({ seams, flipped, intrusions, worst, where })
assert.equal(flipped, 0, 'no inverted/degenerate curve faces')
assert.equal(intrusions, 0, 'the actual 2 m terrain triangles must not protrude through pavement')

const asphalt = geometry.find((g) => g.material === 'asphalt')!.vertices
const shoulders = geometry.find((g) => g.material === 'shoulder')!.vertices
let overlaps = 0
for (let i = 0; i < shoulders.length; i += 9)
  for (const w of [
    [1 / 3, 1 / 3, 1 / 3],
    [0.998, 0.001, 0.001],
    [0.001, 0.998, 0.001],
    [0.001, 0.001, 0.998],
  ]) {
    const x = w.reduce((sum, v, k) => sum + v * shoulders[i + k * 3], 0),
      z = w.reduce((sum, v, k) => sum + v * shoulders[i + k * 3 + 2], 0)
    for (let j = 0; j < asphalt.length; j += 9) {
      const ax = asphalt[j],
        az = asphalt[j + 2],
        bx = asphalt[j + 3],
        bz = asphalt[j + 5],
        cx = asphalt[j + 6],
        cz = asphalt[j + 8]
      if (x < Math.min(ax, bx, cx) || x > Math.max(ax, bx, cx) || z < Math.min(az, bz, cz) || z > Math.max(az, bz, cz)) continue
      const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz)
      const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / det,
        v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / det
      if (u > 1e-5 && v > 1e-5 && u + v < 1 - 1e-5) {
        overlaps++
        break
      }
    }
  }
console.log({ overlaps })
assert.equal(overlaps, 0, 'load-bearing shoulders must not overlap the carriageway on bends')
console.log(
  'ROAD CURVES OK: shared asphalt/shoulder/edge-line seams, split chunk builds, upward faces, terrain clearance and no shoulder/asphalt overlaps',
)

// Cross-route joins must also work when either route is stored in reverse order.
for (const reverseA of [false, true])
  for (const reverseB of [false, true]) {
    const make = (id: string, a: RoadSegment['a'], b: RoadSegment['b'], reverse: boolean): RoadRoute => ({
      id,
      cost: 0,
      expanded: 0,
      segments: [
        { id, a: reverse ? b : a, b: reverse ? a : b, length: Math.hypot(b.x - a.x, b.z - a.z), width: 6, chainage: 0, kind: 'surface' },
      ],
    })
    const corner = { x: 64, y: 0, z: 64 }
    const a = make('a', { x: 44, y: 0, z: 64 }, corner, reverseA),
      b = make('b', corner, { x: 74, y: 0, z: 74 }, reverseB)
    joinRoadEndpoints([a, b])
    const offset = a.segments[0][reverseA ? 'startOffset' : 'endOffset']!
    assert.ok(offset)
    for (const material of ['asphalt', 'shoulder']) {
      const seam = (route: RoadRoute) => {
        const v = roadGeometry(route.segments).find((d) => d.material === material)!.vertices,
          out: string[] = []
        for (let i = 0; i < v.length; i += 3)
          if (Math.abs((v[i] - 64) * offset.z - (v[i + 2] - 64) * offset.x) < 1e-4) out.push(`${v[i]},${v[i + 1]},${v[i + 2]}`)
        return [...new Set(out)].sort()
      }
      assert.deepEqual(seam(a), seam(b), 'cross-route section stays identical with reversed route order')
    }
  }
