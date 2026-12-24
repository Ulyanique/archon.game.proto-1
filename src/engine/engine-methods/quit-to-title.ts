import { useGame } from '../../game/store'
import type { Engine } from '../engine'
import { setGameRecoveryActive } from '../saves/session-recovery'
export function EngineQuitToTitle(this: Engine): void {
  setGameRecoveryActive(false)
  this.running = false
  this.perf.cancel()
  this.clearEditorLevelPreview()
  useGame.setState({ screen: 'title', menu: null, paused: false, dialogue: null, terminal: null, shop: null })
  this.unlock()
  // newGame освобождает резервную сцену; она нужна снова при отказе иллюстрации.
  if (!this.titleBg) void this.startTitleBackdrop()
}
