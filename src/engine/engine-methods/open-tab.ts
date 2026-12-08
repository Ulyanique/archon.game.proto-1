import { setFlag } from '../../game/logic'
import { G, useGame, type TabId } from '../../game/store'
import type { Engine } from '../engine'
export function EngineOpenTab(this: Engine, tab: TabId): void {
  const s = G()
  if (s.dialogue || s.terminal || s.shop || s.homeUi || s.gameOver) return
  if (s.menu === tab) {
    this.closeUI()
    return
  }
  setFlag('tut_menu')
  useGame.setState({ menu: tab, paused: false })
  this.unlock()
}
