import { useBuggy } from '../vehicles/buggy'
import { audio } from '../audio'
import type { Engine } from '../engine'
export function EngineUseAction(this: Engine): void {
  if (useBuggy()) return
  if (this.cur) {
    this.cur.act()
    audio.sfx('click')
  }
}
