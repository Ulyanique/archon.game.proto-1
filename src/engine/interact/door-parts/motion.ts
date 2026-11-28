import * as THREE from 'three'
import { audio } from '../../audio'
import { X } from '../../ctx'

import { doorOpen } from './state'

export function poseDoor(d: (typeof X.doors)[number], immediate = false) {
  const s = d.spec
  let yaw = s.ry,
    x = s.x,
    y = s.y,
    z = s.z
  if (s.mode === 'hinge') {
    yaw += d.open * 1.45 * (s.swing ?? 1)
    x += ((Math.cos(yaw) - Math.cos(s.ry)) * s.w) / 2
    z -= ((Math.sin(yaw) - Math.sin(s.ry)) * s.w) / 2
  } else {
    const off = d.open * (s.mode === 'up' ? s.h - 0.1 : s.w - 0.2)
    x += s.mode === 'up' ? 0 : Math.cos(s.ry) * off
    z -= s.mode === 'up' ? 0 : Math.sin(s.ry) * off
    y += s.mode === 'up' ? off : 0
  }
  d.mesh.position.set(x, y, z)
  d.mesh.rotation.y = yaw
  const rot = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw)
  if (immediate) {
    d.body.setTranslation({ x, y: y + s.h / 2, z }, true)
    d.body.setRotation(rot, true)
  } else {
    d.body.setNextKinematicTranslation({ x, y: y + s.h / 2, z })
    d.body.setNextKinematicRotation(rot)
  }
}

export function updateDoors(dt: number) {
  for (const d of X.doors) {
    const target = doorOpen(d.spec) ? 1 : 0,
      prev = d.open
    d.open += Math.sign(target - d.open) * Math.min(Math.abs(target - d.open), dt * (d.spec.mode === 'up' ? 0.5 : 0.8))
    if (Math.abs(d.open - prev) > 0 && (prev === 0 || prev === 1)) audio.sfx('door')
    poseDoor(d)
  }
}
