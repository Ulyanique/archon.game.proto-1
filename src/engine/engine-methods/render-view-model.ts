import { X } from '../ctx'
import type { Engine } from '../engine'
export function EngineRenderViewModel(this: Engine): void {
  const vmCam = X.vmCam
  if (!vmCam) return
  vmCam.position.copy(X.camera.position)
  vmCam.quaternion.copy(X.camera.quaternion)
  const background = X.scene.background,
    autoClear = X.renderer.autoClear
  // A solid scene background forces a WebGL clear even with autoClear=false.
  // The overlay pass must never erase the underwater/world pass behind it.
  try {
    X.scene.background = null
    X.renderer.autoClear = false
    X.renderer.clearDepth()
    X.renderer.render(X.scene, vmCam)
  } finally {
    X.scene.background = background
    X.renderer.autoClear = autoClear
  }
}
