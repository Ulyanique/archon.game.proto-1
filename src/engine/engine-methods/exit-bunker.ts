import { G, useGame } from '../../game/store'
import { SURFACE_ENTRY_SPAWN } from '../../game/home'
import { X } from '../ctx'
import type { Engine } from '../engine'
import { checkpointGameSession } from './game-recovery'

/** Leave the sealed starter bunker for the safe exterior gate without resetting character progress. */
export function EngineExitBunkerToSurface(this: Engine): void {
  const state = G()
  if (state.flags.bunker_mode !== true || state.flags.editor_level_preview === true) return

  useGame.setState({
    flags: { ...state.flags, bunker_mode: false, bunker_surface_exit: true },
    menu: null,
    paused: false,
    dialogue: null,
    terminal: null,
    shop: null,
    jobsOpen: false,
    homeUi: null,
    intro: false,
    tactical: false,
    target: null,
  })
  this.reset({ ...SURFACE_ENTRY_SPAWN }, { ...X.propMods })
  G().note('Вы вышли на поверхность у южных ворот Приёмной-9', 'info')
  this.lock()
  checkpointGameSession.call(this)
  this.warmWorld()
}
