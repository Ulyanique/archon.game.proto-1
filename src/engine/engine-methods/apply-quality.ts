import { COVER_RADIUS } from '../world/ground-cover/cover'
import { G } from '../../game/store'
import { adaptivePixelRatio } from '../adaptive-quality'
import { X } from '../ctx'
import type { Engine } from '../engine'
import { QUALITY } from '../engine-config'
import { applyAnisotropyToScene, qualityAnisotropy } from '../textures/anisotropy'
import { setupCsmOnScene } from '../shadow-csm'
export function EngineApplyQuality(this: Engine): void {
  const q = QUALITY[G().settings.quality]
  X.renderer.setPixelRatio(adaptivePixelRatio(window.devicePixelRatio, q.pr, this.adaptiveQuality.scale))
  const sh = G().settings.shadows && q.shadow > 0
  X.renderer.shadowMap.enabled = sh
  X.atmo.setShadow(sh ? q.shadow : 0)
  X.world.setQuality(q.view, sh)
  X.world.physR = q.phys
  X.cover?.setRadius(COVER_RADIUS[G().settings.quality])
  this.maxLights = q.lights
  X.lightBudget?.setActive(q.lights)
  // Анизотропия из профиля качества, ограниченная устройством; применяется только к
  // уже созданным объектам сцены — заново созданных материалов это не касается.
  if (X.scene) {
    const maxAniso = X.renderer.capabilities?.getMaxAnisotropy?.() ?? 4
    applyAnisotropyToScene(X.scene, qualityAnisotropy(q.aniso, maxAniso))
    // Страховка CSM: материалы, созданные в обход фабрик после инициализации.
    setupCsmOnScene(X.scene)
  }
  X.camera.fov = G().settings.fov
  this.worldPipeline?.configure(G().settings.quality)
  this.resize()
}
