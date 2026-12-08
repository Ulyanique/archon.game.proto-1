import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Physics } from '../src/engine/physics'
import { buggyPhysics } from '../src/engine/vehicles/buggy/physics'
const rows = []
for (const road of [false, true])
  for (const speed of [3, 8, 12, 22])
    for (const direction of [-1, 1]) {
      const p = await Physics.create()
      p.staticBox(0, -0.1, 0, 400, 0.1, 400, 0, { kind: road ? 'static' : 'terrain' })
      const b = buggyPhysics(p, 0, 0.9, 0)
      let yaw = 0,
        distance = 0,
        angle = 0,
        maxRoll = 0,
        speedSum = 0,
        count = 0
      let previous = new THREE.Vector3()
      for (let i = 0; i < 1200; i++) {
        const q = new THREE.Quaternion().copy(b.body.rotation()),
          f = new THREE.Vector3(0, 0, 1).applyQuaternion(q),
          v = new THREE.Vector3().copy(b.body.linvel()).dot(f)
        const throttle = i < 120 ? 0 : Math.max(0.02, Math.min(1, (speed - v) * 0.8))
        b.step(1 / 60, { throttle, steer: i >= 480 ? direction : 0, brake: false, parking: i < 120 })
        p.step()
        const pos = new THREE.Vector3().copy(b.body.translation()),
          now = Math.atan2(f.x, f.z)
        if (i > 540) {
          distance += pos.distanceTo(previous)
          angle += Math.abs(Math.atan2(Math.sin(now - yaw), Math.cos(now - yaw)))
          speedSum += Math.abs(v)
          count++
          maxRoll = Math.max(maxRoll, Math.acos(Math.min(1, new THREE.Vector3(0, 1, 0).applyQuaternion(q).y)))
        }
        previous.copy(pos)
        yaw = now
      }
      const radius = distance / angle
      assert.ok(Math.abs(speedSum / count - speed) < 0.3, 'turn must be measured at the requested speed, not by slowing to a crawl')
      const limit = speed === 3 ? 3.4 : speed === 8 ? 9.2 : speed === 12 ? 20.2 : 66
      assert.ok(radius < limit, `physical turning radius at ${speed} m/s: ${radius} >= ${limit}`)
      assert.ok(maxRoll < (20 * Math.PI) / 180, 'stable on a flat full-lock turn without rotation locks')
      rows.push({
        road,
        speed,
        direction,
        actualSpeed: speedSum / count,
        radius: distance / angle,
        maxRollDegrees: (maxRoll * 180) / Math.PI,
      })
      b.dispose()
      p.world.free()
    }
console.log('BUGGY HANDLING OK', JSON.stringify(rows))
