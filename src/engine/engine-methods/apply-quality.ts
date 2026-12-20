import { G } from '../../game/store'
import { adaptivePixelRatio } from '../adaptive-quality'
import { X } from '../ctx'
import type { Engine } from '../engine'
import { QUALITY } from '../engine-config'
export function EngineApplyQuality(this: Engine): void {
  const q = QUALITY[G().settings.quality]
  X.renderer.setPixelRatio(adaptivePixelRatio(window.devicePixelRatio, q.pr, this.adaptiveQuality.scale))
  const sh = G().settings.shadows && q.shadow > 0
  X.renderer.shadowMap.enabled = sh
  X.atmo.setShadow(sh ? q.shadow : 0)
  X.world.setQuality(q.view, sh)
  X.world.physR = q.phys
  this.maxLights = q.lights
  this.lamps.forEach((l, i) => {
    l.visible = i < q.lights
  })
  X.camera.fov = G().settings.fov
  this.worldPipeline?.configure(G().settings.quality)
  this.resize()
}
