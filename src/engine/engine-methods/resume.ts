import { useGame } from '../../game/store'
import type { Engine } from '../engine'
export function EngineResume(this: Engine): void {
  useGame.setState({ paused: false })
  this.lock()
}
