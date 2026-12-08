import * as THREE from 'three'
import { G } from '../../../game/store'
import { HARBORS, berth } from '../../harbor/layout'
import type { Boat } from './entity'

export function toggleBoatMooring(b: Boat): boolean {
  if (b.moored) {
    b.moored = false
    G().note('Швартовы отданы. Малый ход от причала.')
    return true
  }
  const h = HARBORS.findIndex((harbor) => Math.hypot(b.current.x - berth(harbor).x, b.current.z - berth(harbor).z) < 1.2)
  if (h < 0 || new THREE.Vector3().copy(b.physics.body.linvel()).length() > 0.6) {
    G().note('Подведите катер к причалу и сбросьте скорость ниже 0.6 м/с', 'warn')
    return true
  }
  const dyaw = Math.abs(Math.atan2(Math.sin(b.yaw() - Math.PI / 2), Math.cos(b.yaw() - Math.PI / 2)))
  if (dyaw > 0.45) {
    G().note('Выровняйте катер вдоль причала, носом на восток', 'warn')
    return true
  }
  b.port = h
  b.moored = true
  G().note('Носовой и кормовой швартовы закреплены. Можно выйти.', 'good')
  return true
}

export function applyMooringForces(b: Boat) {
  const h = HARBORS[b.port],
    a = berth(h),
    body = b.physics.body,
    q = new THREE.Quaternion().copy(body.rotation()),
    origin = new THREE.Vector3().copy(body.translation()),
    v = body.linvel(),
    w = body.angvel()
  for (const z of [-1.6, 1.6]) {
    const r = new THREE.Vector3(0.75, 0.4, z).applyQuaternion(q),
      at = origin.clone().add(r),
      anchor = new THREE.Vector3(a.x + z, h.y + 0.1, h.z + 0.92),
      d = anchor.clone().sub(at),
      length = d.length()
    if (length > 0.6) {
      d.divideScalar(length)
      const speed = (v.x + w.y * r.z - w.z * r.y) * d.x + (v.y + w.z * r.x - w.x * r.z) * d.y + (v.z + w.x * r.y - w.y * r.x) * d.z
      const tension = Math.max(0, Math.min(5000, (length - 0.6) * 1800 - speed * 250))
      body.addForceAtPoint(d.multiplyScalar(tension), at, true)
    }
  }
}

export function renderBoatState(b: Boat, alpha: number) {
  b.model.motor.rotation.y = b.physics.steering
  b.model.group.position.lerpVectors(b.prev, b.current, alpha)
  b.model.group.quaternion.slerpQuaternions(b.prevQ, b.currentQ, alpha)
  b.model.ropes.visible = b.moored
  if (b.moored) {
    const h = HARBORS[b.port],
      a = berth(h),
      v = b.model.ropes.geometry.attributes.position
    for (const [i, z] of [-1.6, 1.6].entries()) {
      const p = b.local(0.75, 0.4, z)
      v.setXYZ(i * 2, p.x, p.y, p.z)
      v.setXYZ(i * 2 + 1, a.x + z, h.y + 0.1, h.z + 0.92)
    }
    v.needsUpdate = true
  }
}
