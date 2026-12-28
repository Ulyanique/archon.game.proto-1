// Переход между бункером и поверхностью: флаги режима и лимит загрузки мира.
import { G, useGame } from '../../../game/store'
import { X } from '../../ctx'

/** Переключить режим бункера. В бункере мир грузится ограниченно (радиус 1 чанк), на поверхности — полностью. */
export function setBunkerTransit(inBunker: boolean) {
  const state = G()
  if (state.flags.editor_level_preview === true) return
  if ((state.flags.bunker_mode === true) === inBunker) return
  useGame.setState({ flags: { ...state.flags, bunker_mode: inBunker, bunker_surface_exit: !inBunker } })
  X.world.setStreamingLimit(inBunker ? 1 : null)
}
