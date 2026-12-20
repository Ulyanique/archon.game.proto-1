import { G, useGame } from '../../game/store'
import { audio } from '../audio'
import type { Engine } from '../engine'

export function EngineLock(this: Engine): void {
  const isTouch =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0 || !this.canvas?.requestPointerLock)
  if (isTouch) {
    useGame.setState({ locked: true, paused: false })
  } else {
    try {
      const p = this.canvas.requestPointerLock() as any
      if (p && p.catch) p.catch(() => {})
    } catch {
      useGame.setState({ locked: true, paused: false })
    }
  }
  audio.init()
  audio.setVolumes(G().settings)
}
