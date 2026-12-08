import { bus } from '../../game/logic'
import { G, useGame } from '../../game/store'
import type { Engine } from '../engine'
export function EngineCloseUI(this: Engine): void {
  const s = G()
  if (s.dialogue) bus.emit('dialogueClose')
  useGame.setState({ menu: null, dialogue: null, terminal: null, shop: null, jobsOpen: false, homeUi: null, paused: false })
  if (s.screen === 'game' && !s.gameOver) this.lock()
}
