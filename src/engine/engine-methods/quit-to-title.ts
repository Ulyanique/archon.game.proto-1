import { useGame } from '../../game/store'
import type { Engine } from '../engine'
export function EngineQuitToTitle(this: Engine): void {
  this.running = false
  this.clearEditorLevelPreview()
  useGame.setState({ screen: 'title', menu: null, paused: false, dialogue: null, terminal: null, shop: null })
  this.unlock()
  // newGame освобождает резервную сцену; она нужна снова при отказе иллюстрации.
  if (!this.titleBg) void this.startTitleBackdrop()
}
