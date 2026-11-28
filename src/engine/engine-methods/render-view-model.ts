import { X } from '../ctx'
import type { Engine } from '../engine'
export function EngineRenderViewModel(this: Engine): void {
  const vmCam = X.vmCam
  if (!vmCam) return
  vmCam.position.copy(X.camera.position)
  vmCam.quaternion.copy(X.camera.quaternion)
  X.renderer.autoClear = false
  X.renderer.clearDepth()
  X.renderer.render(X.scene, vmCam)
  X.renderer.autoClear = true
}
