import { useGame } from '../../game/store'
import { X } from '../ctx'
import type { Engine } from '../engine'
import { resetEye } from '../light/eye'
import { clearSceneRecoveryActive } from '../scene/save-state'
import { setGameRecoveryActive } from '../saves/session-recovery'
export function EngineQuitToTitle(this: Engine): void {
  setGameRecoveryActive(false)
  clearSceneRecoveryActive()
  this.running = false
  this.perf.cancel()
  this.clearEditorLevelPreview()
  useGame.setState({ screen: 'title', menu: null, paused: false, dialogue: null, terminal: null, shop: null })
  this.unlock()
  resetEye(X.renderer)
  // newGame освобождает резервную сцену; она нужна снова при отказе иллюстрации.
  if (!this.titleBg) void this.startTitleBackdrop()
}
