export * from './types'
import { castConcretePixels } from './cast-concrete'
import { limePlasterPixels } from './lime-plaster'
import { paintedSteelPixels } from './painted-steel'
import { FINISH_SIZE, type Finish } from './types'
export function finishPixels(kind: Finish, size = FINISH_SIZE) {
  return { limePlaster: limePlasterPixels, castConcrete: castConcretePixels, paintedSteel: paintedSteelPixels }[kind](size)
}
