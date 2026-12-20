// CPU-only comparison after the shared terrain/road caches are initialized; no GPU/FPS claim.
import '../tests/stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Physics } from '../src/engine/physics'
import { World } from '../src/engine/world/streaming'
import { heightAt } from '../src/engine/terrain'
import { berth } from '../src/engine/harbor/layout'
heightAt(0, 0)
const p = await Physics.create(),
  scene = new THREE.Scene(),
  w = new World(scene, p),
  a = berth()
w.viewR = 0
const synchronous: number[] = [],
  incremental: { phases: number; totalMs: number; peakMs: number }[] = []
for (let run = 0; run < 5; run++) {
  let start = performance.now()
  w.warm(a.x, a.z, 1)
  synchronous.push(performance.now() - start)
  w.clearAll()
  let phases = 0,
    totalMs = 0,
    peakMs = 0,
    active = 0
  w.onActivate = () => active++
  while (!w.preparePhysics('boat', a.x, a.z, 1)) {
    const before = w.chunks.size,
      act = active
    start = performance.now()
    w.update(a.x, a.z, 1)
    const ms = performance.now() - start
    assert.ok(w.chunks.size - before + active - act <= 1)
    totalMs += ms
    peakMs = Math.max(peakMs, ms)
    phases++
    assert.ok(phases <= 18)
  }
  incremental.push({ phases, totalMs, peakMs })
  w.clearAll()
  assert.equal(p.owners.size, 0)
  assert.equal(scene.children.length, 0)
}
const median = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)]
console.log(
  JSON.stringify(
    {
      scope: 'nine cold coastal chunks, initialized shared caches, 5 runs',
      synchronousMedianMs: median(synchronous),
      incrementalMedianTotalMs: median(incremental.map((s) => s.totalMs)),
      incrementalMedianPeakMs: median(incremental.map((s) => s.peakMs)),
      worstMeasuredPhaseMs: Math.max(...incremental.map((s) => s.peakMs)),
      phases: incremental.map((s) => s.phases),
      remainingOwners: p.owners.size,
      remainingChunks: w.chunks.size,
      synchronous,
      incremental,
    },
    null,
    2,
  ),
)
p.world.free()
