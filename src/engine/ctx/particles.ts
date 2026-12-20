import * as THREE from 'three'
import { X } from './state'

export const sparkGeo = new THREE.BoxGeometry(0.06, 0.06, 0.06)

export function sparks(pos: THREE.Vector3, normal: THREE.Vector3, color = 0xffc070, n = 5, speed = 4) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color, fog: true }))
    m.position.copy(pos)
    const v = new THREE.Vector3((Math.random() - 0.5) * speed, Math.random() * speed * 0.6, (Math.random() - 0.5) * speed).addScaledVector(
      normal,
      speed * 0.5,
    )
    X.scene.add(m)
    X.fxMeshes.push({ m, t: 0, life: 0.3 + Math.random() * 0.25, vel: v, kind: 'spark' })
    if (X.fxMeshes.length > 140) {
      const o = X.fxMeshes.shift()!
      X.scene.remove(o.m)
      ;(o.m.material as THREE.Material).dispose()
    }
  }
}

export function updateFx(dt: number) {
  for (const f of X.fxLights) {
    if (f.t > 0) {
      f.t -= dt
      f.l.intensity = Math.max(0, f.t / f.max) * f.i
    } else f.l.intensity = 0
  }
  for (let i = X.fxMeshes.length - 1; i >= 0; i--) {
    const o = X.fxMeshes[i]
    o.t += dt
    if (o.kind === 'spark') {
      o.vel.y -= 9.8 * dt
      o.m.position.addScaledVector(o.vel, dt)
      ;(o.m.material as THREE.MeshBasicMaterial).opacity = 1 - o.t / o.life
    } else if (o.kind === 'blast') {
      const k = o.t / o.life
      o.m.scale.setScalar(1 + k * 6)
      ;(o.m.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.6
    }
    if (o.t >= o.life) {
      X.scene.remove(o.m)
      ;(o.m.material as THREE.Material).dispose()
      X.fxMeshes.splice(i, 1)
    }
  }
}
