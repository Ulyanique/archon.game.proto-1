import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Physics } from '../src/engine/physics'
import { roadAt } from '../src/engine/roads/network'
import { roadGeometry } from '../src/engine/roads/geometry'
import { surfaceRoadbedHeight } from '../src/engine/roads/earthworks'
import { ROAD_SHOULDER } from '../src/engine/roads/types'
import { heightAt } from '../src/engine/terrain/height'
import { buggyPhysics } from '../src/engine/vehicles/buggy/physics'
import { BUGGY } from '../src/engine/vehicles/buggy/config'
import { Chunk } from '../src/engine/world/chunk'
import { buildTerrain } from '../src/engine/world/chunk-build/terrain'
import { buildRoads } from '../src/engine/roads/render'
import { WorldActivatePhys } from '../src/engine/world/streaming-methods/activate-phys'
import type { World } from '../src/engine/world/streaming'

const profile = roadGeometry(
  [{ id: 'profile', a: { x: 0, y: 0, z: 0 }, b: { x: 0, y: 0, z: 40 }, length: 40, width: 6, chainage: 0, kind: 'surface' }],
  () => 0,
)
const shoulder = profile.find((d) => d.material === 'shoulder')!
assert.ok(shoulder.solid)
for (let i = 0; i < shoulder.vertices.length; i += 3) {
  const x = Math.abs(shoulder.vertices[i]),
    y = shoulder.vertices[i + 1]
  if (Math.abs(x - 3) < 1e-5) assert.ok(Math.abs(y - 0.06) < 1e-6, 'shoulder meets asphalt without a vertical kerb')
  else {
    assert.ok(Math.abs(x - 3 - ROAD_SHOULDER) < 1e-5)
    assert.ok(Math.abs(y) < 1e-6, 'outer shoulder meets the earthwork level')
  }
}
assert.equal(
  surfaceRoadbedHeight(7, { segment: { kind: 'surface', width: 6 }, y: 0, distance: 3 + ROAD_SHOULDER }),
  0,
  'earthwork platform covers the full shoulder',
)

// Real grid alignment, chunk ownership and production physics activation; only
// roadside rocks/props are omitted to isolate the road/ground contact, not impacts.
const locations = [
  { x: 0, z: 88, dx: 0, dz: 1 },
  { x: 50, z: 112, dx: 1, dz: 0 },
  { x: 112, z: 32, dx: 0, dz: -1 },
  { x: -216, z: 104, dx: -Math.SQRT1_2, dz: -Math.SQRT1_2 }, // largest cut/fill sampled on this network
  { x: -312, z: 96, dx: -1, dz: 0 },
  { x: 168, z: 56, dx: Math.SQRT1_2, dz: -Math.SQRT1_2 },
  { x: 0, z: 112, dx: Math.SQRT1_2, dz: Math.SQRT1_2 },
  { x: 112, z: 112, dx: Math.SQRT1_2, dz: Math.SQRT1_2 },
]
let cases = 0,
  maxTilt = 0,
  maxAir = 0,
  peakAt12 = 0
for (const [location, p] of locations.entries()) {
  assert.ok(roadAt(p.x, p.z), 'fixture must actually be on a road/node')
  const phys = await Physics.create(),
    chunks: Chunk[] = []
  const world = { phys, onActivate: () => {} } as unknown as World
  const cx = Math.floor(p.x / 64),
    cz = Math.floor(p.z / 64)
  for (let z = cz - 1; z <= cz + 1; z++)
    for (let x = cx - 1; x <= cx + 1; x++) {
      const c = new Chunk(x, z)
      c.specs = []
      buildTerrain(c, x * 64, z * 64)
      buildRoads(c)
      WorldActivatePhys.call(world, c)
      chunks.push(c)
      for (const d of c.roadGeometry) if (d.material === 'shoulder') assert.equal(d.solid, true, 'visible shoulder must support tyres')
    }
  for (const angle of [20, 45, 90])
    for (const side of [-1, 1])
      for (const entering of [false, true])
        for (const speed of [5, 12, 20]) {
          const nx = -p.dz,
            nz = p.dx,
            offset = entering ? side * 11 : 0,
            dir = entering ? -side : side,
            theta = (angle * Math.PI) / 180
          const dx = p.dx * Math.cos(theta) + nx * dir * Math.sin(theta),
            dz = p.dz * Math.cos(theta) + nz * dir * Math.sin(theta)
          const sx = p.x + nx * offset,
            sz = p.z + nz * offset
          const car = buggyPhysics(phys, sx, heightAt(sx, sz) + 0.9, sz, Math.atan2(dx, dz))
          car.setDriverPresent(true)
          for (let i = 0; i < 120; i++) {
            car.step(1 / 60, { throttle: 0, steer: 0, brake: false, parking: true })
            phys.step()
          }
          // Compare excess height to this vehicle's settled ride height, not the old 25-inch chassis.
          const rideHeight = car.body.translation().y - heightAt(sx, sz)
          // One initial approach velocity is a test fixture; no pose/velocity correction,
          // teleportation, anti-roll torque or locked rotation is applied during the crossing.
          car.body.setLinvel({ x: dx * speed, y: 0, z: dz * speed }, true)
          const label = JSON.stringify({ location, angle, side, entering, speed })
          let completed = false,
            air = 0
          for (let t = 0; t < 600; t++) {
            const pos = car.body.translation(),
              off = (pos.x - p.x) * nx + (pos.z - p.z) * nz
            if (entering ? side * off < -6 : side * off > 13) {
              completed = true
              break
            }
            const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(new THREE.Quaternion().copy(car.body.rotation()))
            const headingError = Math.atan2(
              Math.sin(Math.atan2(forward.x, forward.z) - Math.atan2(dx, dz)),
              Math.cos(Math.atan2(forward.x, forward.z) - Math.atan2(dx, dz)),
            )
            car.step(1 / 60, {
              throttle: Math.hypot(car.body.linvel().x, car.body.linvel().z) < speed ? 1 : 0,
              // Ordinary driver steering holds the approach heading through a banked
              // shoulder with the left-seat load. No pose/velocity/anti-roll correction;
              // the original completion time and all safety bounds remain unchanged.
              steer: Math.max(-1, Math.min(1, 2 * headingError)),
              brake: false,
              parking: false,
            })
            phys.step()
            const up = new THREE.Vector3(0, 1, 0).applyQuaternion(new THREE.Quaternion().copy(car.body.rotation())).y
            const tilt = (Math.acos(Math.max(-1, Math.min(1, up))) * 180) / Math.PI
            maxTilt = Math.max(maxTilt, tilt)
            assert.ok(tilt < 35, `road edge must not overturn the buggy: ${label}, tilt=${tilt}`)
            if (![0, 1, 2, 3].some((w) => car.controller.wheelIsInContact(w))) air++
            else air = 0
            maxAir = Math.max(maxAir, air)
            const peak = pos.y - heightAt(pos.x, pos.z) - rideHeight
            if (speed <= 12) {
              peakAt12 = Math.max(peakAt12, peak)
              assert.ok(peak < 0.35, `no artificial launch at normal approach speed: ${label}, peak=${peak}`)
            }
            if (location < 3) assert.ok(peak < 0.2 && air < 7, `flat road edge is not a jump even at 72 km/h: ${label}`)
          }
          assert.ok(completed, `continuous entry/exit must finish: ${label}`)
          cases++
          car.dispose()
        }
  for (const c of chunks) {
    for (const col of c.cols) phys.removeCollider(col)
    for (const g of c.geos) g.dispose()
    c.group.clear()
  }
  assert.equal(phys.owners.size, 0, 'no leftover road/shoulder/vehicle colliders after unloading')
  phys.world.free()
}
console.log(
  `ROAD EDGES OK: ${cases} real chunk crossings, max tilt ${maxTilt.toFixed(2)}°, longest flight ${(maxAir / 60).toFixed(2)}s, max extra height at ≤43 km/h ${peakAt12.toFixed(3)}m`,
)
// This fix must not turn the buggy into an upright-locked arcade body.
const impactWorld = await Physics.create()
impactWorld.staticBox(0, -0.1, 0, 30, 0.1, 30, 0, { kind: 'terrain' })
const impact = buggyPhysics(impactWorld, 0, 0.9, 0)
for (let i = 0; i < 120; i++) {
  impact.step(1 / 60, { throttle: 0, steer: 0, brake: false, parking: true })
  impactWorld.step()
}
// Same angular kick across chassis sizes: torque impulse = I * delta-omega.
impact.body.applyTorqueImpulse({ x: 0, y: 0, z: impact.body.principalInertia().z * 12 }, true)
let overturned = false
for (let i = 0; i < 180; i++) {
  impact.step(1 / 60, { throttle: 0, steer: 0, brake: false, parking: false })
  impactWorld.step()
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(new THREE.Quaternion().copy(impact.body.rotation())).y
  if (up < 0) overturned = true
}
assert.ok(overturned, 'a genuine large angular impulse must still be able to roll the buggy')
impact.dispose()
impactWorld.world.free()
