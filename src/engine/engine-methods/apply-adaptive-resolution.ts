import { G } from '../../game/store'
import { adaptivePixelRatio } from '../adaptive-quality'
import { X } from '../ctx'
import { QUALITY } from '../engine-config'
import type { Engine } from '../engine'

export function EngineApplyAdaptiveResolution(this: Engine) {
  const q = QUALITY[G().settings.quality]
  X.renderer.setPixelRatio(adaptivePixelRatio(window.devicePixelRatio, q.pr, this.adaptiveQuality.scale))
  this.resize()
}
