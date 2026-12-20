import { X } from '../ctx'
import type { Engine } from '../engine'
export function EngineResize(this: Engine): void {
  if (!this.canvas || !X.renderer) return
  this.titleBg?.resize(window.innerWidth, window.innerHeight)
  const w = this.canvas.clientWidth || window.innerWidth,
    h = this.canvas.clientHeight || window.innerHeight
  X.renderer.setSize(w, h, false)
  this.worldPipeline?.resize(w, h, X.renderer.getPixelRatio())
  X.camera.aspect = w / h
  X.camera.updateProjectionMatrix()
  if (X.vmCam) {
    X.vmCam.aspect = w / h
    X.vmCam.updateProjectionMatrix()
  }
}
