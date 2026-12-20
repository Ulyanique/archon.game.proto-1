import { X } from '../../ctx'
import { invalidateActorSpatialIndex } from '../spatial-index'

export function removeActorsOfChunk(key: string) {
  for (const a of [...X.actors])
    if (a.chunk === key) {
      a.dispose()
      X.actors.splice(X.actors.indexOf(a), 1)
      invalidateActorSpatialIndex()
    }
}
