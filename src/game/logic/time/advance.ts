import { G, useGame } from '../../store'
import { timePatch } from './drift'
import { worldEvents } from './events'
import { applyPowerRelapse } from './relapse'

export function advanceTime(dtHours: number) {
  const s = G()
  const t0 = s.time
  const t1 = t0 + dtHours
  const patch = timePatch(s, dtHours, t1)
  useGame.setState(patch)
  worldEvents(Math.floor(t0 / 6), Math.floor(t1 / 6))
  applyPowerRelapse(t1)
}
