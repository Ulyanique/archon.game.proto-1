// npx tsx tools/transport-bench.ts — CPU only, not a GPU/FPS claim.
// Canvas stub is only for counting model triangles; no rendering is measured.
import '../tests/stubs'
import assert from 'node:assert/strict'
import { roadAt, roadNetwork, projectRoad, roadJunctions } from '../src/engine/roads/network'
import { buggyModel } from '../src/engine/vehicles/buggy/model'
import { Physics } from '../src/engine/physics'
import { buggyPhysics } from '../src/engine/vehicles/buggy/physics'

const start = performance.now(),
  routes = roadNetwork(),
  coldMs = performance.now() - start
const segments = routes.flatMap((r) => r.segments)
// The linear brute-force baseline has no junction footprint. Compare only ordinary
// segments; tests/road-junctions.ts checks the richer junction query against triangles.
const points = Array.from({ length: 12000 }, (_, i) => ({ x: ((i * 37) % 1800) - 700, z: ((i * 71) % 1800) - 700 })).filter((p) =>
  roadJunctions().every((j) => Math.hypot(p.x - j.x, p.z - j.z) > j.reach + 12),
)
function naive(x: number, z: number) {
  let best: ReturnType<typeof projectRoad> | null = null
  for (const s of segments) {
    const p = projectRoad(s, x, z)
    if (p.distance <= s.width / 2 + 5 && (!best || p.distance < best.distance)) best = p
  }
  return best
}
for (const p of points) assert.ok(Math.abs((roadAt(p.x, p.z, 5)?.y ?? 0) - (naive(p.x, p.z)?.y ?? 0)) < 1e-9)
function sample(fn: () => void) {
  const times: number[] = []
  for (let i = 0; i < 5; i++) {
    const t = performance.now()
    fn()
    times.push(performance.now() - t)
  }
  return times.sort((a, b) => a - b)[2]
}
const indexedMs = sample(() => {
  for (const p of points) roadAt(p.x, p.z, 5)
})
const naiveMs = sample(() => {
  for (const p of points) naive(p.x, p.z)
})
const model = buggyModel()
let triangles = 0,
  meshes = 0
model.group.traverse((o) => {
  if ('isMesh' in o) {
    const m = o as import('three').Mesh
    meshes++
    triangles += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3
  }
})
model.dispose()
const phys = await Physics.create()
phys.staticBox(0, -0.1, 0, 100, 0.1, 100, 0, { kind: 'terrain' })
const car = buggyPhysics(phys, 0, 0.9, 0)
const activeMs = sample(() => {
  for (let i = 0; i < 600; i++) {
    car.step(1 / 60, { throttle: 0, steer: 0, brake: true, parking: true })
    phys.step()
  }
})
car.body.sleep()
const sleepingMs = sample(() => {
  for (let i = 0; i < 600; i++) phys.step()
})
console.log(
  JSON.stringify(
    {
      coldPlanningMs: coldMs,
      routes: routes.map((r) => ({
        id: r.id,
        segments: r.segments.length,
        kinds: [...new Set(r.segments.map((s) => s.kind))],
        maxGrade: Math.max(...r.segments.map((s) => Math.abs(s.a.y - s.b.y) / s.length)),
      })),
      segments: segments.length,
      model: { meshes, triangles },
      roadLookup: {
        queries: points.length,
        indexedMedianMs: indexedMs,
        naiveMedianMs: naiveMs,
        speedup: naiveMs / indexedMs,
      },
      physics: { steps: 600, activeMedianMs: activeMs, sleepingMedianMs: sleepingMs },
    },
    null,
    2,
  ),
)
car.dispose()
phys.world.free()
