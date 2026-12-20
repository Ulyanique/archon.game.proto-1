// CPU geometry/streaming probe. Canvas is stubbed; no GPU/FPS measurement.
import '../tests/stubs'
import { heightAt } from '../src/engine/terrain'
import { Physics } from '../src/engine/physics'
import { World } from '../src/engine/world/streaming'
import * as THREE from 'three'
heightAt(0, 0)
let checksum = 0
const times: number[] = []
for (let run = 0; run < 5; run++) {
  const t = performance.now()
  for (let i = 0; i < 12000; i++) checksum += heightAt(2800 + (i % 6000), -2000 + ((i * 31) % 4000))
  times.push(performance.now() - t)
}
const phys = await Physics.create(),
  scene = new THREE.Scene(),
  w = new World(scene, phys)
const chunks = []
for (const [x, z] of [
  [3400, 477],
  [6500, 0],
  [11000, 100],
]) {
  const t = performance.now()
  w.warm(x, z, 1)
  let tris = 0,
    meshes = 0
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      meshes++
      tris += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3
    }
  })
  chunks.push({ x, z, warmMs: performance.now() - t, meshes, triangles: tris, colliders: phys.world.colliders.len() })
  w.clearAll()
}
console.log(JSON.stringify({ queries: 12000, medianMs: times.sort((a, b) => a - b)[2], checksum, chunks }, null, 2))
phys.world.free()
