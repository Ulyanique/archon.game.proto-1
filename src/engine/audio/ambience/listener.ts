import * as THREE from 'three'
import { X } from '../../ctx'
import type { AudioManager } from '../manager'
export function updateListener(this: AudioManager) {
  const c = this.ctx
  // слушатель
  const L = c.listener
  const p = X.camera.position
  const f = new THREE.Vector3(0, 0, -1).applyQuaternion(X.camera.quaternion)
  if (L.positionX) {
    L.positionX.value = p.x
    L.positionY.value = p.y
    L.positionZ.value = p.z
    L.forwardX.value = f.x
    L.forwardY.value = f.y
    L.forwardZ.value = f.z
    L.upX.value = 0
    L.upY.value = 1
    L.upZ.value = 0
  }
}
