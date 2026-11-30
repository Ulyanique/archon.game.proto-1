import { useVehicle } from '../vehicles'
import { audio } from '../audio'
import type { Engine } from '../engine'
export function EngineUseAction(this: Engine): void {
  if (useVehicle()) return
  if (this.cur) {
    this.cur.act()
    audio.sfx('click')
  }
}
