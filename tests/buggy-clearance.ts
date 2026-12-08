import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Physics, RAPIER } from '../src/engine/physics'
import { BUGGY, WHEELS } from '../src/engine/vehicles/buggy/config'
import { buggyPhysics } from '../src/engine/vehicles/buggy/physics'
import { buggyModel } from '../src/engine/vehicles/buggy/model'
import { suspensionPoints } from '../src/engine/vehicles/buggy/suspension'

const model = buggyModel(),
  phys = await Physics.create(),
  car = buggyPhysics(phys, 0, 0, 0)
const point = new THREE.Vector3(),
  shockPoint = new THREE.Vector3(),
  inverse = new THREE.Matrix4(),
  shockInverse = new THREE.Matrix4()
const shape = new RAPIER.Cylinder(BUGGY.wheelWidth / 2, BUGGY.wheelRadius)
const axle = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2)
let states = 0,
  vertices = 0,
  colliderPairs = 0
// Check the COMPLETE assembly, not just the last pass's painted panels.
for (const length of [0.1, 0.21, 0.32, 0.43, 0.54])
  for (const angle of [-0.95, -0.7, -0.35, 0, 0.35, 0.7, 0.95]) {
    for (let i = 0; i < 4; i++) {
      const steer = i < 2 ? angle : 0
      model.wheels[i].steer.position.y = -length
      model.wheels[i].steer.rotation.y = steer
      model.links[i].update(length, steer)
      const points = suspensionPoints(i, length, steer)
      assert.ok(points.shockTop.distanceTo(points.shockBottom) > 0.32, 'damper retains positive stroke and body/rod overlap')
      // The upper mount stays fixed while the lower mount follows its wishbone.
      assert.ok(model.links[i].shock.position.distanceTo(points.shockBottom) < 1e-9)
    }
    model.group.updateMatrixWorld(true)
    for (let i = 0; i < 4; i++) {
      const wheel = model.wheels[i].steer
      inverse.copy(wheel.matrixWorld).invert()
      shockInverse.copy(model.links[i].shock.matrixWorld).invert()
      const endpoints = suspensionPoints(i, length, i < 2 ? angle : 0),
        shockLength = endpoints.shockTop.distanceTo(endpoints.shockBottom)
      model.group.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return
        for (let parent: THREE.Object3D | null = o; parent; parent = parent.parent) if (parent.name.startsWith('wheel:')) return
        const position = o.geometry.attributes.position,
          checkSpring = !model.links[i].shock.getObjectById(o.id)
        for (let v = 0; v < position.count; v++) {
          point.fromBufferAttribute(position, v).applyMatrix4(o.matrixWorld)
          if (checkSpring) {
            shockPoint.copy(point).applyMatrix4(shockInverse)
            assert.ok(
              !(shockPoint.y > 0.045 && shockPoint.y < shockLength - 0.045 && Math.hypot(shockPoint.x, shockPoint.z) < 0.051),
              'moving spring envelope clear of body, fork posts and wishbones',
            )
          }
          point.applyMatrix4(inverse)
          const radial = Math.hypot(point.y, point.z)
          // Deliberately conservative tyre annulus, inflated by 3 mm. Only the
          // rim cavity (<199 mm radius) is allowed to contain ball joints/arms.
          assert.ok(
            !(Math.abs(point.x) < BUGGY.wheelWidth / 2 + 0.003 && radial > 0.199 && radial < BUGGY.wheelRadius + 0.003),
            `wheel ${i}: fixed/dynamic assembly intrudes into tyre rubber at length=${length}, steer=${angle}; ${o.name}, point=${point.toArray()}`,
          )
          vertices++
        }
      })
      const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), i < 2 ? angle : 0).multiply(axle)
      const position = { x: WHEELS[i][0], y: -length, z: WHEELS[i][2] }
      for (let c = 0; c < car.body.numColliders(); c++) {
        const col = car.body.collider(c)
        if (car.tyres.some((t) => t.handle === col.handle)) continue
        const contact = col.contactShape(shape, position, rotation, 0)
        assert.ok(
          !contact || contact.distance >= -1e-5,
          `wheel ${i} overlaps chassis collider ${c} at ${length}/${angle}: ${contact?.distance}`,
        )
        colliderPairs++
      }
      states++
    }
  }
model.dispose()
car.dispose()
phys.world.free()
console.log(
  `BUGGY CLEARANCE OK: ${states} whole-rig wheel states, ${vertices} frame/body/suspension vertices, ${colliderPairs} exact collider/tyre pairs; no intrusion`,
)
