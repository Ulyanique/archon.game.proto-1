import { G } from '../../game/store'
import { audio } from '../audio'
import type { Engine } from '../engine'
export function EngineLock(this: Engine): void {
  try {
    const p = this.canvas.requestPointerLock() as any
    if (p && p.catch) p.catch(() => {})
  } catch {
    /* ignore */
  }
  audio.init()
  audio.setVolumes(G().settings)
}
